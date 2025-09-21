import axios from "axios";
import { useEffect, useState, useMemo } from "react";
import { toast } from "react-toastify";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const Templates = () => {
    const [templates, setTemplates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingTemplate, setEditingTemplate] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("all");
    const [showPreview, setShowPreview] = useState(false);
    const [previewTemplate, setPreviewTemplate] = useState(null);
    const [pagination, setPagination] = useState({ page: 1, limit: 10 });
    const [activeFilter, setActiveFilter] = useState("all");

    const [formData, setFormData] = useState({
        name: "",
        content: "",
        category: "general",
        variables: []
    });

    const categories = [
        { value: "general", label: "General", icon: "fa fa-comment" },
        { value: "marketing", label: "Marketing", icon: "fa fa-bullhorn" },
        { value: "support", label: "Support", icon: "fa fa-tools" },
        { value: "sales", label: "Sales", icon: "fa fa-dollar-sign" },
        { value: "greetings", label: "Greetings", icon: "fa fa-flower" }, // changed to flower icon
        { value: "notifications", label: "Notifications", icon: "fa fa-bell" }
    ];

    const [stats, setStats] = useState({
        total: 0,
        byCategory: {},
        mostUsed: null,
        totalUsage: 0,
        avgUsagePerTemplate: 0,
        recentlyCreated: 0,
        activeTemplates: 0,
        topCategory: null,
        usageGrowth: 0
    });

    // Template validation function
    const validateTemplate = (formData) => {
        if (!formData.name || formData.name.trim().length < 3) {
            return "Template name must be at least 3 characters long";
        }
        if (!formData.content || formData.content.trim().length < 10) {
            return "Template content must be at least 10 characters long";
        }
        if (formData.content.length > 1000) {
            return "Template content must be less than 1000 characters";
        }
        
        // Check for duplicate names (excluding current template when editing)
        const duplicateName = templates.find(template => 
            template.name.toLowerCase() === formData.name.trim().toLowerCase() &&
            (!editingTemplate || template.id !== editingTemplate.id)
        );
        if (duplicateName) {
            return "A template with this name already exists";
        }
        
        return null;
    };

    useEffect(() => {
        fetchTemplates();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const fetchTemplates = async () => {
        try {
            const response = await axios.get(`${API_BASE_URL}/api/templates`, {
                timeout: 10000 // 10 second timeout
            });
            setTemplates(response.data);
            calculateStats(response.data);
        } catch (error) {
            console.error("Error fetching templates:", error);
            if (error.code === 'ECONNABORTED') {
                toast.error("Request timeout. Please check your connection and try again.");
            } else if (error.response) {
                toast.error(`Server error: ${error.response.status}`);
            } else if (error.request) {
                toast.error("Network error. Please check your connection.");
            } else {
                toast.error("Failed to fetch templates");
            }
        } finally {
            setLoading(false);
        }
    };

    const calculateStats = (templateList) => {
        const byCategory = {};
        categories.forEach(cat => {
            byCategory[cat.value] = templateList.filter(t => t.category === cat.value).length;
        });

        // Handle edge case for mostUsed when no templates or no usage data
        const mostUsed = templateList.length > 0 
            ? templateList.reduce((prev, current) => {
                const prevUsage = prev?.usage_count || 0;
                const currentUsage = current?.usage_count || 0;
                return prevUsage > currentUsage ? prev : current;
            }, templateList[0])
            : null;

        // Calculate comprehensive statistics
        const totalUsage = templateList.reduce((sum, t) => sum + (t.usage_count || 0), 0);
        const avgUsagePerTemplate = templateList.length > 0 ? Math.round(totalUsage / templateList.length) : 0;
        
        // Recent templates (created in last 7 days)
        const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        const recentlyCreated = templateList.filter(t => {
            try {
                return t.created_at && new Date(t.created_at) > weekAgo;
            } catch {
                return false;
            }
        }).length;

        // Active templates (used at least once)
        const activeTemplates = templateList.filter(t => (t.usage_count || 0) > 0).length;

        // Top category by count - handle empty case
        const topCategory = templateList.length > 0 
            ? Object.entries(byCategory).reduce((max, [category, count]) => 
                count > (max?.count || 0) ? { category, count } : max, { category: null, count: 0 })
            : null;

        // Calculate usage trend - improved calculation
        const usageGrowth = templateList.length > 0 
            ? ((recentlyCreated / Math.max(templateList.length, 1)) * 100).toFixed(1) 
            : "0.0";

        setStats({
            total: templateList.length,
            byCategory,
            mostUsed,
            totalUsage,
            avgUsagePerTemplate,
            recentlyCreated,
            activeTemplates,
            topCategory,
            usageGrowth
        });




    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));

        // Extract variables from content
        if (name === "content") {
            const variables = value.match(/\{([^}]+)\}/g) || [];
            setFormData(prev => ({
                ...prev,
                variables: variables.map(v => v.replace(/[{}]/g, ''))
            }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Validate template data
        const validationError = validateTemplate(formData);
        if (validationError) {
            toast.error(validationError);
            return;
        }

        try {
            const trimmedFormData = {
                ...formData,
                name: formData.name.trim(),
                content: formData.content.trim()
            };

            if (editingTemplate) {
                await axios.put(`${API_BASE_URL}/api/templates/${editingTemplate.id}`, trimmedFormData, {
                    timeout: 10000
                });
                toast.success("Template updated successfully!");
            } else {
                await axios.post(`${API_BASE_URL}/api/templates`, trimmedFormData, {
                    timeout: 10000
                });
                toast.success("Template created successfully!");
            }

            fetchTemplates();
            resetForm();
            setShowModal(false);
        } catch (error) {
            console.error("Error saving template:", error);
            if (error.code === 'ECONNABORTED') {
                toast.error("Request timeout. Please try again.");
            } else if (error.response?.status === 409) {
                toast.error("Template name already exists");
            } else if (error.response?.status === 400) {
                toast.error("Invalid template data");
            } else {
                toast.error("Failed to save template. Please try again.");
            }
        }
    };

    const handleEdit = (template) => {
        setEditingTemplate(template);
        setFormData({
            name: template.name,
            content: template.content,
            category: template.category,
            variables: template.variables || []
        });
        setShowModal(true);
    };

    const handleDelete = (template) => {
        // WhatsApp Web minimal centered confirmation toast - Bootstrap classes
        try {
            toast.warning(
                <div 
                    className="text-center py-3 px-4 rounded shadow-sm"
                    style={{ 
                        backgroundColor: '#F0F0F0',
                        color: '#111B21',
                        maxWidth: '280px',
                        border: '1px solid #e5e7eb'
                    }}
                >
                    {/* Simple centered message */}
                    <div className="mb-3">
                        <div className="fw-medium small">Delete "{template.name}"?</div>
                    </div>
                    
                    {/* Bootstrap buttons */}
                    <div className="d-flex gap-2 justify-content-center">
                        <button
                            className="btn btn-sm btn-outline-secondary"
                            style={{ 
                                fontSize: '0.75rem',
                                padding: '4px 12px'
                            }}
                            onClick={() => toast.dismiss()}
                        >
                            Cancel
                        </button>
                        <button
                            className="btn btn-sm btn-danger"
                            style={{ 
                                fontSize: '0.75rem',
                                padding: '4px 12px'
                            }}
                            onClick={() => confirmDelete(template.id)}
                        >
                            Delete
                        </button>
                    </div>
                </div>,
            {
                position: "top-center",
                autoClose: false,
                hideProgressBar: true,
                closeOnClick: false,
                pauseOnHover: true,
                draggable: false,
                closeButton: false,
                style: {
                    backgroundColor: 'transparent',
                    padding: '0',
                    border: 'none',
                    boxShadow: 'none'
                }
            }
        );
        } catch (error) {
            console.error('Error showing delete confirmation:', error);
            // Fallback to simple confirmation
            if (window.confirm(`Are you sure you want to delete "${template.name}"?`)) {
                confirmDelete(template.id);
            }
        }
    };

    const confirmDelete = async (id) => {
        toast.dismiss(); // Close the confirmation toast

        try {
            await axios.delete(`${API_BASE_URL}/api/templates/${id}`, {
                timeout: 10000
            });
            toast.success("Template deleted successfully!");
            fetchTemplates();
        } catch (error) {
            console.error("Error deleting template:", error);
            if (error.code === 'ECONNABORTED') {
                toast.error("Request timeout. Please try again.");
            } else if (error.response?.status === 404) {
                toast.error("Template not found");
            } else if (error.response?.status === 403) {
                toast.error("Permission denied");
            } else {
                toast.error("Failed to delete template. Please try again.");
            }
        }
    };

    const handleDuplicate = async (template) => {
        const duplicateData = {
            name: `${template.name} (Copy)`,
            content: template.content,
            category: template.category,
            variables: template.variables || []
        };

        try {
            await axios.post(`${API_BASE_URL}/api/templates`, duplicateData);
            toast.success("Template duplicated successfully!");
            fetchTemplates();
        } catch (error) {
            console.error("Error duplicating template:", error);
            toast.error("Failed to duplicate template");
        }
    };

    const resetForm = () => {
        setFormData({
            name: "",
            content: "",
            category: "general",
            variables: []
        });
        setEditingTemplate(null);
    };

    // Use useMemo for better performance
    const filteredTemplates = useMemo(() => {
        return templates.filter(template => {
            const matchesSearch = template.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                template.content.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesCategory = selectedCategory === "all" || template.category === selectedCategory;
            
            // Apply active filter
            let matchesFilter = true;
            switch (activeFilter) {
                case 'active':
                    matchesFilter = (template.usage_count || 0) > 0;
                    break;
                case 'unused':
                    matchesFilter = (template.usage_count || 0) === 0;
                    break;
                case 'recent':
                    try {
                        const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
                        matchesFilter = template.created_at && new Date(template.created_at) > weekAgo;
                    } catch {
                        matchesFilter = false;
                    }
                    break;
                default:
                    matchesFilter = true;
            }
            
            return matchesSearch && matchesCategory && matchesFilter;
        });
    }, [templates, searchTerm, selectedCategory, activeFilter]);

    // Paginated templates
    const paginatedTemplates = useMemo(() => {
        const startIndex = (pagination.page - 1) * pagination.limit;
        const endIndex = startIndex + pagination.limit;
        return filteredTemplates.slice(startIndex, endIndex);
    }, [filteredTemplates, pagination]);

    const totalPages = Math.ceil(filteredTemplates.length / pagination.limit);

    const handlePageChange = (newPage) => {
        setPagination(prev => ({ ...prev, page: newPage }));
    };

    const getCategoryIcon = (category) => {
        const cat = categories.find(c => c.value === category);
        return cat ? cat.icon : "fa fa-comment";
    };

    const getCategoryLabel = (category) => {
        const cat = categories.find(c => c.value === category);
        return cat ? cat.label : "General";
    };

    return (
        <div className="p-4" style={{ minHeight: '100vh' }}>
            {/* Header */}
            <div className="mb-4">
                <h3 className="mb-0" style={{ color: '#111B21', fontWeight: '600' }}>
                    <i className="fa fa-file-text me-2" style={{ color: '#25D366' }}></i>
                    Message Templates
                </h3>
                <p className="text-muted mt-1" style={{ color: '#667781' }}>Manage your WhatsApp message templates</p>
            </div>

            {/* Statistics Cards - WhatsApp Web Style */}
            <div className="row mb-4 g-3">
                <div className="col-xl-2 col-lg-4 col-md-6">
                    <div 
                        className="d-flex align-items-center p-3 border-0 shadow-sm"
                        style={{ 
                            backgroundColor: '#F0F0F0', 
                            height: '130px', 
                            borderRadius: '6px',
                            border: '1px solid #e9ecef'
                        }}
                    >
                        <div className="me-3">
                            <div 
                                className="d-flex align-items-center justify-content-center"
                                style={{ 
                                    width: '48px', 
                                    height: '48px', 
                                    backgroundColor: '#25D366', 
                                    borderRadius: '4px' 
                                }}
                            >
                                <i className="fa fa-file-text text-white"></i>
                            </div>
                        </div>
                        <div className="flex-grow-1">
                            <div className="fs-4 fw-bold" style={{ color: '#111B21' }}>{stats.total}</div>
                            <div className="text-muted small" style={{ color: '#667781' }}>Total Templates</div>
                            <div className="text-muted" style={{ fontSize: '0.75rem', color: '#667781' }}>All created</div>
                        </div>
                    </div>
                </div>
                <div className="col-xl-2 col-lg-4 col-md-6">
                    <div 
                        className="d-flex align-items-center p-3 border-0 shadow-sm"
                        style={{ 
                            backgroundColor: '#F0F0F0', 
                            height: '130px', 
                            borderRadius: '6px',
                            border: '1px solid #e9ecef'
                        }}
                    >
                        <div className="me-3">
                            <div 
                                className="d-flex align-items-center justify-content-center"
                                style={{ 
                                    width: '48px', 
                                    height: '48px', 
                                    backgroundColor: '#128C7E', 
                                    borderRadius: '4px' 
                                }}
                            >
                                <i className="fa fa-chart-bar text-white"></i>
                            </div>
                        </div>
                        <div className="flex-grow-1">
                            <div className="fs-4 fw-bold" style={{ color: '#111B21' }}>{stats.totalUsage}</div>
                            <div className="text-muted small" style={{ color: '#667781' }}>Total Usage</div>
                            <div className="text-muted" style={{ fontSize: '0.75rem', color: '#667781' }}>Messages sent</div>
                        </div>
                    </div>
                </div>
                <div className="col-xl-2 col-lg-4 col-md-6">
                    <div 
                        className="d-flex align-items-center p-3 border-0 shadow-sm"
                        style={{ 
                            backgroundColor: '#F0F0F0', 
                            height: '130px', 
                            borderRadius: '6px',
                            border: '1px solid #e9ecef'
                        }}
                    >
                        <div className="me-3">
                            <div 
                                className="d-flex align-items-center justify-content-center"
                                style={{ 
                                    width: '48px', 
                                    height: '48px', 
                                    backgroundColor: '#25D366', 
                                    borderRadius: '4px' 
                                }}
                            >
                                <i className="fa fa-bullseye text-white"></i>
                            </div>
                        </div>
                        <div className="flex-grow-1">
                            <div className="fs-4 fw-bold" style={{ color: '#111B21' }}>{stats.activeTemplates}</div>
                            <div className="text-muted small" style={{ color: '#667781' }}>Active</div>
                            <div className="text-muted" style={{ fontSize: '0.75rem', color: '#667781' }}>In use</div>
                        </div>
                    </div>
                </div>
                <div className="col-xl-2 col-lg-4 col-md-6">
                    <div 
                        className="d-flex align-items-center p-3 border-0 shadow-sm"
                        style={{ 
                            backgroundColor: '#F0F0F0', 
                            height: '130px', 
                            borderRadius: '6px',
                            border: '1px solid #e9ecef'
                        }}
                    >
                        <div className="me-3">
                            <div 
                                className="d-flex align-items-center justify-content-center"
                                style={{ 
                                    width: '48px', 
                                    height: '48px', 
                                    backgroundColor: '#128C7E', 
                                    borderRadius: '4px' 
                                }}
                            >
                                <i className="fa fa-bolt text-white"></i>
                            </div>
                        </div>
                        <div className="flex-grow-1">
                            <div className="fs-4 fw-bold" style={{ color: '#111B21' }}>{stats.avgUsagePerTemplate}</div>
                            <div className="text-muted small" style={{ color: '#667781' }}>Avg Usage</div>
                            <div className="text-muted" style={{ fontSize: '0.75rem', color: '#667781' }}>Per template</div>
                        </div>
                    </div>
                </div>
                <div className="col-xl-2 col-lg-4 col-md-6">
                    <div 
                        className="d-flex align-items-center p-3 border-0 shadow-sm"
                        style={{ 
                            backgroundColor: '#F0F0F0', 
                            height: '130px', 
                            borderRadius: '6px',
                            border: '1px solid #e9ecef'
                        }}
                    >
                        <div className="me-3">
                            <div 
                                className="d-flex align-items-center justify-content-center"
                                style={{ 
                                    width: '48px', 
                                    height: '48px', 
                                    backgroundColor: '#25D366', 
                                    borderRadius: '4px' 
                                }}
                            >
                                <i className="fa fa-plus-circle text-white"></i>
                            </div>
                        </div>
                        <div className="flex-grow-1">
                            <div className="fs-4 fw-bold" style={{ color: '#111B21' }}>{stats.recentlyCreated}</div>
                            <div className="text-muted small" style={{ color: '#667781' }}>This Week</div>
                            <div className="text-muted" style={{ fontSize: '0.75rem', color: '#667781' }}>New created</div>
                        </div>
                    </div>
                </div>
                <div className="col-xl-2 col-lg-4 col-md-6">
                    <div 
                        className="d-flex align-items-center p-3 border-0 shadow-sm"
                        style={{ 
                            backgroundColor: '#F0F0F0', 
                            height: '130px', 
                            borderRadius: '6px',
                            border: '1px solid #e9ecef'
                        }}
                    >
                        <div className="me-3">
                            <div 
                                className="d-flex align-items-center justify-content-center"
                                style={{ 
                                    width: '48px', 
                                    height: '48px', 
                                    backgroundColor: stats.usageGrowth > 10 ? '#25D366' : '#128C7E', 
                                    borderRadius: '4px' 
                                }}
                            >
                                <i className="fa fa-chart-line text-white"></i>
                            </div>
                        </div>
                        <div className="flex-grow-1">
                            <div className="fs-4 fw-bold" style={{ color: '#111B21' }}>{stats.usageGrowth}%</div>
                            <div className="text-muted small" style={{ color: '#667781' }}>Growth Rate</div>
                            <div className="text-muted" style={{ fontSize: '0.75rem', color: '#667781' }}>Weekly trend</div>
                        </div>
                    </div>
                </div>
            </div>

          

            {/* Category Distribution & Actions */}
            <div className="row mb-4 g-3">
                <div className="col-lg-8">
                    <div 
                        className="p-3 border-0 shadow-sm"
                        style={{ 
                            backgroundColor: '#F0F0F0', 
                            borderRadius: '6px',
                            border: '1px solid #e9ecef'
                        }}
                    >
                        <div className="d-flex align-items-center justify-content-between mb-3">
                            <div className="d-flex align-items-center">
                                <i className="fa fa-chart-pie me-2" style={{ color: '#25D366', fontSize: '1.2rem' }}></i>
                                <div>
                                    <h6 className="mb-0 fw-bold" style={{ color: '#111B21' }}>Category Distribution</h6>
                                    <small className="text-muted" style={{ color: '#667781' }}>Template breakdown by category</small>
                                </div>
                            </div>
                            <span 
                                className="px-2 py-1 small fw-bold" 
                                style={{ 
                                    backgroundColor: '#25D366', 
                                    color: 'white', 
                                    borderRadius: '4px',
                                    fontSize: '0.75rem'
                                }}
                            >
                                {stats.total} Total
                            </span>
                        </div>
                        <div className="table-responsive">
                            <table className="table table-sm mb-0">
                                <thead>
                                    <tr style={{ borderBottom: '1px solid #e9ecef' }}>
                                        <th style={{ backgroundColor: 'transparent', border: 'none', color: '#667781', fontSize: '0.8rem', fontWeight: '500' }}>Category</th>
                                        <th style={{ backgroundColor: 'transparent', border: 'none', color: '#667781', fontSize: '0.8rem', fontWeight: '500' }}>Count</th>
                                        <th style={{ backgroundColor: 'transparent', border: 'none', color: '#667781', fontSize: '0.8rem', fontWeight: '500' }}>Percentage</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {categories.map((category) => {
                                        const count = stats.byCategory[category.value] || 0;
                                        const percentage = stats.total > 0 ? (count / stats.total) * 100 : 0;
                                        return (
                                            <tr key={category.value} style={{ borderBottom: '1px solid #f0f0f0' }}>
                                                <td className="py-2" style={{ border: 'none' }}>
                                                    <div className="d-flex align-items-center">
                                                        <i className={category.icon} style={{ color: '#128C7E', marginRight: '8px', width: '16px' }}></i>
                                                        <span style={{ color: '#111B21', fontSize: '0.9rem' }}>{category.label}</span>
                                                    </div>
                                                </td>
                                                <td className="py-2" style={{ border: 'none', color: '#111B21', fontSize: '0.9rem', fontWeight: '500' }}>
                                                    {count}
                                                </td>
                                                <td className="py-2" style={{ border: 'none', color: '#667781', fontSize: '0.85rem' }}>
                                                    {percentage.toFixed(1)}%
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
                <div className="col-lg-4">
                    <div 
                        className="p-3 border-0 shadow-sm"
                        style={{ 
                            backgroundColor: '#F0F0F0', 
                            borderRadius: '6px',
                            border: '1px solid #e9ecef'
                        }}
                    >
                        <div className="d-flex align-items-center mb-3">
                            <i className="fa fa-bolt me-2" style={{ color: '#25D366', fontSize: '1.2rem' }}></i>
                            <div>
                                <h6 className="mb-0 fw-bold" style={{ color: '#111B21' }}>Quick Actions</h6>
                                <small className="text-muted" style={{ color: '#667781' }}>Manage templates</small>
                            </div>
                        </div>
                        <button
                            className="btn w-100 mb-3 d-flex align-items-center justify-content-center"
                            style={{ 
                                backgroundColor: '#25D366', 
                                border: 'none', 
                                color: 'white',
                                borderRadius: '6px',
                                padding: '10px 16px'
                            }}
                            onClick={() => {
                                resetForm();
                                setShowModal(true);
                            }}
                            onMouseEnter={(e) => e.target.style.backgroundColor = '#128C7E'}
                            onMouseLeave={(e) => e.target.style.backgroundColor = '#25D366'}
                        >
                            <i className="fa fa-plus me-2"></i>
                            Create New Template
                        </button>
                        
                        <div className="d-flex justify-content-between align-items-center mb-2">
                            <small style={{ color: '#667781' }}>Success Rate</small>
                            <small className="fw-bold" style={{ color: '#111B21' }}>
                                {stats.total > 0 ? ((stats.activeTemplates / stats.total) * 100).toFixed(0) : 0}%
                            </small>
                        </div>
                        <div className="d-flex justify-content-between align-items-center mb-2">
                            <small style={{ color: '#667781' }}>Avg Usage</small>
                            <small className="fw-bold" style={{ color: '#111B21' }}>{stats.avgUsagePerTemplate}</small>
                        </div>
                        <div className="d-flex justify-content-between align-items-center">
                            <small style={{ color: '#667781' }}>This Week</small>
                            <small className="fw-bold" style={{ color: '#111B21' }}>{stats.recentlyCreated}</small>
                        </div>
                    </div>
                </div>
            </div>
            {/* Search and Filters */}
            <div className="row mb-4 g-3">
                <div className="col-lg-4 col-md-6">
                    <input
                        type="text"
                        className="form-control"
                        placeholder="🔍 Search templates..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        style={{
                            backgroundColor: 'white',
                            border: '1px solid #e9ecef',
                            borderRadius: '6px',
                            padding: '10px 16px',
                            fontSize: '0.9rem'
                        }}
                    />
                </div>
                <div className="col-lg-3 col-md-6">
                    <select
                        className="form-select"
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        style={{
                            backgroundColor: 'white',
                            border: '1px solid #e9ecef',
                            borderRadius: '6px',
                            padding: '10px 16px',
                            fontSize: '0.9rem'
                        }}
                    >
                        <option value="all">All Categories</option>
                        {categories.map(cat => (
                            <option key={cat.value} value={cat.value}>
                                {cat.label} ({stats.byCategory[cat.value] || 0})
                            </option>
                        ))}
                    </select>
                </div>
                <div className="col-lg-3 col-md-6">
                    <select 
                        className="form-select"
                        value={activeFilter}
                        onChange={(e) => setActiveFilter(e.target.value)}
                        style={{
                            backgroundColor: 'white',
                            border: '1px solid #e9ecef',
                            borderRadius: '6px',
                            padding: '10px 16px',
                            fontSize: '0.9rem'
                        }}
                    >
                        <option value="all">All Templates</option>
                        <option value="active">Active Only ({templates.filter(t => (t.usage_count || 0) > 0).length})</option>
                        <option value="unused">Unused ({templates.filter(t => (t.usage_count || 0) === 0).length})</option>
                        <option value="recent">Recent ({templates.filter(t => {
                            try {
                                const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
                                return t.created_at && new Date(t.created_at) > weekAgo;
                            } catch { return false; }
                        }).length})</option>
                    </select>
                </div>
                <div className="col-lg-2 col-md-6">
                    <div className="d-flex gap-2">
                        <button 
                            className="btn flex-fill"
                            style={{
                                backgroundColor: 'white',
                                border: '1px solid #e9ecef',
                                borderRadius: '6px',
                                color: '#667781'
                            }}
                            title="Grid View"
                        >
                            <i className="fa fa-th"></i>
                        </button>
                        <button 
                            className="btn flex-fill"
                            style={{
                                backgroundColor: '#25D366',
                                border: '1px solid #25D366',
                                borderRadius: '6px',
                                color: 'white'
                            }}
                            title="List View"
                        >
                            <i className="fa fa-list"></i>
                        </button>
                    </div>
                </div>
            </div>

            {/* Templates Table */}
            {loading ? (
                <div className="text-center py-5" style={{ backgroundColor: '#F0F0F0', borderRadius: '6px' }}>
                    <div 
                        className="spinner-border mb-3" 
                        role="status"
                        style={{ color: '#25D366', width: '2rem', height: '2rem' }}
                    >
                        <span className="visually-hidden">Loading...</span>
                    </div>
                    <p className="text-muted" style={{ color: '#667781' }}>Loading templates...</p>
                </div>
            ) : filteredTemplates.length === 0 ? (
                <div className="text-center py-5" style={{ backgroundColor: '#F0F0F0', borderRadius: '6px' }}>
                    <div className="mb-3" style={{ fontSize: '3rem' }}>
                        <i className="fa fa-file-text" style={{ color: '#667781' }}></i>
                    </div>
                    <h5 style={{ color: '#111B21', fontWeight: '600' }}>No Templates Found</h5>
                    <p className="text-muted" style={{ color: '#667781' }}>
                        {searchTerm || selectedCategory !== "all"
                            ? "Try adjusting your search or filters"
                            : "Create your first message template to get started"
                        }
                    </p>
                </div>
            ) : (
                <div 
                    className="shadow-sm"
                    style={{ 
                        backgroundColor: '#F0F0F0', 
                        borderRadius: '6px',
                        border: '1px solid #e9ecef'
                    }}
                >
                    <div className="table-responsive">
                        <table className="table mb-0">
                            <thead>
                                <tr style={{ borderBottom: '2px solid #e9ecef' }}>
                                    <th style={{ 
                                        backgroundColor: 'transparent', 
                                        border: 'none', 
                                        color: '#667781', 
                                        fontSize: '0.85rem', 
                                        fontWeight: '600',
                                        padding: '12px 16px'
                                    }}>
                                        <i className="fa fa-comment me-2" style={{ color: '#25D366' }}></i>
                                        Template Name
                                    </th>
                                    <th style={{ 
                                        backgroundColor: 'transparent', 
                                        border: 'none', 
                                        color: '#667781', 
                                        fontSize: '0.85rem', 
                                        fontWeight: '600',
                                        padding: '12px 16px'
                                    }}>
                                        <i className="fa fa-tag me-2" style={{ color: '#25D366' }}></i>
                                        Category
                                    </th>
                                    <th style={{ 
                                        backgroundColor: 'transparent', 
                                        border: 'none', 
                                        color: '#667781', 
                                        fontSize: '0.85rem', 
                                        fontWeight: '600',
                                        padding: '12px 16px'
                                    }}>
                                        <i className="fa fa-eye me-2" style={{ color: '#25D366' }}></i>
                                        Content Preview
                                    </th>
                                    <th style={{ 
                                        backgroundColor: 'transparent', 
                                        border: 'none', 
                                        color: '#667781', 
                                        fontSize: '0.85rem', 
                                        fontWeight: '600',
                                        padding: '12px 16px'
                                    }}>
                                        <i className="fa fa-code me-2" style={{ color: '#25D366' }}></i>
                                        Variables
                                    </th>
                                    <th style={{ 
                                        backgroundColor: 'transparent', 
                                        border: 'none', 
                                        color: '#667781', 
                                        fontSize: '0.85rem', 
                                        fontWeight: '600',
                                        padding: '12px 16px'
                                    }}>
                                        <i className="fa fa-chart-bar me-2" style={{ color: '#25D366' }}></i>
                                        Usage
                                    </th>
                                    <th style={{ 
                                        backgroundColor: 'transparent', 
                                        border: 'none', 
                                        color: '#667781', 
                                        fontSize: '0.85rem', 
                                        fontWeight: '600',
                                        padding: '12px 16px'
                                    }}>
                                        <i className="fa fa-calendar me-2" style={{ color: '#25D366' }}></i>
                                        Created
                                    </th>
                                    <th style={{ 
                                        backgroundColor: 'transparent', 
                                        border: 'none', 
                                        color: '#667781', 
                                        fontSize: '0.85rem', 
                                        fontWeight: '600',
                                        padding: '12px 16px'
                                    }}>
                                        <i className="fa fa-cog me-2" style={{ color: '#25D366' }}></i>
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedTemplates.map((template) => (
                                    <tr 
                                        key={template.id}
                                        style={{ 
                                            borderBottom: '1px solid #f0f0f0',
                                            backgroundColor: 'white'
                                        }}
                                        onMouseEnter={(e) => {
                                            const row = e.currentTarget;
                                            row.style.backgroundColor = '#f8f9fa';
                                        }}
                                        onMouseLeave={(e) => {
                                            const row = e.currentTarget;
                                            row.style.backgroundColor = 'white';
                                        }}
                                    >
                                        <td style={{ border: 'none', padding: '12px 16px' }}>
                                            <div className="d-flex align-items-center">
                                                <strong style={{ color: '#111B21', fontSize: '0.9rem' }}>{template.name}</strong>
                                                {(template.usage_count || 0) > stats.avgUsagePerTemplate && (
                                                    <span 
                                                        className="ms-2 px-1"
                                                        style={{ 
                                                            backgroundColor: '#ff9500', 
                                                            color: 'white', 
                                                            borderRadius: '3px',
                                                            fontSize: '0.7rem'
                                                        }}
                                                    >
                                                        🔥 Popular
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td style={{ border: 'none', padding: '12px 16px' }}>
                                            <div className="d-flex align-items-center">
                                                <i className={getCategoryIcon(template.category)} style={{ color: '#128C7E', marginRight: '6px' }}></i>
                                                <span style={{ color: '#111B21', fontSize: '0.85rem' }}>
                                                    {getCategoryLabel(template.category)}
                                                </span>
                                            </div>
                                        </td>
                                        <td style={{ border: 'none', padding: '12px 16px' }}>
                                            <div style={{ 
                                                color: '#667781', 
                                                fontSize: '0.8rem',
                                                maxWidth: '300px',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap'
                                            }}>
                                                {template.content.length > 80 
                                                    ? `${template.content.substring(0, 80)}...`
                                                    : template.content
                                                }
                                            </div>
                                        </td>
                                        <td style={{ border: 'none', padding: '12px 16px' }}>
                                            {template.variables && template.variables.length > 0 ? (
                                                <span 
                                                    className="px-2 py-1"
                                                    style={{ 
                                                        backgroundColor: '#25D366', 
                                                        color: 'white', 
                                                        borderRadius: '4px',
                                                        fontSize: '0.75rem'
                                                    }}
                                                >
                                                    {template.variables.length} var{template.variables.length > 1 ? 's' : ''}
                                                </span>
                                            ) : (
                                                <span style={{ color: '#667781', fontSize: '0.8rem' }}>None</span>
                                            )}
                                        </td>
                                        <td style={{ border: 'none', padding: '12px 16px' }}>
                                            <span className="fw-bold" style={{ color: '#111B21', fontSize: '0.9rem' }}>
                                                {template.usage_count || 0}
                                            </span>
                                        </td>
                                        <td style={{ border: 'none', padding: '12px 16px' }}>
                                            <small style={{ color: '#667781', fontSize: '0.8rem' }}>
                                                {new Date(template.created_at).toLocaleDateString()}
                                            </small>
                                        </td>
                                        <td style={{ border: 'none', padding: '12px 16px' }}>
                                            <div className="d-flex gap-1">
                                                <button
                                                    className="btn btn-sm"
                                                    onClick={() => handleEdit(template)}
                                                    title="Edit"
                                                    style={{
                                                        backgroundColor: 'transparent',
                                                        border: '1px solid #25D366',
                                                        color: '#25D366',
                                                        borderRadius: '4px',
                                                        width: '32px',
                                                        height: '32px'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.target.style.backgroundColor = '#25D366';
                                                        e.target.style.color = 'white';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.target.style.backgroundColor = 'transparent';
                                                        e.target.style.color = '#25D366';
                                                    }}
                                                >
                                                    <i className="fa fa-edit"></i>
                                                </button>
                                                <button
                                                    className="btn btn-sm"
                                                    onClick={() => {
                                                        setPreviewTemplate(template);
                                                        setShowPreview(true);
                                                    }}
                                                    title="Preview"
                                                    style={{
                                                        backgroundColor: 'transparent',
                                                        border: '1px solid #007bff',
                                                        color: '#007bff',
                                                        borderRadius: '4px',
                                                        width: '32px',
                                                        height: '32px'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.target.style.backgroundColor = '#007bff';
                                                        e.target.style.color = 'white';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.target.style.backgroundColor = 'transparent';
                                                        e.target.style.color = '#007bff';
                                                    }}
                                                >
                                                    <i className="fa fa-eye"></i>
                                                </button>
                                                <button
                                                    className="btn btn-sm"
                                                    onClick={() => handleDuplicate(template)}
                                                    title="Duplicate"
                                                    style={{
                                                        backgroundColor: 'transparent',
                                                        border: '1px solid #128C7E',
                                                        color: '#128C7E',
                                                        borderRadius: '4px',
                                                        width: '32px',
                                                        height: '32px'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.target.style.backgroundColor = '#128C7E';
                                                        e.target.style.color = 'white';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.target.style.backgroundColor = 'transparent';
                                                        e.target.style.color = '#128C7E';
                                                    }}
                                                >
                                                    <i className="fa fa-copy"></i>
                                                </button>
                                                <button
                                                    className="btn btn-sm"
                                                    onClick={() => handleDelete(template)}
                                                    title="Delete"
                                                    style={{
                                                        backgroundColor: 'transparent',
                                                        border: '1px solid #dc3545',
                                                        color: '#dc3545',
                                                        borderRadius: '4px',
                                                        width: '32px',
                                                        height: '32px'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.target.style.backgroundColor = '#dc3545';
                                                        e.target.style.color = 'white';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.target.style.backgroundColor = 'transparent';
                                                        e.target.style.color = '#dc3545';
                                                    }}
                                                >
                                                    <i className="fa fa-trash"></i>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Pagination Controls */}
            {filteredTemplates.length > pagination.limit && (
                <div className="d-flex justify-content-between align-items-center mt-4">
                    <div className="text-sm" style={{ color: '#667781' }}>
                        Showing {((pagination.page - 1) * pagination.limit) + 1} to {Math.min(pagination.page * pagination.limit, filteredTemplates.length)} of {filteredTemplates.length} templates
                    </div>
                    <nav>
                        <ul className="pagination pagination-sm mb-0">
                            <li className={`page-item ${pagination.page === 1 ? 'disabled' : ''}`}>
                                <button 
                                    className="page-link"
                                    onClick={() => handlePageChange(pagination.page - 1)}
                                    disabled={pagination.page === 1}
                                    style={{ 
                                        backgroundColor: 'white',
                                        border: '1px solid #e9ecef',
                                        color: '#667781'
                                    }}
                                >
                                    <i className="fa fa-chevron-left"></i>
                                </button>
                            </li>
                            
                            {/* Page numbers */}
                            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                const pageNumber = Math.max(1, Math.min(totalPages - 4, pagination.page - 2)) + i;
                                if (pageNumber > totalPages) return null;
                                
                                return (
                                    <li key={pageNumber} className={`page-item ${pagination.page === pageNumber ? 'active' : ''}`}>
                                        <button
                                            className="page-link"
                                            onClick={() => handlePageChange(pageNumber)}
                                            style={{
                                                backgroundColor: pagination.page === pageNumber ? '#25D366' : 'white',
                                                border: '1px solid #e9ecef',
                                                color: pagination.page === pageNumber ? 'white' : '#667781'
                                            }}
                                        >
                                            {pageNumber}
                                        </button>
                                    </li>
                                );
                            })}
                            
                            <li className={`page-item ${pagination.page === totalPages ? 'disabled' : ''}`}>
                                <button 
                                    className="page-link"
                                    onClick={() => handlePageChange(pagination.page + 1)}
                                    disabled={pagination.page === totalPages}
                                    style={{ 
                                        backgroundColor: 'white',
                                        border: '1px solid #e9ecef',
                                        color: '#667781'
                                    }}
                                >
                                    <i className="fa fa-chevron-right"></i>
                                </button>
                            </li>
                        </ul>
                    </nav>
                </div>
            )}

            
            
            {/* Usage Analytics Dashboard */}
            <div className="row my-4 g-3">
                <div className="col-12">
                    <div 
                        className="p-4 border-0 shadow-sm"
                        style={{ 
                            backgroundColor: '#F0F0F0', 
                            borderRadius: '8px',
                            border: '1px solid #e9ecef'
                        }}
                    >
                        <div className="d-flex align-items-center mb-4">
                            <i className="fa fa-analytics me-3" style={{ color: '#25D366', fontSize: '1.5rem' }}></i>
                            <div>
                                <h5 className="mb-0 fw-bold" style={{ color: '#111B21' }}>Usage Analytics Dashboard</h5>
                                <small className="text-muted" style={{ color: '#667781' }}>Comprehensive template performance insights</small>
                            </div>
                        </div>

                        <div className="row g-4">
                            {/* Template Performance Chart */}
                            <div className="col-lg-8">
                                <div 
                                    className="p-3"
                                    style={{ 
                                        backgroundColor: '#FFFFFF', 
                                        borderRadius: '6px',
                                        border: '1px solid #e9ecef'
                                    }}
                                >
                                    <h6 className="fw-bold mb-3" style={{ color: '#111B21' }}>
                                        <i className="fa fa-chart-line me-2" style={{ color: '#128C7E' }}></i>
                                        Template Usage Trends
                                    </h6>
                                    <div className="row g-3">
                                        {filteredTemplates.slice(0, 5).map((template, index) => {
                                            const usagePercentage = stats.totalUsage > 0 ? 
                                                ((template.usage_count || 0) / stats.totalUsage * 100) : 0;
                                            return (
                                                <div key={template.id} className="col-12">
                                                    <div className="d-flex align-items-center mb-2">
                                                        <div className="flex-grow-1">
                                                            <div className="d-flex justify-content-between align-items-center">
                                                                <span style={{ color: '#111B21', fontSize: '0.9rem', fontWeight: '500' }}>
                                                                    {template.name}
                                                                </span>
                                                                <span style={{ color: '#667781', fontSize: '0.8rem' }}>
                                                                    {template.usage_count || 0} uses ({usagePercentage.toFixed(1)}%)
                                                                </span>
                                                            </div>
                                                            <div 
                                                                className="progress mt-1" 
                                                                style={{ height: '6px', backgroundColor: '#ECE5DD' }}
                                                            >
                                                                <div 
                                                                    className="progress-bar" 
                                                                    style={{ 
                                                                        width: `${Math.max(usagePercentage, 2)}%`,
                                                                        backgroundColor: index === 0 ? '#25D366' : 
                                                                                        index === 1 ? '#128C7E' : 
                                                                                        index === 2 ? '#67D366' : '#A8D366'
                                                                    }}
                                                                ></div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    {filteredTemplates.length === 0 && (
                                        <div className="text-center py-4" style={{ color: '#667781' }}>
                                            <i className="fa fa-chart-line fa-2x mb-2"></i>
                                            <p>No usage data available</p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Usage Summary */}
                            <div className="col-lg-4">
                                <div 
                                    className="p-3 h-100"
                                    style={{ 
                                        backgroundColor: '#FFFFFF', 
                                        borderRadius: '6px',
                                        border: '1px solid #e9ecef'
                                    }}
                                >
                                    <h6 className="fw-bold mb-3" style={{ color: '#111B21' }}>
                                        <i className="fa fa-chart-pie me-2" style={{ color: '#128C7E' }}></i>
                                        Usage Summary
                                    </h6>
                                    <div className="mb-3">
                                        <div className="d-flex justify-content-between align-items-center mb-2">
                                            <span style={{ color: '#667781', fontSize: '0.85rem' }}>Total Usage</span>
                                            <span className="fw-bold" style={{ color: '#111B21', fontSize: '1.1rem' }}>
                                                {stats.totalUsage}
                                            </span>
                                        </div>
                                        <div className="d-flex justify-content-between align-items-center mb-2">
                                            <span style={{ color: '#667781', fontSize: '0.85rem' }}>Average per Template</span>
                                            <span className="fw-bold" style={{ color: '#25D366' }}>
                                                {stats.avgUsagePerTemplate}
                                            </span>
                                        </div>
                                        <div className="d-flex justify-content-between align-items-center mb-2">
                                            <span style={{ color: '#667781', fontSize: '0.85rem' }}>Most Used</span>
                                            <span className="fw-bold" style={{ color: '#128C7E', fontSize: '0.85rem' }}>
                                                {stats.mostUsed?.usage_count || 0}
                                            </span>
                                        </div>
                                        <div className="d-flex justify-content-between align-items-center">
                                            <span style={{ color: '#667781', fontSize: '0.85rem' }}>Templates</span>
                                            <span className="fw-bold" style={{ color: '#667781', fontSize: '0.85rem' }}>
                                                {stats.total}
                                            </span>
                                        </div>
                                    </div>
                                    <hr style={{ margin: '1rem 0', borderColor: '#E4E6EA' }} />
                                    <div>
                                        <div className="text-center">
                                            <div className="d-flex align-items-center justify-content-center mb-2">
                                                <i className="fa fa-trophy me-2" style={{ color: '#FFD700' }}></i>
                                                <small style={{ color: '#667781' }}>Top Performer</small>
                                            </div>
                                            <div className="fw-bold" style={{ color: '#111B21', fontSize: '0.9rem' }}>
                                                {stats.mostUsed?.name || 'No data'}
                                            </div>
                                            <small style={{ color: '#25D366', fontSize: '0.8rem' }}>
                                                {stats.mostUsed ? 
                                                    `${((stats.mostUsed.usage_count / Math.max(stats.totalUsage, 1)) * 100).toFixed(1)}% of total usage` 
                                                    : 'No usage yet'
                                                }
                                            </small>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Additional Analytics Row */}
                        <div className="row g-3 mt-2">
                            <div className="col-lg-3 col-md-6">
                                <div className="text-center p-3" style={{ 
                                    backgroundColor: '#FFFFFF', 
                                    borderRadius: '6px',
                                    border: '1px solid #e9ecef'
                                }}>
                                    <i className="fa fa-clock mb-2" style={{ color: '#128C7E', fontSize: '1.5rem' }}></i>
                                    <div className="fw-bold" style={{ color: '#111B21' }}>
                                        {stats.recentlyCreated}
                                    </div>
                                    <small style={{ color: '#667781' }}>Recent (7 days)</small>
                                </div>
                            </div>
                            <div className="col-lg-3 col-md-6">
                                <div className="text-center p-3" style={{ 
                                    backgroundColor: '#FFFFFF', 
                                    borderRadius: '6px',
                                    border: '1px solid #e9ecef'
                                }}>
                                    <i className="fa fa-check-circle mb-2" style={{ color: '#25D366', fontSize: '1.5rem' }}></i>
                                    <div className="fw-bold" style={{ color: '#111B21' }}>
                                        {stats.total > 0 ? ((stats.activeTemplates / stats.total) * 100).toFixed(1) : 0}%
                                    </div>
                                    <small style={{ color: '#667781' }}>Active Rate</small>
                                </div>
                            </div>
                            <div className="col-lg-3 col-md-6">
                                <div className="text-center p-3" style={{ 
                                    backgroundColor: '#FFFFFF', 
                                    borderRadius: '6px',
                                    border: '1px solid #e9ecef'
                                }}>
                                    <i className="fa fa-users mb-2" style={{ color: '#128C7E', fontSize: '1.5rem' }}></i>
                                    <div className="fw-bold" style={{ color: '#111B21' }}>
                                        {Object.keys(stats.byCategory).length}
                                    </div>
                                    <small style={{ color: '#667781' }}>Categories</small>
                                </div>
                            </div>
                            <div className="col-lg-3 col-md-6">
                                <div className="text-center p-3" style={{ 
                                    backgroundColor: '#FFFFFF', 
                                    borderRadius: '6px',
                                    border: '1px solid #e9ecef'
                                }}>
                                    <i className="fa fa-fire mb-2" style={{ color: '#FF6B6B', fontSize: '1.5rem' }}></i>
                                    <div className="fw-bold" style={{ color: '#111B21' }}>
                                        {stats.usageGrowth > 5 ? 'Hot' : stats.usageGrowth > 0 ? 'Warm' : 'Cool'}
                                    </div>
                                    <small style={{ color: '#667781' }}>Activity Level</small>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>  
            
            {/* Modal - WhatsApp Web Style */}
            {showModal && (
                <div 
                    className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
                    style={{ 
                        backgroundColor: 'rgba(0, 0, 0, 0.5)', 
                        zIndex: 1050,
                        backdropFilter: 'blur(2px)'
                    }}
                    onClick={() => setShowModal(false)}
                >
                    <div 
                        className="shadow-lg"
                        style={{ 
                            backgroundColor: 'white',
                            borderRadius: '8px',
                            width: '90%',
                            maxWidth: '600px',
                            maxHeight: '90vh',
                            overflow: 'hidden'
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div 
                            className="d-flex align-items-center justify-content-between p-4"
                            style={{ 
                                backgroundColor: '#25D366',
                                color: 'white',
                                borderBottom: '1px solid #e9ecef'
                            }}
                        >
                            <div className="d-flex align-items-center">
                                <i className={`fa ${editingTemplate ? 'fa-edit' : 'fa-plus'} me-3`} style={{ fontSize: '1.2rem' }}></i>
                                <div>
                                    <h5 className="mb-0 fw-bold">
                                        {editingTemplate ? 'Edit Template' : 'Create New Template'}
                                    </h5>
                                    <small style={{ opacity: 0.9 }}>
                                        {editingTemplate ? 'Update your message template' : 'Create a new message template'}
                                    </small>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="btn btn-link text-white p-0"
                                onClick={() => setShowModal(false)}
                                style={{ 
                                    fontSize: '1.5rem', 
                                    textDecoration: 'none',
                                    opacity: 0.9
                                }}
                                onMouseEnter={(e) => e.target.style.opacity = '1'}
                                onMouseLeave={(e) => e.target.style.opacity = '0.9'}
                            >
                                ×
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-4" style={{ backgroundColor: '#ECE5DD', maxHeight: '70vh', overflowY: 'auto' }}>
                            <form onSubmit={handleSubmit}>
                                <div className="mb-3">
                                    <label className="form-label fw-bold d-flex align-items-center" style={{ color: '#111B21' }}>
                                        <i className="fa fa-tag me-2" style={{ color: '#25D366' }}></i>
                                        Template Name
                                    </label>
                                    <input
                                        type="text"
                                        name="name"
                                        className="form-control"
                                        value={formData.name}
                                        onChange={handleInputChange}
                                        placeholder="Enter template name..."
                                        required
                                        style={{
                                            backgroundColor: 'white',
                                            border: '1px solid #e9ecef',
                                            borderRadius: '6px',
                                            padding: '12px 16px',
                                            fontSize: '0.9rem'
                                        }}
                                    />
                                </div>

                                <div className="mb-3">
                                    <label className="form-label fw-bold d-flex align-items-center" style={{ color: '#111B21' }}>
                                        <i className="fa fa-folder me-2" style={{ color: '#25D366' }}></i>
                                        Category
                                    </label>
                                    <select
                                        name="category"
                                        className="form-select"
                                        value={formData.category}
                                        onChange={handleInputChange}
                                        style={{
                                            backgroundColor: 'white',
                                            border: '1px solid #e9ecef',
                                            borderRadius: '6px',
                                            padding: '12px 16px',
                                            fontSize: '0.9rem'
                                        }}
                                    >
                                        {categories.map(cat => (
                                            <option key={cat.value} value={cat.value}>
                                                {cat.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="mb-3">
                                    <label className="form-label fw-bold d-flex align-items-center" style={{ color: '#111B21' }}>
                                        <i className="fa fa-comment-alt me-2" style={{ color: '#25D366' }}></i>
                                        Message Content
                                    </label>
                                    <textarea
                                        name="content"
                                        className="form-control"
                                        rows="6"
                                        value={formData.content}
                                        onChange={handleInputChange}
                                        placeholder="Enter your message template...&#10;&#10;Use {variableName} for dynamic content&#10;Example: Hello {name}, your order {orderNumber} is ready!"
                                        required
                                        style={{
                                            backgroundColor: 'white',
                                            border: '1px solid #e9ecef',
                                            borderRadius: '6px',
                                            padding: '12px 16px',
                                            fontSize: '0.9rem',
                                            minHeight: '120px',
                                            resize: 'vertical'
                                        }}
                                    />
                                    <small className="d-flex align-items-center mt-2" style={{ color: '#667781' }}>
                                        <i className="fa fa-info-circle me-2" style={{ color: '#25D366' }}></i>
                                        Use {"{variable}"} syntax for dynamic content (e.g., {"{name}"}, {"{company}"})
                                    </small>
                                </div>

                                {formData.variables.length > 0 && (
                                    <div className="mb-3">
                                        <label className="form-label fw-bold d-flex align-items-center" style={{ color: '#111B21' }}>
                                            <i className="fa fa-code me-2" style={{ color: '#25D366' }}></i>
                                            Detected Variables
                                        </label>
                                        <div className="d-flex flex-wrap gap-2">
                                            {formData.variables.map((variable, index) => (
                                                <span 
                                                    key={index} 
                                                    className="px-2 py-1"
                                                    style={{
                                                        backgroundColor: '#25D366',
                                                        color: 'white',
                                                        borderRadius: '4px',
                                                        fontSize: '0.8rem',
                                                        fontFamily: 'monospace'
                                                    }}
                                                >
                                                    {"{" + variable + "}"}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="d-flex justify-content-end gap-2 mt-4">
                                    <button
                                        type="button"
                                        className="btn"
                                        onClick={() => setShowModal(false)}
                                        style={{
                                            backgroundColor: 'transparent',
                                            border: '1px solid #667781',
                                            color: '#667781',
                                            borderRadius: '6px',
                                            padding: '10px 24px'
                                        }}
                                        onMouseEnter={(e) => {
                                            e.target.style.backgroundColor = '#667781';
                                            e.target.style.color = 'white';
                                        }}
                                        onMouseLeave={(e) => {
                                            e.target.style.backgroundColor = 'transparent';
                                            e.target.style.color = '#667781';
                                        }}
                                    >
                                        Cancel
                                    </button>
                                    <button 
                                        type="submit" 
                                        className="btn"
                                        style={{
                                            backgroundColor: '#25D366',
                                            border: '1px solid #25D366',
                                            color: 'white',
                                            borderRadius: '6px',
                                            padding: '10px 24px'
                                        }}
                                        onMouseEnter={(e) => e.target.style.backgroundColor = '#128C7E'}
                                        onMouseLeave={(e) => e.target.style.backgroundColor = '#25D366'}
                                    >
                                        <i className={`fa ${editingTemplate ? 'fa-save' : 'fa-plus'} me-2`}></i>
                                        {editingTemplate ? 'Update Template' : 'Create Template'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Preview Modal */}
            {showPreview && previewTemplate && (
                <div 
                    className="modal-backdrop show"
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        backgroundColor: 'rgba(17, 27, 33, 0.7)',
                        zIndex: 1050,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                    }}
                    onClick={() => setShowPreview(false)}
                >
                    <div 
                        className="modal-content"
                        style={{
                            backgroundColor: '#F0F0F0',
                            borderRadius: '8px',
                            border: 'none',
                            maxWidth: '600px',
                            width: '90%',
                            maxHeight: '80vh',
                            overflow: 'auto'
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div 
                            style={{
                                padding: '20px',
                                borderBottom: '1px solid #E4E6EA',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                backgroundColor: '#FFFFFF'
                            }}
                        >
                            <h5 style={{color: '#111B21', margin: 0}}>
                                <i className="fa fa-eye me-2" style={{color: '#128C7E'}}></i>
                                Template Preview
                            </h5>
                            <button
                                type="button"
                                className="btn-close"
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    fontSize: '20px',
                                    cursor: 'pointer',
                                    color: '#667781'
                                }}
                                onClick={() => setShowPreview(false)}
                            >
                                <i className="fa fa-times"></i>
                            </button>
                        </div>
                        
                        <div style={{padding: '20px', backgroundColor: '#FFFFFF'}}>
                            <div className="row mb-3">
                                <div className="col-md-6">
                                    <strong style={{color: '#111B21'}}>Name:</strong>
                                    <p style={{color: '#667781', marginBottom: 0}}>{previewTemplate.name}</p>
                                </div>
                                <div className="col-md-6">
                                    <strong style={{color: '#111B21'}}>Category:</strong>
                                    <p style={{color: '#667781', marginBottom: 0}}>{previewTemplate.category}</p>
                                </div>
                            </div>
                            
                            <div className="row mb-3">
                                <div className="col-md-6">
                                    <strong style={{color: '#111B21'}}>Language:</strong>
                                    <p style={{color: '#667781', marginBottom: 0}}>{previewTemplate.language}</p>
                                </div>
                                <div className="col-md-6">
                                    <strong style={{color: '#111B21'}}>Status:</strong>
                                    <span 
                                        className="badge"
                                        style={{
                                            backgroundColor: previewTemplate.status === 'APPROVED' ? '#25D366' : '#FFC107',
                                            color: 'white'
                                        }}
                                    >
                                        {previewTemplate.status}
                                    </span>
                                </div>
                            </div>

                            {previewTemplate.header && (
                                <div className="mb-3">
                                    <strong style={{color: '#111B21'}}>Header:</strong>
                                    <div 
                                        style={{
                                            backgroundColor: '#ECE5DD',
                                            padding: '12px',
                                            borderRadius: '8px',
                                            marginTop: '8px',
                                            border: '1px solid #E4E6EA'
                                        }}
                                    >
                                        {previewTemplate.header}
                                    </div>
                                </div>
                            )}

                            <div className="mb-3">
                                <strong style={{color: '#111B21'}}>Body:</strong>
                                <div 
                                    style={{
                                        backgroundColor: '#ECE5DD',
                                        padding: '12px',
                                        borderRadius: '8px',
                                        marginTop: '8px',
                                        border: '1px solid #E4E6EA',
                                        minHeight: '100px',
                                        whiteSpace: 'pre-wrap'
                                    }}
                                >
                                    {previewTemplate.body}
                                </div>
                            </div>

                            {previewTemplate.footer && (
                                <div className="mb-3">
                                    <strong style={{color: '#111B21'}}>Footer:</strong>
                                    <div 
                                        style={{
                                            backgroundColor: '#ECE5DD',
                                            padding: '12px',
                                            borderRadius: '8px',
                                            marginTop: '8px',
                                            border: '1px solid #E4E6EA'
                                        }}
                                    >
                                        {previewTemplate.footer}
                                    </div>
                                </div>
                            )}

                            {previewTemplate.buttons && previewTemplate.buttons.length > 0 && (
                                <div className="mb-3">
                                    <strong style={{color: '#111B21'}}>Buttons:</strong>
                                    <div style={{marginTop: '8px'}}>
                                        {previewTemplate.buttons.map((button, index) => (
                                            <div 
                                                key={index}
                                                style={{
                                                    backgroundColor: '#25D366',
                                                    color: 'white',
                                                    padding: '8px 16px',
                                                    borderRadius: '20px',
                                                    display: 'inline-block',
                                                    margin: '4px 8px 4px 0',
                                                    fontSize: '14px'
                                                }}
                                            >
                                                <i className={`fa ${button.type === 'URL' ? 'fa-link' : button.type === 'PHONE_NUMBER' ? 'fa-phone' : 'fa-reply'} me-2`}></i>
                                                {button.text}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                        
                        <div 
                            style={{
                                padding: '20px',
                                borderTop: '1px solid #E4E6EA',
                                backgroundColor: '#F0F0F0',
                                textAlign: 'right'
                            }}
                        >
                            <button 
                                type="button"
                                className="btn me-2"
                                style={{
                                    backgroundColor: '#128C7E',
                                    border: '1px solid #128C7E',
                                    color: 'white',
                                    borderRadius: '6px',
                                    padding: '8px 20px'
                                }}
                                onClick={() => {
                                    setShowPreview(false);
                                    setEditingTemplate(previewTemplate);
                                    setShowModal(true);
                                }}
                                onMouseEnter={(e) => e.target.style.backgroundColor = '#25D366'}
                                onMouseLeave={(e) => e.target.style.backgroundColor = '#128C7E'}
                            >
                                <i className="fa fa-edit me-2"></i>
                                Edit Template
                            </button>
                            <button 
                                type="button"
                                className="btn"
                                style={{
                                    backgroundColor: 'transparent',
                                    border: '1px solid #667781',
                                    color: '#667781',
                                    borderRadius: '6px',
                                    padding: '8px 20px'
                                }}
                                onClick={() => setShowPreview(false)}
                                onMouseEnter={(e) => {
                                    e.target.style.backgroundColor = '#667781';
                                    e.target.style.color = 'white';
                                }}
                                onMouseLeave={(e) => {
                                    e.target.style.backgroundColor = 'transparent';
                                    e.target.style.color = '#667781';
                                }}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Templates;