import axios from "axios";
import { useEffect, useRef, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const SendMessage = () => {
  const [formData, setFormData] = useState({
    number: "",
    message: "",
    file: null
  });
  const [preview, setPreview] = useState({
    image: null,
    message: ""
  });
  const [status, setStatus] = useState({
    loading: false,
    error: null,
    success: null
  });
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [showVariables, setShowVariables] = useState(false);
  const [templateVariables, setTemplateVariables] = useState({});
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/templates`);
      setTemplates(response.data);
    } catch (error) {
      console.error("Error fetching templates:", error);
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
      setPreview(prev => ({ ...prev, message: template.content }));

      // Extract variables from template
      const variableMatches = template.content.match(/{([^}]+)}/g);
      if (variableMatches) {
        const variables = {};
        variableMatches.forEach(match => {
          const varName = match.slice(1, -1);
          variables[varName] = "";
        });
        setTemplateVariables(variables);
        setShowVariables(true);
      } else {
        setTemplateVariables({});
        setShowVariables(false);
      }
    }
  };

  const handleVariableChange = (varName, value) => {
    setTemplateVariables(prev => ({
      ...prev,
      [varName]: value
    }));

    // Update message with variables
    const template = templates.find(t => t.id === parseInt(selectedTemplate));
    if (template) {
      let updatedMessage = template.content;
      Object.keys({ ...templateVariables, [varName]: value }).forEach(key => {
        updatedMessage = updatedMessage.replace(
          new RegExp(`{${key}}`, 'g'),
          templateVariables[key] || value || `{${key}}`
        );
      });
      setFormData(prev => ({ ...prev, message: updatedMessage }));
      setPreview(prev => ({ ...prev, message: updatedMessage }));
    }
  };

  const isValidNumber = (num) => /^(\+91|91)?\d{10}$/.test(num);
  const normalizeNumber = (num) => num.replace(/^\+?91?/, '91');

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    if (name === "message") {
      setPreview(prev => ({ ...prev, message: value }));
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type and size
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'];
    const maxSize = 5 * 1024 * 1024; // 5MB

    if (!allowedTypes.includes(file.type)) {
      setStatus({
        loading: false,
        error: "Only images (JPEG, PNG, GIF) and PDFs are allowed",
        success: null
      });
      return;
    }

    if (file.size > maxSize) {
      setStatus({
        loading: false,
        error: "File size exceeds 5MB limit",
        success: null
      });
      return;
    }

    setFormData(prev => ({ ...prev, file }));

    // Create preview for images
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(prev => ({ ...prev, image: reader.result }));
      };
      reader.readAsDataURL(file);
    } else {
      setPreview(prev => ({ ...prev, image: null }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!isValidNumber(formData.number)) {
      setStatus({
        loading: false,
        error: "Enter valid Indian number (10 digits with optional 91 or +91 prefix)",
        success: null
      });
      return;
    }

    if (!formData.message.trim() && !formData.file) {
      setStatus({
        loading: false,
        error: "Either message or file is required",
        success: null
      });
      return;
    }

    const formPayload = new FormData();
    formPayload.append("number", normalizeNumber(formData.number));
    formPayload.append("message", formData.message.trim());
    if (formData.file) formPayload.append("file", formData.file);
    // Include template ID for usage tracking
    if (selectedTemplate) {
      formPayload.append("templateId", selectedTemplate);
    }

    setStatus({ loading: true, error: null, success: null });

    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/message/send`,
        formPayload,
        {
          headers: {
            "Content-Type": "multipart/form-data"
          }
        }
      );

      // Track template usage if template was used
      if (selectedTemplate) {
        try {
          await axios.post(`${API_BASE_URL}/api/templates/${selectedTemplate}/usage`);
        } catch (usageError) {
          console.error("Error tracking template usage:", usageError);
          // Don't fail the message send if usage tracking fails
        }
      }

      setStatus({
        loading: false,
        error: null,
        success: response.data.message || "Message sent successfully!"
      });

      // Reset form
      setFormData({ number: "", message: "", file: null });
      setPreview({ image: null, message: "" });
      setSelectedTemplate("");
      setShowVariables(false);
      setTemplateVariables({});
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error) {
      console.error("Error sending message:", error);
      const errorMsg = error.response?.data?.message ||
        error.message ||
        "Failed to send message";
      setStatus({
        loading: false,
        error: errorMsg,
        success: null
      });
    }
  };

  const handleRemoveFile = () => {
    setFormData(prev => ({ ...prev, file: null }));
    setPreview(prev => ({ ...prev, image: null }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="page-container">
      {/* Page Header */}
      <div className="page-header fade-in">
        <h1 className="page-title">Send WhatsApp Message</h1>
        <p className="page-subtitle">Send personalized messages with attachments to any WhatsApp number</p>
      </div>

      <form onSubmit={handleSubmit} className="fade-in">
        <div className="dashboard-grid-2">
          {/* Form Section */}
          <div className="space-y-4">
            {/* Phone Number Section */}
            <div className="form-section">
              <div className="form-section-header">
                <div className="form-section-icon" style={{ background: 'var(--primary-gradient)' }}>
                  <span className="text-white">📱</span>
                </div>
                <div>
                  <h3 className="form-section-title">WhatsApp Number</h3>
                  <p className="form-section-subtitle">Enter recipient's WhatsApp number</p>
                </div>
              </div>

              <div className="mb-3">
                <input
                  type="tel"
                  name="number"
                  className={`form-control form-control-modern ${formData.number && !isValidNumber(formData.number) ? "is-invalid" : ""}`}
                  value={formData.number}
                  placeholder="🇮🇳 919876543210 or +919876543210"
                  onChange={handleInputChange}
                  maxLength="12"
                />
                {formData.number && !isValidNumber(formData.number) && (
                  <div className="invalid-feedback mt-2">
                    ⚠️ Please enter a valid 10-digit Indian number with 91 or +91 prefix
                  </div>
                )}
              </div>

              <div className="p-3 rounded-3" style={{ background: 'rgba(102, 126, 234, 0.05)' }}>
                <small className="text-muted">
                  💡 <strong>Formats accepted:</strong> 919876543210, +919876543210, or just the 10-digit number
                </small>
              </div>
            </div>

            {/* Template Selection Section */}
            <div className="form-section">
              <div className="form-section-header">
                <div className="form-section-icon" style={{ background: 'var(--secondary-gradient)' }}>
                  <span className="text-white">📝</span>
                </div>
                <div>
                  <h3 className="form-section-title">Message Template</h3>
                  <p className="form-section-subtitle">Choose from saved templates or create new</p>
                </div>
              </div>

              <select
                value={selectedTemplate}
                onChange={(e) => handleTemplateSelect(e.target.value)}
                className="form-select form-control-modern mb-4"
              >
                <option value="">🆕 Create new message or select template...</option>
                {templates.map((template) => (
                  <option key={template.id} value={template.id}>
                    📋 {template.name} - {template.category}
                  </option>
                ))}
              </select>

              {showVariables && Object.keys(templateVariables).length > 0 && (
                <div className="alert-modern alert-info-modern fade-in">
                  <div className="d-flex align-items-center mb-3">
                    <span className="me-2 fs-4">🎯</span>
                    <h6 className="mb-0 fw-bold">Template Variables</h6>
                  </div>
                  {Object.keys(templateVariables).map((varName) => (
                    <div key={varName} className="mb-3">
                      <label className="form-label small fw-semibold text-muted">
                        🏷️ {varName.toUpperCase()}:
                      </label>
                      <input
                        type="text"
                        className="form-control form-control-modern"
                        value={templateVariables[varName]}
                        onChange={(e) => handleVariableChange(varName, e.target.value)}
                        placeholder={`Enter value for {${varName}}`}
                      />
                    </div>
                  ))}
                  <small className="text-muted">
                    💡 <strong>Personalize:</strong> Fill in these variables to customize your message
                  </small>
                </div>
              )}
            </div>

            {/* Message Composition Section */}
            <div className="form-section">
              <div className="form-section-header">
                <div className="form-section-icon" style={{ background: 'var(--success-gradient)' }}>
                  <span className="text-white">💬</span>
                </div>
                <div>
                  <h3 className="form-section-title">Message Content</h3>
                  <p className="form-section-subtitle">Compose your personalized message</p>
                </div>
              </div>

              <div className="mb-3">
                <textarea
                  name="message"
                  value={formData.message}
                  onChange={handleInputChange}
                  className="form-control form-control-modern"
                  rows={8}
                  placeholder="✍️ Type your message here... You can use emojis, line breaks, and special characters!"
                  required
                />
                <div className="mt-2">
                  <small className="text-muted">
                    📊 {formData.message.length} characters
                  </small>
                </div>
              </div>
            </div>

            {/* File Upload Section */}
            <div className="form-section">
              <div className="form-section-header">
                <div className="form-section-icon" style={{ background: 'var(--warning-gradient)' }}>
                  <span className="text-white">📎</span>
                </div>
                <div>
                  <h3 className="form-section-title">File Attachment</h3>
                  <p className="form-section-subtitle">Optional: Attach image or PDF (max 5MB)</p>
                </div>
              </div>

              <div className="file-upload-zone" onClick={() => fileInputRef.current?.click()}>
                <input
                  type="file"
                  ref={fileInputRef}
                  className="d-none"
                  accept="image/*,.pdf"
                  onChange={handleFileChange}
                />

                {!formData.file ? (
                  <div className="text-center">
                    <div className="mb-3" style={{ fontSize: '3rem' }}>📎</div>
                    <h5 className="mb-2">Click or Drop Files Here</h5>
                    <p className="text-muted mb-0">
                      Supports: JPEG, PNG, GIF, PDF • Max 5MB
                    </p>
                  </div>
                ) : (
                  <div className="text-center">
                    <div className="mb-3" style={{ fontSize: '3rem' }}>✅</div>
                    <h6 className="mb-2">{formData.file.name}</h6>
                    <p className="text-muted mb-3">{(formData.file.size / 1024 / 1024).toFixed(2)} MB</p>
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm"
                      onClick={handleRemoveFile}
                    >
                      🗑️ Remove File
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Send Button */}
            <div className="form-section text-center">
              <button
                type="submit"
                className="btn-modern btn-primary-modern w-100"
                disabled={status.loading}
                style={{ padding: 'var(--space-md) var(--space-xl)', fontSize: '1.1rem' }}
              >
                {status.loading ? (
                  <>
                    <div className="loading-spinner me-2"></div>
                    <span>📤 Sending Message...</span>
                  </>
                ) : (
                  <>
                    <span className="me-2">🚀</span>
                    Send Message
                  </>
                )}
              </button>
            </div>

            {/* Status Messages */}
            {status.success && (
              <div className="alert-modern alert-success-modern fade-in">
                <span>✅</span>
                <strong>{status.success}</strong>
              </div>
            )}

            {status.error && (
              <div className="alert-modern alert-danger-modern fade-in">
                <span>❌</span>
                <strong>{status.error}</strong>
              </div>
            )}
          </div>

          {/* Preview Section */}
          <div className="space-y-4">
            {preview.image && (
              <div className="card-modern fade-in">
                <div className="card-body p-4">
                  <div className="section-header">
                    <div className="section-icon" style={{ background: 'var(--info-gradient)' }}>
                      <span className="text-white">🖼️</span>
                    </div>
                    <div>
                      <h5 className="section-title">Image Preview</h5>
                      <p className="section-subtitle">How your image will appear</p>
                    </div>
                  </div>
                  <div className="text-center">
                    <img
                      src={preview.image}
                      alt="Preview"
                      className="img-fluid rounded shadow-hover"
                      style={{ maxHeight: "300px", maxWidth: "100%" }}
                    />
                  </div>
                </div>
              </div>
            )}

            {preview.message && (
              <div className="card-modern fade-in">
                <div className="card-body p-4">
                  <div className="section-header">
                    <div className="section-icon" style={{ background: 'var(--primary-gradient)' }}>
                      <span className="text-white">👁️</span>
                    </div>
                    <div>
                      <h5 className="section-title">Message Preview</h5>
                      <p className="section-subtitle">How your message will appear</p>
                    </div>
                  </div>
                  <div className="message-preview">
                    <p className="mb-0" style={{ whiteSpace: "pre-line" }}>
                      {preview.message}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Quick Tips */}
            <div className="card-modern fade-in">
              <div className="card-body p-4">
                <div className="section-header">
                  <div className="section-icon" style={{ background: 'var(--warning-gradient)' }}>
                    <span className="text-white">💡</span>
                  </div>
                  <div>
                    <h5 className="section-title">Quick Tips</h5>
                    <p className="section-subtitle">Best practices for messaging</p>
                  </div>
                </div>

                <ul className="list-unstyled">
                  <li className="mb-2">
                    <span className="me-2">✅</span>
                    <small>Use proper Indian mobile format with country code</small>
                  </li>
                  <li className="mb-2">
                    <span className="me-2">✅</span>
                    <small>Keep messages personal and relevant</small>
                  </li>
                  <li className="mb-2">
                    <span className="me-2">✅</span>
                    <small>Test with your own number first</small>
                  </li>
                  <li className="mb-2">
                    <span className="me-2">✅</span>
                    <small>Avoid spam-like content to prevent blocks</small>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};

export default SendMessage;