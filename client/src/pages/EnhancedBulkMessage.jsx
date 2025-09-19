import axios from "axios";
import { useCallback, useEffect, useRef, useState } from "react";
import { v4 as uuidv4 } from "uuid";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const EnhancedBulkMessage = () => {
  const [formData, setFormData] = useState({
    numbers: "",
    message: "",
    file: null,
  });

  const [progress, setProgress] = useState({
    total: 0,
    sent: 0,
    failed: 0,
    currentNumber: "",
  });

  const [results, setResults] = useState([]);
  const [sending, setSending] = useState(false);
  const [validNumbersCount, setValidNumbersCount] = useState(0);
  const [messageLength, setMessageLength] = useState(0);

  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [showVariables, setShowVariables] = useState(false);
  const [templateVariables, setTemplateVariables] = useState({});
  const [filePreview, setFilePreview] = useState(null);
  const resultsRef = useRef(null);
  const fileInputRef = useRef(null);

  // CMS Integration state
  const [targetMode, setTargetMode] = useState('manual'); // 'manual', 'labels', 'groups', 'customers', 'custom'
  const [labels, setLabels] = useState([]);
  const [customerGroups, setCustomerGroups] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [selectedLabels, setSelectedLabels] = useState([]);
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [selectedCustomers, setSelectedCustomers] = useState([]);
  const [cmsFilters, setCmsFilters] = useState({
    status: 'all',
    search: '',
    include_inactive: false
  });
  const [previewCustomers, setPreviewCustomers] = useState([]);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const updateCustomerPreview = useCallback(async () => {
    if (targetMode === 'manual') return;

    setLoadingPreview(true);
    try {
      const params = new URLSearchParams();
      
      if (targetMode === 'labels' && selectedLabels.length > 0) {
        params.append('labels', selectedLabels.join(','));
      }
      
      if (targetMode === 'groups' && selectedGroups.length > 0) {
        params.append('groups', selectedGroups.join(','));
      }
      
      if (targetMode === 'customers' && selectedCustomers.length > 0) {
        params.append('customer_ids', selectedCustomers.join(','));
      }
      
      if (cmsFilters.status !== 'all') {
        params.append('status', cmsFilters.status);
      }
      
      if (cmsFilters.search.trim()) {
        params.append('search', cmsFilters.search);
      }
      
      params.append('include_inactive', cmsFilters.include_inactive);

      const response = await axios.get(`${API_BASE_URL}/api/customers/bulk-targets?${params}`);
      setPreviewCustomers(response.data);
      
      // Update numbers textarea with customer phones
      const phoneNumbers = response.data.map(customer => customer.phone).join('\n');
      setFormData(prev => ({ ...prev, numbers: phoneNumbers }));
      
      // Update valid numbers count
      const validCount = response.data.filter(customer => 
        customer.phone && /^91\d{10}$/.test(customer.phone)
      ).length;
      setValidNumbersCount(validCount);
      
    } catch (error) {
      console.error("Error fetching customer preview:", error);
      setPreviewCustomers([]);
    } finally {
      setLoadingPreview(false);
    }
  }, [targetMode, selectedLabels, selectedGroups, selectedCustomers, cmsFilters]);

  useEffect(() => {
    fetchTemplates();
    fetchCMSData();
  }, []);

  useEffect(() => {
    if (targetMode !== 'manual') {
      updateCustomerPreview();
    }
  }, [targetMode, selectedLabels, selectedGroups, selectedCustomers, cmsFilters, updateCustomerPreview]);

  const fetchTemplates = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/templates`);
      setTemplates(response.data);
    } catch (error) {
      console.error("Error fetching templates:", error);
    }
  };

  const fetchCMSData = async () => {
    try {
      const [labelsRes, groupsRes, customersRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/labels`),
        axios.get(`${API_BASE_URL}/api/customer-groups`),
        axios.get(`${API_BASE_URL}/api/customers`)
      ]);
      
      setLabels(labelsRes.data);
      setCustomerGroups(groupsRes.data);
      setCustomers(customersRes.data.customers || []);
    } catch (error) {
      console.error("Error fetching CMS data:", error);
    }
  };

  const handleTemplateSelect = (templateId) => {
    if (!templateId) {
      setSelectedTemplate("");
      setShowVariables(false);
      setTemplateVariables({});
      return;
    }

    const template = templates.find(t => t.id === parseInt(templateId));
    if (template) {
      setSelectedTemplate(templateId);
      setFormData(prev => ({ ...prev, message: template.content }));

      const variables = template.content.match(/\{\{([^}]+)\}\}/g) || [];
      const uniqueVariables = [...new Set(variables.map(v => v.slice(2, -2)))];
      
      if (uniqueVariables.length > 0) {
        setShowVariables(true);
        const variableObj = {};
        uniqueVariables.forEach(variable => {
          variableObj[variable] = '';
        });
        setTemplateVariables(variableObj);
      } else {
        setShowVariables(false);
        setTemplateVariables({});
      }
    }
  };

  const processMessageWithVariables = (message, customer = null) => {
    let processedMessage = message;
    
    // Replace template variables
    Object.keys(templateVariables).forEach(variable => {
      const value = templateVariables[variable];
      processedMessage = processedMessage.replace(
        new RegExp(`\\{\\{${variable}\\}\\}`, 'g'),
        value
      );
    });

    // Replace customer-specific variables if customer data is available
    if (customer) {
      processedMessage = processedMessage
        .replace(/\{\{name\}\}/g, customer.name || '')
        .replace(/\{\{phone\}\}/g, customer.phone || '')
        .replace(/\{\{email\}\}/g, customer.email || '')
        .replace(/\{\{address\}\}/g, customer.address || '');
    }

    return processedMessage;
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;

    if (name === "file") {
      const file = files[0];
      setFormData(prev => ({ ...prev, file }));

      if (file) {
        const reader = new FileReader();
        reader.onload = (e) => setFilePreview(e.target.result);
        reader.readAsDataURL(file);
      } else {
        setFilePreview(null);
      }
      return;
    }

    if (name === "numbers") {
      const rawNumbers = value.split("\n").map((num) => num.trim()).filter((num) => num.length > 0);
      const validCount = rawNumbers.filter((num) => /^91\d{10}$/.test(num)).length;
      setValidNumbersCount(validCount);
    }

    if (name === "message") {
      setMessageLength(value.length);
    }

    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSendBulkMessage = async (e) => {
    e.preventDefault();

    const rawNumbers = formData.numbers
      .split("\n")
      .map((num) => num.trim())
      .filter((num) => num.length > 0);

    const validNumbers = rawNumbers.filter((num) =>
      /^91\d{10}$/.test(num)
    );

    if (validNumbers.length === 0 || (formData.message.trim() === "" && !formData.file)) {
      alert("Please enter valid numbers and either a message or attach a file.");
      return;
    }

    setSending(true);
    setProgress({ total: validNumbers.length, sent: 0, failed: 0, currentNumber: "" });
    setResults([]);

    try {
      const formPayload = new FormData();
      formPayload.append("numbers", JSON.stringify(validNumbers));
      
      // Process message with variables and customer data if available
      let messageToSend = formData.message;
      if (targetMode !== 'manual' && previewCustomers.length > 0) {
        // For CMS mode, we'll handle personalization on the server side
        formPayload.append("message", messageToSend);
        formPayload.append("template_variables", JSON.stringify(templateVariables));
        formPayload.append("customer_data", JSON.stringify(previewCustomers));
      } else {
        // For manual mode, process variables here
        messageToSend = processMessageWithVariables(messageToSend);
        formPayload.append("message", messageToSend);
      }

      if (formData.file) {
        formPayload.append("file", formData.file);
      }

      const response = await axios.post(`${API_BASE_URL}/api/bulk/send`, formPayload, {
        headers: {
          "Content-Type": "multipart/form-data"
        }
      });

      const { sentCount, failedCount, failedNumbers } = response.data;

      setProgress({
        total: validNumbers.length,
        sent: sentCount,
        failed: failedCount,
        currentNumber: ""
      });

      const resultData = validNumbers.map((number) => ({
        id: uuidv4(),
        number,
        success: !failedNumbers.includes(number),
        error: failedNumbers.includes(number) ? "Failed to send" : "",
        timestamp: new Date().toLocaleString()
      }));

      setResults(resultData);
      
      if (resultsRef.current) {
        resultsRef.current.scrollIntoView({ behavior: "smooth" });
      }

    } catch (error) {
      console.error("Error sending bulk message:", error);
      alert("Error sending messages: " + error.message);
    } finally {
      setSending(false);
    }
  };

  const clearForm = () => {
    setFormData({ numbers: "", message: "", file: null });
    setProgress({ total: 0, sent: 0, failed: 0, currentNumber: "" });
    setResults([]);
    setValidNumbersCount(0);
    setMessageLength(0);
    setSelectedTemplate("");
    setShowVariables(false);
    setTemplateVariables({});
    setFilePreview(null);
    setPreviewCustomers([]);
    setTargetMode('manual');
    setSelectedLabels([]);
    setSelectedGroups([]);
    setSelectedCustomers([]);
    setCmsFilters({ status: 'all', search: '', include_inactive: false });
    
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleLabelToggle = (labelId) => {
    setSelectedLabels(prev => 
      prev.includes(labelId) 
        ? prev.filter(id => id !== labelId)
        : [...prev, labelId]
    );
  };

  const handleGroupToggle = (groupId) => {
    setSelectedGroups(prev => 
      prev.includes(groupId) 
        ? prev.filter(id => id !== groupId)
        : [...prev, groupId]
    );
  };

  const handleCustomerToggle = (customerId) => {
    setSelectedCustomers(prev => 
      prev.includes(customerId) 
        ? prev.filter(id => id !== customerId)
        : [...prev, customerId]
    );
  };

  return (
    <>
      <style>{`
        .bulk-message-container {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          min-height: 100vh;
          padding: 2rem 1rem;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
        }

        .main-card {
          background: rgba(255, 255, 255, 0.95);
          border-radius: 20px;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
          overflow: hidden;
          max-width: 1400px;
          margin: 0 auto;
        }

        .header-section {
          background: linear-gradient(135deg, #16a34a, #15803d);
          color: white;
          padding: 2rem;
          text-align: center;
        }

        .header-title {
          font-size: 2.5rem;
          font-weight: 700;
          margin-bottom: 0.5rem;
        }

        .header-subtitle {
          opacity: 0.9;
          font-size: 1.1rem;
        }

        .content-section {
          padding: 2rem;
        }

        .targeting-section {
          background: #f8fafc;
          border-radius: 12px;
          padding: 1.5rem;
          margin-bottom: 2rem;
          border: 2px solid #e2e8f0;
        }

        .targeting-tabs {
          display: flex;
          gap: 0.5rem;
          margin-bottom: 1.5rem;
          flex-wrap: wrap;
        }

        .targeting-tab {
          padding: 0.75rem 1.5rem;
          border: none;
          border-radius: 25px;
          background: #e2e8f0;
          color: #64748b;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.3s ease;
        }

        .targeting-tab.active {
          background: #16a34a;
          color: white;
          box-shadow: 0 4px 12px rgba(22, 163, 74, 0.3);
        }

        .targeting-tab:hover:not(.active) {
          background: #cbd5e1;
        }

        .filter-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 1rem;
          margin-bottom: 1.5rem;
        }

        .filter-group {
          background: white;
          padding: 1rem;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
        }

        .filter-title {
          font-weight: 600;
          color: #1f2937;
          margin-bottom: 0.5rem;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .checkbox-list {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          max-height: 200px;
          overflow-y: auto;
        }

        .checkbox-item {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.25rem 0;
        }

        .checkbox-item input[type="checkbox"] {
          width: 16px;
          height: 16px;
          accent-color: #16a34a;
        }

        .preview-section {
          background: white;
          border: 2px solid #16a34a;
          border-radius: 8px;
          padding: 1rem;
          margin-top: 1rem;
        }

        .preview-header {
          display: flex;
          justify-content: between;
          align-items: center;
          margin-bottom: 1rem;
        }

        .customer-preview-list {
          max-height: 300px;
          overflow-y: auto;
          background: #f8fafc;
          border-radius: 6px;
          padding: 0.5rem;
        }

        .customer-preview-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 0.5rem;
          background: white;
          border-radius: 4px;
          margin-bottom: 0.25rem;
          border-left: 3px solid #16a34a;
        }

        .form-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 2rem;
          margin-top: 2rem;
        }

        .form-section {
          background: #f8fafc;
          padding: 1.5rem;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
        }

        .section-title {
          font-size: 1.25rem;
          font-weight: 600;
          color: #1f2937;
          margin-bottom: 1rem;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .form-group {
          margin-bottom: 1.5rem;
        }

        .form-label {
          display: block;
          margin-bottom: 0.5rem;
          font-weight: 500;
          color: #374151;
        }

        .form-control {
          width: 100%;
          padding: 0.75rem;
          border: 1px solid #d1d5db;
          border-radius: 8px;
          font-size: 0.875rem;
          transition: border-color 0.2s;
        }

        .form-control:focus {
          outline: none;
          border-color: #16a34a;
          box-shadow: 0 0 0 0.2rem rgba(22, 163, 74, 0.15);
        }

        .textarea-large {
          min-height: 120px;
          resize: vertical;
        }

        .file-upload-area {
          border: 2px dashed #d1d5db;
          border-radius: 8px;
          padding: 2rem;
          text-align: center;
          transition: border-color 0.2s;
          cursor: pointer;
        }

        .file-upload-area:hover {
          border-color: #16a34a;
        }

        .file-upload-area.has-file {
          border-color: #16a34a;
          background: #f0fdf4;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
          gap: 1rem;
          margin: 1rem 0;
        }

        .stat-card {
          background: white;
          padding: 1rem;
          border-radius: 8px;
          text-align: center;
          border: 1px solid #e2e8f0;
        }

        .stat-number {
          font-size: 1.5rem;
          font-weight: 700;
          color: #16a34a;
          display: block;
        }

        .stat-label {
          font-size: 0.75rem;
          color: #6b7280;
          margin-top: 0.25rem;
        }

        .action-buttons {
          display: flex;
          gap: 1rem;
          margin-top: 2rem;
          justify-content: center;
        }

        .btn {
          padding: 0.75rem 2rem;
          border: none;
          border-radius: 25px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
          font-size: 0.875rem;
        }

        .btn-primary {
          background: linear-gradient(135deg, #16a34a, #15803d);
          color: white;
          box-shadow: 0 4px 12px rgba(22, 163, 74, 0.3);
        }

        .btn-primary:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 6px 16px rgba(22, 163, 74, 0.4);
        }

        .btn-secondary {
          background: #6b7280;
          color: white;
        }

        .btn-secondary:hover:not(:disabled) {
          background: #4b5563;
          transform: translateY(-1px);
        }

        .btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
          transform: none;
        }

        .progress-section {
          background: #f0fdf4;
          border: 1px solid #16a34a;
          border-radius: 12px;
          padding: 1.5rem;
          margin-top: 2rem;
        }

        .progress-bar {
          background: #e5e7eb;
          border-radius: 10px;
          height: 20px;
          overflow: hidden;
          margin: 1rem 0;
        }

        .progress-fill {
          background: linear-gradient(90deg, #16a34a, #22c55e);
          height: 100%;
          transition: width 0.3s ease;
        }

        .results-section {
          margin-top: 2rem;
          background: #f8fafc;
          border-radius: 12px;
          padding: 1.5rem;
        }

        .results-table {
          width: 100%;
          border-collapse: collapse;
          background: white;
          border-radius: 8px;
          overflow: hidden;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        }

        .results-table th,
        .results-table td {
          padding: 0.75rem;
          text-align: left;
          border-bottom: 1px solid #e5e7eb;
        }

        .results-table th {
          background: #f3f4f6;
          font-weight: 600;
          color: #374151;
        }

        .status-success {
          color: #16a34a;
          font-weight: 600;
        }

        .status-failed {
          color: #dc2626;
          font-weight: 600;
        }

        .loading-spinner {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
        }

        .spinner {
          width: 16px;
          height: 16px;
          border: 2px solid #f3f4f6;
          border-top: 2px solid #16a34a;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        @media (max-width: 768px) {
          .form-grid {
            grid-template-columns: 1fr;
          }
          
          .filter-grid {
            grid-template-columns: 1fr;
          }
          
          .action-buttons {
            flex-direction: column;
          }
        }
      `}</style>

      <div className="bulk-message-container">
        <div className="main-card">
          <div className="header-section">
            <h1 className="header-title">📤 Enhanced Bulk Messaging</h1>
            <p className="header-subtitle">Send personalized messages to customers using CMS integration</p>
          </div>

          <div className="content-section">
            {/* Customer Targeting Section */}
            <div className="targeting-section">
              <h3 className="section-title">🎯 Target Customers</h3>
              
              <div className="targeting-tabs">
                <button
                  className={`targeting-tab ${targetMode === 'manual' ? 'active' : ''}`}
                  onClick={() => setTargetMode('manual')}
                >
                  ✍️ Manual Entry
                </button>
                <button
                  className={`targeting-tab ${targetMode === 'labels' ? 'active' : ''}`}
                  onClick={() => setTargetMode('labels')}
                >
                  🏷️ By Labels
                </button>
                <button
                  className={`targeting-tab ${targetMode === 'groups' ? 'active' : ''}`}
                  onClick={() => setTargetMode('groups')}
                >
                  👥 By Groups
                </button>
                <button
                  className={`targeting-tab ${targetMode === 'customers' ? 'active' : ''}`}
                  onClick={() => setTargetMode('customers')}
                >
                  👤 Select Customers
                </button>
              </div>

              {targetMode !== 'manual' && (
                <div className="filter-grid">
                  {targetMode === 'labels' && (
                    <div className="filter-group">
                      <div className="filter-title">🏷️ Select Labels</div>
                      <div className="checkbox-list">
                        {labels.map(label => (
                          <div key={label.id} className="checkbox-item">
                            <input
                              type="checkbox"
                              id={`label-${label.id}`}
                              checked={selectedLabels.includes(label.id)}
                              onChange={() => handleLabelToggle(label.id)}
                            />
                            <label htmlFor={`label-${label.id}`}>
                              <span style={{ color: label.color }}>{label.name}</span>
                              <small className="text-muted"> ({label.customer_count || 0} customers)</small>
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {targetMode === 'groups' && (
                    <div className="filter-group">
                      <div className="filter-title">👥 Select Groups</div>
                      <div className="checkbox-list">
                        {customerGroups.map(group => (
                          <div key={group.id} className="checkbox-item">
                            <input
                              type="checkbox"
                              id={`group-${group.id}`}
                              checked={selectedGroups.includes(group.id)}
                              onChange={() => handleGroupToggle(group.id)}
                            />
                            <label htmlFor={`group-${group.id}`}>
                              {group.name}
                              <small className="text-muted"> ({group.customer_count || 0} customers)</small>
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {targetMode === 'customers' && (
                    <div className="filter-group">
                      <div className="filter-title">👤 Select Customers</div>
                      <div className="form-group">
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Search customers..."
                          value={cmsFilters.search}
                          onChange={(e) => setCmsFilters(prev => ({ ...prev, search: e.target.value }))}
                        />
                      </div>
                      <div className="checkbox-list">
                        {customers
                          .filter(customer => 
                            !cmsFilters.search || 
                            customer.name.toLowerCase().includes(cmsFilters.search.toLowerCase()) ||
                            customer.phone.includes(cmsFilters.search)
                          )
                          .slice(0, 50)
                          .map(customer => (
                          <div key={customer.id} className="checkbox-item">
                            <input
                              type="checkbox"
                              id={`customer-${customer.id}`}
                              checked={selectedCustomers.includes(customer.id)}
                              onChange={() => handleCustomerToggle(customer.id)}
                            />
                            <label htmlFor={`customer-${customer.id}`}>
                              {customer.name} - {customer.phone}
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="filter-group">
                    <div className="filter-title">⚙️ Additional Filters</div>
                    <div className="form-group">
                      <label className="form-label">Customer Status</label>
                      <select
                        className="form-control"
                        value={cmsFilters.status}
                        onChange={(e) => setCmsFilters(prev => ({ ...prev, status: e.target.value }))}
                      >
                        <option value="all">All Customers</option>
                        <option value="active">Active Only</option>
                        <option value="inactive">Inactive Only</option>
                      </select>
                    </div>
                    
                    <div className="checkbox-item">
                      <input
                        type="checkbox"
                        id="include_inactive"
                        checked={cmsFilters.include_inactive}
                        onChange={(e) => setCmsFilters(prev => ({ 
                          ...prev, 
                          include_inactive: e.target.checked 
                        }))}
                      />
                      <label htmlFor="include_inactive">Include inactive customers</label>
                    </div>
                  </div>
                </div>
              )}

              {/* Customer Preview */}
              {targetMode !== 'manual' && (
                <div className="preview-section">
                  <div className="preview-header">
                    <h4>📋 Target Preview</h4>
                    {loadingPreview && (
                      <div className="loading-spinner">
                        <div className="spinner"></div>
                        Loading...
                      </div>
                    )}
                  </div>
                  
                  <div className="stats-grid">
                    <div className="stat-card">
                      <span className="stat-number">{previewCustomers.length}</span>
                      <div className="stat-label">Total Targets</div>
                    </div>
                    <div className="stat-card">
                      <span className="stat-number">{validNumbersCount}</span>
                      <div className="stat-label">Valid Numbers</div>
                    </div>
                  </div>

                  {previewCustomers.length > 0 && (
                    <div className="customer-preview-list">
                      {previewCustomers.slice(0, 10).map(customer => (
                        <div key={customer.id} className="customer-preview-item">
                          <span>{customer.name}</span>
                          <span>{customer.phone}</span>
                        </div>
                      ))}
                      {previewCustomers.length > 10 && (
                        <div className="customer-preview-item" style={{ fontStyle: 'italic', opacity: 0.7 }}>
                          ... and {previewCustomers.length - 10} more customers
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Message Composition */}
            <div className="form-grid">
              <div className="form-section">
                <h3 className="section-title">📞 Phone Numbers</h3>
                
                <div className="form-group">
                  <label className="form-label">
                    Phone Numbers (one per line, format: 91xxxxxxxxxx)
                  </label>
                  <textarea
                    name="numbers"
                    className="form-control textarea-large"
                    placeholder="919876543210&#10;919123456789"
                    value={formData.numbers}
                    onChange={handleChange}
                    disabled={targetMode !== 'manual'}
                  />
                </div>

                <div className="stats-grid">
                  <div className="stat-card">
                    <span className="stat-number">{validNumbersCount}</span>
                    <div className="stat-label">Valid Numbers</div>
                  </div>
                  <div className="stat-card">
                    <span className="stat-number">{Math.ceil(validNumbersCount * 6 / 60)}</span>
                    <div className="stat-label">Est. Minutes</div>
                  </div>
                </div>
              </div>

              <div className="form-section">
                <h3 className="section-title">💬 Message & Media</h3>
                
                <div className="form-group">
                  <label className="form-label">Template (Optional)</label>
                  <select
                    className="form-control"
                    value={selectedTemplate}
                    onChange={(e) => handleTemplateSelect(e.target.value)}
                  >
                    <option value="">Select a template...</option>
                    {templates.map(template => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </select>
                </div>

                {showVariables && Object.keys(templateVariables).length > 0 && (
                  <div className="form-group">
                    <label className="form-label">Template Variables</label>
                    {Object.keys(templateVariables).map(variable => (
                      <div key={variable} style={{ marginBottom: '0.5rem' }}>
                        <input
                          type="text"
                          className="form-control"
                          placeholder={`Enter value for {{${variable}}}`}
                          value={templateVariables[variable]}
                          onChange={(e) => setTemplateVariables(prev => ({
                            ...prev,
                            [variable]: e.target.value
                          }))}
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">
                    Message Text 
                    <small className="text-muted">({messageLength} characters)</small>
                  </label>
                  <textarea
                    name="message"
                    className="form-control textarea-large"
                    placeholder="Enter your message here... Use {{name}}, {{phone}}, {{email}}, {{address}} for customer personalization"
                    value={formData.message}
                    onChange={handleChange}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Attach Media (Optional)</label>
                  <div
                    className={`file-upload-area ${formData.file ? 'has-file' : ''}`}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      name="file"
                      accept="image/*"
                      onChange={handleChange}
                      style={{ display: 'none' }}
                    />
                    
                    {filePreview ? (
                      <div>
                        <img 
                          src={filePreview} 
                          alt="Preview" 
                          style={{ maxWidth: '200px', maxHeight: '200px', borderRadius: '8px' }}
                        />
                        <p>📁 {formData.file?.name}</p>
                      </div>
                    ) : (
                      <div>
                        <p>📁 Click to select image</p>
                        <p className="text-muted">Supports JPG, PNG, GIF, WebP (max 5MB)</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="action-buttons">
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSendBulkMessage}
                disabled={sending || validNumbersCount === 0 || (!formData.message.trim() && !formData.file)}
              >
                {sending ? (
                  <div className="loading-spinner">
                    <div className="spinner"></div>
                    Sending Messages...
                  </div>
                ) : (
                  `📤 Send to ${validNumbersCount} Numbers`
                )}
              </button>
              
              <button
                type="button"
                className="btn btn-secondary"
                onClick={clearForm}
                disabled={sending}
              >
                🗑️ Clear Form
              </button>
            </div>

            {/* Progress Section */}
            {sending && (
              <div className="progress-section">
                <h4>📊 Sending Progress</h4>
                <div className="progress-bar">
                  <div 
                    className="progress-fill" 
                    style={{ width: `${progress.total > 0 ? ((progress.sent + progress.failed) / progress.total) * 100 : 0}%` }}
                  />
                </div>
                <div className="stats-grid">
                  <div className="stat-card">
                    <span className="stat-number">{progress.total}</span>
                    <div className="stat-label">Total</div>
                  </div>
                  <div className="stat-card">
                    <span className="stat-number" style={{ color: '#16a34a' }}>{progress.sent}</span>
                    <div className="stat-label">Sent</div>
                  </div>
                  <div className="stat-card">
                    <span className="stat-number" style={{ color: '#dc2626' }}>{progress.failed}</span>
                    <div className="stat-label">Failed</div>
                  </div>
                </div>
                {progress.currentNumber && (
                  <p>📱 Currently sending to: {progress.currentNumber}</p>
                )}
              </div>
            )}

            {/* Results Section */}
            {results.length > 0 && (
              <div className="results-section" ref={resultsRef}>
                <h4>📋 Sending Results</h4>
                <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                  <table className="results-table">
                    <thead>
                      <tr>
                        <th>Phone Number</th>
                        <th>Status</th>
                        <th>Error</th>
                        <th>Timestamp</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.map(result => (
                        <tr key={result.id}>
                          <td>{result.number}</td>
                          <td className={result.success ? 'status-success' : 'status-failed'}>
                            {result.success ? '✅ Sent' : '❌ Failed'}
                          </td>
                          <td>{result.error || '-'}</td>
                          <td>{result.timestamp}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default EnhancedBulkMessage;