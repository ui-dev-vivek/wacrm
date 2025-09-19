import axios from "axios";
import { useEffect, useRef, useState } from "react";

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
      const response = await axios.get("http://localhost:5000/api/templates");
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
        "http://localhost:5000/api/message/send",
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
          await axios.post(`http://localhost:5000/api/templates/${selectedTemplate}/usage`);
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
    <>
      <style jsx>{`
        .send-message-container {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);
          min-height: 100vh;
          padding: 2rem 0;
          position: relative;
          overflow: hidden;
        }

        .send-message-container::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 1000'%3E%3Cdefs%3E%3CradialGradient id='a' cx='50%25' cy='50%25'%3E%3Cstop offset='0%25' stop-color='rgba(255,255,255,0.1)'/%3E%3Cstop offset='100%25' stop-color='rgba(255,255,255,0)'/%3E%3C/radialGradient%3E%3C/defs%3E%3Ccircle cx='300' cy='300' r='200' fill='url(%23a)'/%3E%3Ccircle cx='700' cy='700' r='300' fill='url(%23a)'/%3E%3Ccircle cx='500' cy='150' r='150' fill='url(%23a)'/%3E%3C/svg%3E");
          pointer-events: none;
          animation: float 25s ease-in-out infinite;
        }

        @keyframes float {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-30px) rotate(180deg); }
        }

        .main-card {
          background: rgba(255, 255, 255, 0.95);
          backdrop-filter: blur(20px);
          border-radius: 30px;
          box-shadow: 0 30px 60px rgba(0, 0, 0, 0.2), 0 0 0 1px rgba(255, 255, 255, 0.1);
          border: none;
          overflow: hidden;
          position: relative;
          z-index: 1;
          max-width: 800px;
          margin: 0 auto;
        }

        .card-header-custom {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);
          color: white;
          padding: 3rem 2rem;
          border: none;
          position: relative;
          overflow: hidden;
          text-align: center;
        }

        .card-header-custom::before {
          content: '';
          position: absolute;
          top: -50%;
          left: -50%;
          width: 200%;
          height: 200%;
          background: linear-gradient(45deg, transparent, rgba(255,255,255,0.1), transparent);
          animation: shine 4s ease-in-out infinite;
        }

        @keyframes shine {
          0% { transform: translateX(-100%) translateY(-100%) rotate(45deg); }
          50% { transform: translateX(100%) translateY(100%) rotate(45deg); }
          100% { transform: translateX(-100%) translateY(-100%) rotate(45deg); }
        }

        .form-control-custom {
          border-radius: 15px;
          border: 2px solid rgba(102, 126, 234, 0.1);
          padding: 15px 20px;
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
          background: rgba(255, 255, 255, 0.9);
          backdrop-filter: blur(10px);
          font-size: 16px;
          line-height: 1.5;
        }

        .form-control-custom:focus {
          border-color: #667eea;
          box-shadow: 0 0 0 0.3rem rgba(102, 126, 234, 0.15), 0 10px 30px rgba(102, 126, 234, 0.2);
          transform: translateY(-2px);
          background: rgba(255, 255, 255, 0.95);
        }

        .form-control-custom:hover:not(:focus) {
          border-color: rgba(102, 126, 234, 0.3);
          transform: translateY(-1px);
        }

        .form-section {
          background: rgba(255, 255, 255, 0.8);
          backdrop-filter: blur(20px);
          border-radius: 20px;
          padding: 2rem;
          margin-bottom: 2rem;
          border: 1px solid rgba(102, 126, 234, 0.1);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.05);
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .form-section:hover {
          transform: translateY(-2px);
          box-shadow: 0 15px 40px rgba(0, 0, 0, 0.1);
        }

        .template-select {
          background: rgba(255, 255, 255, 0.9);
          backdrop-filter: blur(10px);
          border-radius: 15px;
          border: 2px solid rgba(102, 126, 234, 0.1);
          padding: 1rem 1.5rem;
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .template-select:focus {
          border-color: #667eea;
          box-shadow: 0 0 0 0.3rem rgba(102, 126, 234, 0.15);
          transform: translateY(-2px);
        }

        .file-upload-area {
          border: 2px dashed rgba(102, 126, 234, 0.3);
          border-radius: 20px;
          padding: 2.5rem;
          text-align: center;
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
          background: rgba(102, 126, 234, 0.02);
          position: relative;
          overflow: hidden;
          cursor: pointer;
        }

        .file-upload-area:hover {
          border-color: #667eea;
          background: rgba(102, 126, 234, 0.05);
          transform: translateY(-3px);
          box-shadow: 0 10px 30px rgba(102, 126, 234, 0.1);
        }

        .file-upload-area.dragover {
          border-color: #667eea;
          background: rgba(102, 126, 234, 0.1);
          transform: scale(1.02);
        }

        .btn-primary-custom {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);
          border: none;
          border-radius: 50px;
          padding: 18px 3rem;
          font-weight: 700;
          font-size: 1.2rem;
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
          box-shadow: 0 10px 30px rgba(102, 126, 234, 0.4);
          position: relative;
          overflow: hidden;
          text-transform: uppercase;
          letter-spacing: 1px;
          width: 100%;
        }

        .btn-primary-custom:hover {
          transform: translateY(-3px) scale(1.02);
          box-shadow: 0 20px 40px rgba(102, 126, 234, 0.6);
        }

        .btn-primary-custom::before {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent);
          transition: left 0.6s;
        }

        .btn-primary-custom:hover::before {
          left: 100%;
        }

        .preview-card {
          background: rgba(255, 255, 255, 0.95);
          backdrop-filter: blur(20px);
          border-radius: 20px;
          border: 1px solid rgba(102, 126, 234, 0.1);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
          overflow: hidden;
          transition: all 0.3s ease;
        }

        .preview-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 15px 40px rgba(0, 0, 0, 0.15);
        }

        .alert-custom {
          border: none;
          border-radius: 15px;
          padding: 1.5rem;
          margin-top: 1.5rem;
          backdrop-filter: blur(10px);
          animation: slideInUp 0.5s ease;
        }

        .alert-success-custom {
          background: linear-gradient(135deg, rgba(25, 135, 84, 0.9) 0%, rgba(67, 233, 123, 0.9) 100%);
          color: white;
        }

        .alert-danger-custom {
          background: linear-gradient(135deg, rgba(220, 53, 69, 0.9) 0%, rgba(255, 107, 107, 0.9) 100%);
          color: white;
        }

        .fade-in {
          animation: fadeIn 0.8s cubic-bezier(0.4, 0, 0.2, 1);
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(30px) scale(0.95); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @keyframes slideInUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .pulse {
          animation: pulse 2s ease-in-out infinite;
        }

        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }

        .section-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 50px;
          height: 50px;
          border-radius: 15px;
          font-size: 1.5rem;
          margin-right: 1rem;
          box-shadow: 0 5px 15px rgba(0, 0, 0, 0.1);
        }

        /* Mobile Responsiveness */
        @media (max-width: 768px) {
          .send-message-container {
            padding: 1rem;
          }
          
          .main-card {
            margin: 0 0.5rem;
            border-radius: 25px;
          }
          
          .card-header-custom {
            padding: 2rem 1.5rem;
          }
          
          .form-section {
            padding: 1.5rem;
          }
          
          .btn-primary-custom {
            padding: 15px 2rem;
            font-size: 1rem;
          }
        }
      `}</style>

      <div className="send-message-container">
        <div className="container">
          <div className="main-card fade-in">
            <div className="card-header-custom">
              <div className="d-flex align-items-center justify-content-center mb-3">
                <div className="section-icon" style={{ background: 'rgba(255, 255, 255, 0.2)' }}>
                  📨
                </div>
                <div>
                  <h1 className="h2 mb-0 fw-bold">Send WhatsApp Message</h1>
                  <p className="mb-0 opacity-90">Send personalized messages with attachments</p>
                </div>
              </div>
            </div>

            <div className="card-body p-4">

              <form onSubmit={handleSubmit}>
                {/* Phone Number Section */}
                <div className="form-section">
                  <div className="d-flex align-items-center mb-4">
                    <div className="section-icon" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                      <span className="text-white">📱</span>
                    </div>
                    <div>
                      <label className="form-label fw-bold mb-0">WhatsApp Number</label>
                      <small className="text-muted d-block">Enter recipient's WhatsApp number</small>
                    </div>
                  </div>
                  <input
                    type="tel"
                    name="number"
                    className={`form-control form-control-custom ${formData.number && !isValidNumber(formData.number) ? "is-invalid" : ""}`}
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
                  <div className="mt-3 p-3 rounded-3" style={{ background: 'rgba(102, 126, 234, 0.05)' }}>
                    <small className="text-muted">
                      💡 <strong>Formats accepted:</strong> 919876543210, +919876543210, or just the 10-digit number
                    </small>
                  </div>
                </div>

                {/* Template Selection Section */}
                <div className="form-section">
                  <div className="d-flex align-items-center mb-4">
                    <div className="section-icon" style={{ background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' }}>
                      <span className="text-white">📝</span>
                    </div>
                    <div>
                      <label className="form-label fw-bold mb-0">Message Template</label>
                      <small className="text-muted d-block">Choose from saved templates or create new</small>
                    </div>
                  </div>

                  <select
                    value={selectedTemplate}
                    onChange={(e) => handleTemplateSelect(e.target.value)}
                    className="form-select template-select mb-4"
                  >
                    <option value="">🆕 Create new message or select template...</option>
                    {templates.map((template) => (
                      <option key={template.id} value={template.id}>
                        📋 {template.name} - {template.category}
                      </option>
                    ))}
                  </select>

                  {showVariables && Object.keys(templateVariables).length > 0 && (
                    <div className="alert border-0 mb-4 fade-in" style={{
                      background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(240, 147, 251, 0.1) 100%)',
                      borderRadius: '15px'
                    }}>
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
                            className="form-control form-control-custom"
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
                  <div className="d-flex align-items-center mb-4">
                    <div className="section-icon" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                      <span className="text-white">💬</span>
                    </div>
                    <div>
                      <label className="form-label fw-bold mb-0">Message Content</label>
                      <small className="text-muted d-block">Compose your personalized message</small>
                    </div>
                  </div>

                  <div className="textarea-wrapper">
                    <textarea
                      name="message"
                      value={formData.message}
                      onChange={handleInputChange}
                      className="form-control form-control-custom message-textarea"
                      rows={8}
                      placeholder="✍️ Type your message here... You can use emojis, line breaks, and special characters!"
                      required
                    />
                    <div className="textarea-counter">
                      <small className="text-muted">
                        📊 {formData.message.length} characters
                      </small>
                    </div>
                  </div>
                </div>

                <div className="mb-4">
                  <label className="form-label fw-semibold">
                    Attach File <span className="text-muted">(optional, max 5MB)</span>
                  </label>
                  <input
                    type="file"
                    ref={fileInputRef}
                    className="form-control"
                    accept="image/*,.pdf"
                    onChange={handleFileChange}
                  />
                  {formData.file && (
                    <div className="mt-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={handleRemoveFile}
                      >
                        Remove File
                      </button>
                    </div>
                  )}
                  {preview.image && (
                    <div className="mt-3">
                      <label className="form-label">Preview:</label>
                      <div className="border rounded p-2 bg-light text-center">
                        <img
                          src={preview.image}
                          alt="Preview"
                          className="img-fluid rounded"
                          style={{ maxHeight: "300px" }}
                        />
                      </div>
                    </div>
                  )}
                  {formData.file && !preview.image && (
                    <div className="mt-2">
                      <span className="badge bg-info">File attached: {formData.file.name}</span>
                    </div>
                  )}
                </div>

                {preview.message && (
                  <div className="form-section">
                    <div className="d-flex align-items-center mb-4">
                      <div className="section-icon" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                        <span className="text-white">👁️</span>
                      </div>
                      <div>
                        <label className="form-label fw-bold mb-0">Message Preview</label>
                        <small className="text-muted d-block">How your message will appear</small>
                      </div>
                    </div>
                    <div className="preview-card">
                      <div className="whatsapp-message-preview">
                        <p className="mb-0" style={{ whiteSpace: "pre-line" }}>
                          {preview.message}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Send Button */}
                <div className="form-section text-center">
                  <button
                    type="submit"
                    className="btn btn-send-message"
                    disabled={status.loading}
                  >
                    {status.loading ? (
                      <>
                        <div className="spinner-border spinner-border-sm me-2"></div>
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

                {status.error && (
                  <div className="alert alert-danger mt-3">
                    <i className="bi bi-exclamation-triangle-fill me-2" />
                    {status.error}
                  </div>
                )}

                {status.success && (
                  <div className="alert alert-success-custom mt-4 fade-in">
                    <div className="d-flex align-items-center">
                      <span className="me-2 fs-4">✅</span>
                      <strong>{status.success}</strong>
                    </div>
                  </div>
                )}

                {status.error && (
                  <div className="alert alert-danger-custom mt-4 fade-in">
                    <div className="d-flex align-items-center">
                      <span className="me-2 fs-4">❌</span>
                      <strong>{status.error}</strong>
                    </div>
                  </div>
                )}
              </form>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default SendMessage;