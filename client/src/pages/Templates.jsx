import axios from "axios";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const Templates = () => {
    const [templates, setTemplates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingTemplate, setEditingTemplate] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("all");

    const [formData, setFormData] = useState({
        name: "",
        content: "",
        category: "general",
        variables: []
    });

    const categories = [
        { value: "general", label: "General", icon: "💬" },
        { value: "marketing", label: "Marketing", icon: "📢" },
        { value: "support", label: "Support", icon: "🛠️" },
        { value: "sales", label: "Sales", icon: "💰" },
        { value: "greetings", label: "Greetings", icon: "👋" },
        { value: "notifications", label: "Notifications", icon: "🔔" }
    ];

    const [stats, setStats] = useState({
        total: 0,
        byCategory: {},
        mostUsed: null
    });

    useEffect(() => {
        fetchTemplates();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const fetchTemplates = async () => {
        try {
            const response = await axios.get(`${API_BASE_URL}/api/templates`);
            setTemplates(response.data);
            calculateStats(response.data);
        } catch (error) {
            console.error("Error fetching templates:", error);
            toast.error("Failed to fetch templates");
        } finally {
            setLoading(false);
        }
    };

    const calculateStats = (templateList) => {
        const byCategory = {};
        categories.forEach(cat => {
            byCategory[cat.value] = templateList.filter(t => t.category === cat.value).length;
        });

        const mostUsed = templateList.reduce((prev, current) =>
            (prev && prev.usage_count > current.usage_count) ? prev : current, null
        );

        setStats({
            total: templateList.length,
            byCategory,
            mostUsed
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

        if (!formData.name.trim() || !formData.content.trim()) {
            toast.error("Name and content are required");
            return;
        }

        try {
            if (editingTemplate) {
                await axios.put(`${API_BASE_URL}/api/templates/${editingTemplate.id}`, formData);
                toast.success("Template updated successfully!");
            } else {
                await axios.post(`${API_BASE_URL}/api/templates`, formData);
                toast.success("Template created successfully!");
            }

            fetchTemplates();
            resetForm();
            setShowModal(false);
        } catch (error) {
            console.error("Error saving template:", error);
            toast.error("Failed to save template");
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

    const handleDelete = async (id) => {
        if (!window.confirm("Are you sure you want to delete this template?")) {
            return;
        }

        try {
            await axios.delete(`${API_BASE_URL}/api/templates/${id}`);
            toast.success("Template deleted successfully!");
            fetchTemplates();
        } catch (error) {
            console.error("Error deleting template:", error);
            toast.error("Failed to delete template");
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

    const filteredTemplates = templates.filter(template => {
        const matchesSearch = template.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            template.content.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesCategory = selectedCategory === "all" || template.category === selectedCategory;
        return matchesSearch && matchesCategory;
    });

    const getCategoryIcon = (category) => {
        const cat = categories.find(c => c.value === category);
        return cat ? cat.icon : "💬";
    };

    const getCategoryLabel = (category) => {
        const cat = categories.find(c => c.value === category);
        return cat ? cat.label : "General";
    };

    return (
        <>
            <style jsx>{`
        .templates-container {
          background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
          min-height: 100vh;
          padding: 2rem 0;
        }

        .main-card {
          background: white;
          border-radius: 20px;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
          border: none;
          overflow: hidden;
        }

        .card-header-custom {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          padding: 2rem;
          border: none;
        }

        .stats-card {
          background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
          border-radius: 15px;
          color: white;
          padding: 1.5rem;
          text-align: center;
          box-shadow: 0 10px 20px rgba(79, 172, 254, 0.3);
          transition: transform 0.3s ease;
          margin-bottom: 1rem;
        }

        .stats-card:hover {
          transform: translateY(-5px);
        }

        .template-card {
          background: white;
          border-radius: 15px;
          box-shadow: 0 5px 15px rgba(0, 0, 0, 0.08);
          transition: all 0.3s ease;
          border: 1px solid #e9ecef;
          margin-bottom: 1.5rem;
          overflow: hidden;
        }

        .template-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
        }

        .template-header {
          background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
          padding: 1rem 1.5rem;
          border-bottom: 1px solid #e9ecef;
        }

        .template-content {
          padding: 1.5rem;
        }

        .category-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.25rem 0.75rem;
          border-radius: 15px;
          font-size: 0.85rem;
          font-weight: 500;
        }

        .btn-primary-custom {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border: none;
          border-radius: 25px;
          padding: 10px 1.5rem;
          font-weight: 600;
          transition: all 0.3s ease;
          box-shadow: 0 5px 15px rgba(102, 126, 234, 0.4);
        }

        .btn-primary-custom:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 25px rgba(102, 126, 234, 0.6);
        }

        .search-input {
          border-radius: 25px;
          border: 2px solid #e9ecef;
          padding: 10px 20px;
          transition: all 0.3s ease;
        }

        .search-input:focus {
          border-color: #667eea;
          box-shadow: 0 0 0 0.2rem rgba(102, 126, 234, 0.25);
        }

        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 0.5);
          z-index: 1050;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .modal-content-custom {
          background: white;
          border-radius: 20px;
          width: 90%;
          max-width: 600px;
          max-height: 90vh;
          overflow-y: auto;
          box-shadow: 0 25px 50px rgba(0, 0, 0, 0.3);
        }

        .modal-header-custom {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          padding: 1.5rem;
          border: none;
        }

        .form-control-custom {
          border-radius: 10px;
          border: 2px solid #e9ecef;
          padding: 12px 15px;
          transition: all 0.3s ease;
        }

        .form-control-custom:focus {
          border-color: #667eea;
          box-shadow: 0 0 0 0.2rem rgba(102, 126, 234, 0.25);
        }

        .variable-tag {
          background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
          color: white;
          padding: 0.25rem 0.75rem;
          border-radius: 15px;
          font-size: 0.85rem;
          margin: 0.25rem;
          display: inline-block;
        }

        .fade-in {
          animation: fadeIn 0.6s ease-in;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .loading-spinner {
          width: 60px;
          height: 60px;
          border: 4px solid rgba(102, 126, 234, 0.3);
          border-left: 4px solid #667eea;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>

            <div className="templates-container">
                <div className="container">
                    <div className="main-card fade-in">
                        <div className="card-header-custom text-center">
                            <h1 className="h3 mb-2">📝 Message Templates</h1>
                            <p className="mb-0 opacity-75">Create and manage reusable message templates</p>
                        </div>

                        <div className="card-body p-4">
                            {/* Statistics */}
                            <div className="row mb-4">
                                <div className="col-md-3 col-sm-6">
                                    <div className="stats-card">
                                        <div className="h3 mb-1">{stats.total}</div>
                                        <small>Total Templates</small>
                                    </div>
                                </div>
                                <div className="col-md-3 col-sm-6">
                                    <div className="stats-card" style={{ background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' }}>
                                        <div className="h3 mb-1">{Object.values(stats.byCategory).reduce((a, b) => Math.max(a, b), 0)}</div>
                                        <small>Largest Category</small>
                                    </div>
                                </div>
                                <div className="col-md-3 col-sm-6">
                                    <div className="stats-card" style={{ background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)' }}>
                                        <div className="h3 mb-1">{stats.mostUsed?.usage_count || 0}</div>
                                        <small>Most Used</small>
                                    </div>
                                </div>
                                <div className="col-md-3 col-sm-6">
                                    <div className="stats-card" style={{ background: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)' }}>
                                        <div className="h3 mb-1">{categories.length}</div>
                                        <small>Categories</small>
                                    </div>
                                </div>
                            </div>

                            {/* Controls */}
                            <div className="row mb-4">
                                <div className="col-md-4">
                                    <input
                                        type="text"
                                        className="form-control search-input"
                                        placeholder="🔍 Search templates..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                    />
                                </div>
                                <div className="col-md-4">
                                    <select
                                        className="form-select search-input"
                                        value={selectedCategory}
                                        onChange={(e) => setSelectedCategory(e.target.value)}
                                    >
                                        <option value="all">All Categories</option>
                                        {categories.map(cat => (
                                            <option key={cat.value} value={cat.value}>
                                                {cat.icon} {cat.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="col-md-4 text-end">
                                    <button
                                        className="btn btn-primary-custom"
                                        onClick={() => {
                                            resetForm();
                                            setShowModal(true);
                                        }}
                                    >
                                        ➕ New Template
                                    </button>
                                </div>
                            </div>

                            {/* Templates List */}
                            {loading ? (
                                <div className="text-center py-5">
                                    <div className="loading-spinner mx-auto mb-3"></div>
                                    <p className="text-muted">Loading templates...</p>
                                </div>
                            ) : filteredTemplates.length === 0 ? (
                                <div className="text-center py-5">
                                    <div className="mb-3" style={{ fontSize: '4rem' }}>📝</div>
                                    <h4 className="text-muted">No Templates Found</h4>
                                    <p className="text-muted">
                                        {searchTerm || selectedCategory !== "all"
                                            ? "Try adjusting your search or filters"
                                            : "Create your first message template to get started"
                                        }
                                    </p>
                                </div>
                            ) : (
                                <div className="row">
                                    {filteredTemplates.map((template) => (
                                        <div key={template.id} className="col-lg-6 col-md-12">
                                            <div className="template-card">
                                                <div className="template-header">
                                                    <div className="d-flex justify-content-between align-items-center">
                                                        <h6 className="mb-1 fw-bold">{template.name}</h6>
                                                        <div className="d-flex gap-1">
                                                            <button
                                                                className="btn btn-sm btn-outline-primary"
                                                                onClick={() => handleEdit(template)}
                                                                title="Edit"
                                                            >
                                                                ✏️
                                                            </button>
                                                            <button
                                                                className="btn btn-sm btn-outline-success"
                                                                onClick={() => handleDuplicate(template)}
                                                                title="Duplicate"
                                                            >
                                                                📋
                                                            </button>
                                                            <button
                                                                className="btn btn-sm btn-outline-danger"
                                                                onClick={() => handleDelete(template.id)}
                                                                title="Delete"
                                                            >
                                                                🗑️
                                                            </button>
                                                        </div>
                                                    </div>
                                                    <div className="d-flex justify-content-between align-items-center mt-2">
                                                        <span className="category-badge" style={{
                                                            background: template.category === 'marketing' ? '#f093fb' :
                                                                template.category === 'sales' ? '#43e97b' :
                                                                    template.category === 'support' ? '#4facfe' :
                                                                        template.category === 'greetings' ? '#fa709a' :
                                                                            template.category === 'notifications' ? '#fee140' : '#667eea',
                                                            color: 'white'
                                                        }}>
                                                            {getCategoryIcon(template.category)} {getCategoryLabel(template.category)}
                                                        </span>
                                                        <small className="text-muted">Used {template.usage_count || 0} times</small>
                                                    </div>
                                                </div>
                                                <div className="template-content">
                                                    <p className="text-muted mb-3" style={{
                                                        display: '-webkit-box',
                                                        WebkitLineClamp: 3,
                                                        WebkitBoxOrient: 'vertical',
                                                        overflow: 'hidden'
                                                    }}>
                                                        {template.content}
                                                    </p>
                                                    {template.variables && template.variables.length > 0 && (
                                                        <div className="mb-2">
                                                            <small className="text-muted d-block mb-1">Variables:</small>
                                                            {template.variables.map((variable, index) => (
                                                                <span key={index} className="variable-tag">
                                                                    {variable}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}
                                                    <small className="text-muted">
                                                        Created: {new Date(template.created_at).toLocaleDateString()}
                                                    </small>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Modal */}
                {showModal && (
                    <div className="modal-overlay" onClick={() => setShowModal(false)}>
                        <div className="modal-content-custom" onClick={(e) => e.stopPropagation()}>
                            <div className="modal-header-custom">
                                <h5 className="mb-0">
                                    {editingTemplate ? '✏️ Edit Template' : '➕ Create New Template'}
                                </h5>
                                <button
                                    type="button"
                                    className="btn btn-link text-white p-0 ms-3"
                                    onClick={() => setShowModal(false)}
                                    style={{ fontSize: '1.5rem', textDecoration: 'none' }}
                                >
                                    ×
                                </button>
                            </div>

                            <div className="p-4">
                                <form onSubmit={handleSubmit}>
                                    <div className="mb-3">
                                        <label className="form-label fw-bold">Template Name</label>
                                        <input
                                            type="text"
                                            name="name"
                                            className="form-control form-control-custom"
                                            value={formData.name}
                                            onChange={handleInputChange}
                                            placeholder="Enter template name..."
                                            required
                                        />
                                    </div>

                                    <div className="mb-3">
                                        <label className="form-label fw-bold">Category</label>
                                        <select
                                            name="category"
                                            className="form-select form-control-custom"
                                            value={formData.category}
                                            onChange={handleInputChange}
                                        >
                                            {categories.map(cat => (
                                                <option key={cat.value} value={cat.value}>
                                                    {cat.icon} {cat.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="mb-3">
                                        <label className="form-label fw-bold">Message Content</label>
                                        <textarea
                                            name="content"
                                            className="form-control form-control-custom"
                                            rows="6"
                                            value={formData.content}
                                            onChange={handleInputChange}
                                            placeholder="Enter your message template...&#10;&#10;Use {variableName} for dynamic content&#10;Example: Hello {name}, your order {orderNumber} is ready!"
                                            required
                                        />
                                        <small className="text-muted">
                                            💡 Use {"{variable}"} syntax for dynamic content (e.g., {"{name}"}, {"{company}"})
                                        </small>
                                    </div>

                                    {formData.variables.length > 0 && (
                                        <div className="mb-3">
                                            <label className="form-label fw-bold">Detected Variables</label>
                                            <div>
                                                {formData.variables.map((variable, index) => (
                                                    <span key={index} className="variable-tag">
                                                        {variable}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    <div className="d-flex justify-content-end gap-2">
                                        <button
                                            type="button"
                                            className="btn btn-secondary"
                                            onClick={() => setShowModal(false)}
                                        >
                                            Cancel
                                        </button>
                                        <button type="submit" className="btn btn-primary-custom">
                                            {editingTemplate ? 'Update Template' : 'Create Template'}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
};

export default Templates;