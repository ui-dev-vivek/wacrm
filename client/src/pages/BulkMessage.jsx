import axios from "axios";
import { useEffect, useRef, useState } from "react";
import { v4 as uuidv4 } from "uuid";

const BulkMessageSender = () => {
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
  const [estimatedTime, setEstimatedTime] = useState(0);
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [showVariables, setShowVariables] = useState(false);
  const [templateVariables, setTemplateVariables] = useState({});
  const [filePreview, setFilePreview] = useState(null);
  const resultsRef = useRef(null);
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
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type and size
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    const maxSize = 5 * 1024 * 1024; // 5MB

    if (!allowedTypes.includes(file.type)) {
      alert("Only images (JPEG, PNG, GIF, WEBP) are allowed for bulk messaging");
      return;
    }

    if (file.size > maxSize) {
      alert("File size exceeds 5MB limit");
      return;
    }

    setFormData(prev => ({ ...prev, file }));

    // Create preview for images
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        setFilePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeFile = () => {
    setFormData(prev => ({ ...prev, file: null }));
    setFilePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (name === "numbers") {
      const rawNumbers = value.split("\n").map((num) => num.trim()).filter((num) => num.length > 0);
      const validCount = rawNumbers.filter((num) => /^91\d{10}$/.test(num)).length;
      setValidNumbersCount(validCount);
      setEstimatedTime(validCount * 6); // 6 seconds average per message
    }

    if (name === "message") {
      setMessageLength(value.length);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  };

  const handleSubmit = async (e) => {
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
    setResults([]);
    setProgress({ total: validNumbers.length, sent: 0, failed: 0, currentNumber: "" });

    try {
      const formPayload = new FormData();
      formPayload.append("numbers", JSON.stringify(validNumbers));
      formPayload.append("message", formData.message.trim());

      if (formData.file) {
        formPayload.append("file", formData.file);
      }

      // Include template ID for usage tracking
      if (selectedTemplate) {
        formPayload.append("templateId", selectedTemplate);
      }

      const response = await axios.post("http://localhost:5000/api/message/send-bulk", formPayload, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });      // Track template usage if template was used and messages were sent successfully
      if (selectedTemplate && response.data.sentCount > 0) {
        try {
          // Track usage for bulk sends (increment by number of successful sends)
          await axios.post(`http://localhost:5000/api/templates/${selectedTemplate}/usage`, {
            count: response.data.sentCount
          });
        } catch (usageError) {
          console.error("Error tracking template usage:", usageError);
          // Don't fail the bulk send if usage tracking fails
        }
      }

      const { sentCount, failedCount, failedNumbers } = response.data;

      setProgress({
        total: validNumbers.length,
        sent: sentCount,
        failed: failedCount,
        currentNumber: "",
      });

      const resultData = validNumbers.map((number) => ({
        id: uuidv4(),
        number,
        success: !failedNumbers.includes(number),
        error: failedNumbers.includes(number) ? "Failed to send" : "",
      }));

      setResults(resultData);
    } catch (error) {
      console.error("Bulk send error:", error);
      alert("Bulk message sending failed.");
    } finally {
      setSending(false);
    }
  };

  const clearForm = () => {
    setFormData({ numbers: "", message: "", file: null });
    setValidNumbersCount(0);
    setMessageLength(0);
    setEstimatedTime(0);
    setResults([]);
    setProgress({ total: 0, sent: 0, failed: 0, currentNumber: "" });
    setSelectedTemplate("");
    setShowVariables(false);
    setTemplateVariables({});
    setFilePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const downloadResults = () => {
    const csvContent = "data:text/csv;charset=utf-8," +
      "Number,Status,Error\n" +
      results.map(r => `${r.number},${r.success ? 'Success' : 'Failed'},${r.error || ''}`).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `bulk_message_results_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <>
      <style jsx>{`
        .bulk-container {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);
          min-height: 100vh;
          padding: 2rem 0;
          position: relative;
          overflow: hidden;
        }

        .bulk-container::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><defs><radialGradient id="a" cx="50%" cy="50%"><stop offset="0%" stop-color="rgba(255,255,255,0.1)"/><stop offset="100%" stop-color="rgba(255,255,255,0)"/></radialGradient></defs><circle cx="200" cy="200" r="300" fill="url(%23a)"/><circle cx="800" cy="600" r="400" fill="url(%23a)"/><circle cx="400" cy="800" r="200" fill="url(%23a)"/></svg>');
          pointer-events: none;
          animation: float 20s ease-in-out infinite;
        }

        @keyframes float {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-20px) rotate(180deg); }
        }

        .main-card {
          background: rgba(255, 255, 255, 0.95);
          backdrop-filter: blur(20px);
          border-radius: 25px;
          box-shadow: 0 25px 50px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.1);
          border: none;
          overflow: hidden;
          position: relative;
          z-index: 1;
        }

        .card-header-custom {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);
          color: white;
          padding: 2.5rem;
          border: none;
          position: relative;
          overflow: hidden;
        }

        .card-header-custom::before {
          content: '';
          position: absolute;
          top: -50%;
          left: -50%;
          width: 200%;
          height: 200%;
          background: linear-gradient(45deg, transparent, rgba(255,255,255,0.1), transparent);
          animation: shine 3s ease-in-out infinite;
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
          background: rgba(255, 255, 255, 0.8);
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

        .info-card {
          background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
          border-radius: 20px;
          color: white;
          padding: 1.5rem;
          margin-bottom: 1rem;
          position: relative;
          overflow: hidden;
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
          cursor: pointer;
          border: 1px solid rgba(255, 255, 255, 0.2);
        }

        .info-card:hover {
          transform: translateY(-5px) scale(1.02);
          box-shadow: 0 20px 40px rgba(79, 172, 254, 0.3);
        }

        .info-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent);
          transition: left 0.6s;
        }

        .info-card:hover::before {
          left: 100%;
        }

        .info-card .card-number {
          font-size: 2.5rem;
          font-weight: 800;
          text-shadow: 0 2px 10px rgba(0,0,0,0.2);
          margin-bottom: 0.5rem;
          display: block;
        }

        .info-card .card-label {
          font-size: 0.9rem;
          opacity: 0.9;
          font-weight: 500;
          text-transform: uppercase;
          letter-spacing: 1px;
        }

        .progress-section {
          background: rgba(255, 255, 255, 0.9);
          backdrop-filter: blur(20px);
          border-radius: 20px;
          padding: 2rem;
          margin: 2rem 0;
          border: 1px solid rgba(102, 126, 234, 0.1);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.05);
        }

        .progress-bar-custom {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);
          border-radius: 10px;
          position: relative;
          overflow: hidden;
        }

        .progress-bar-custom::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: linear-gradient(45deg, transparent 30%, rgba(255,255,255,0.3) 50%, transparent 70%);
          animation: progressShine 2s linear infinite;
        }

        @keyframes progressShine {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }

        .btn-primary-custom {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);
          border: none;
          border-radius: 50px;
          padding: 15px 2.5rem;
          font-weight: 700;
          font-size: 1.1rem;
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
          box-shadow: 0 8px 25px rgba(102, 126, 234, 0.4);
          position: relative;
          overflow: hidden;
          text-transform: uppercase;
          letter-spacing: 1px;
        }

        .btn-primary-custom:hover {
          transform: translateY(-3px) scale(1.05);
          box-shadow: 0 15px 35px rgba(102, 126, 234, 0.6);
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

        .btn-primary-custom:active {
          transform: translateY(-1px) scale(1.02);
        }

        .results-container {
          background: rgba(255, 255, 255, 0.95);
          backdrop-filter: blur(20px);
          border-radius: 20px;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
          max-height: 500px;
          overflow-y: auto;
          border: 1px solid rgba(102, 126, 234, 0.1);
        }

        .results-container::-webkit-scrollbar {
          width: 8px;
        }

        .results-container::-webkit-scrollbar-track {
          background: rgba(102, 126, 234, 0.1);
          border-radius: 10px;
        }

        .results-container::-webkit-scrollbar-thumb {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border-radius: 10px;
        }

        .result-item {
          padding: 1.5rem;
          border-bottom: 1px solid rgba(102, 126, 234, 0.1);
          display: flex;
          justify-content: space-between;
          align-items: center;
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          overflow: hidden;
        }

        .result-item:hover {
          background: rgba(102, 126, 234, 0.05);
          transform: translateX(5px);
          box-shadow: 0 5px 15px rgba(102, 126, 234, 0.1);
        }

        .result-item::before {
          content: '';
          position: absolute;
          left: 0;
          top: 0;
          bottom: 0;
          width: 4px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          transform: scaleY(0);
          transition: transform 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .result-item:hover::before {
          transform: scaleY(1);
        }

        .form-section {
          background: rgba(255, 255, 255, 0.8);
          backdrop-filter: blur(20px);
          border-radius: 20px;
          padding: 2rem;
          margin-bottom: 2rem;
          border: 1px solid rgba(102, 126, 234, 0.1);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.05);
        }

        .file-upload-area {
          border: 2px dashed rgba(102, 126, 234, 0.3);
          border-radius: 15px;
          padding: 2rem;
          text-align: center;
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
          background: rgba(102, 126, 234, 0.02);
          position: relative;
          overflow: hidden;
        }

        .file-upload-area:hover {
          border-color: #667eea;
          background: rgba(102, 126, 234, 0.05);
          transform: translateY(-2px);
        }

        .file-upload-area.dragover {
          border-color: #667eea;
          background: rgba(102, 126, 234, 0.1);
          transform: scale(1.02);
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

        .fade-in {
          animation: fadeIn 0.8s cubic-bezier(0.4, 0, 0.2, 1);
        }

        @keyframes fadeIn {
          from { 
            opacity: 0; 
            transform: translateY(30px) scale(0.95); 
          }
          to { 
            opacity: 1; 
            transform: translateY(0) scale(1); 
          }
        }

        .pulse {
          animation: pulse 2s ease-in-out infinite;
        }

        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }

        .bounce-in {
          animation: bounceIn 0.6s cubic-bezier(0.68, -0.55, 0.265, 1.55);
        }

        @keyframes bounceIn {
          0% { transform: scale(0.3) translateY(-50px); opacity: 0; }
          50% { transform: scale(1.05) translateY(-10px); }
          70% { transform: scale(0.9) translateY(0); }
          100% { transform: scale(1) translateY(0); opacity: 1; }
        }

        .slide-in-left {
          animation: slideInLeft 0.6s cubic-bezier(0.4, 0, 0.2, 1);
        }

        @keyframes slideInLeft {
          from { transform: translateX(-100px); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }

        .slide-in-right {
          animation: slideInRight 0.6s cubic-bezier(0.4, 0, 0.2, 1);
        }

        @keyframes slideInRight {
          from { transform: translateX(100px); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }

        @keyframes slide {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }

        .cursor-pointer {
          cursor: pointer;
        }

        .form-label {
          font-weight: 600 !important;
          color: #495057;
          margin-bottom: 0.75rem;
        }

        .card {
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .btn {
          font-weight: 600;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .btn:hover {
          transform: translateY(-1px);
        }

        .alert {
          border: none !important;
        }

        /* Mobile Responsiveness */
        @media (max-width: 768px) {
          .bulk-container {
            padding: 1rem 0;
          }
          
          .main-card {
            margin: 0 0.5rem;
            border-radius: 20px;
          }
          
          .card-header-custom {
            padding: 1.5rem;
          }
          
          .form-section {
            padding: 1.5rem;
          }
          
          .info-card .card-number {
            font-size: 2rem;
          }
          
          .btn-primary-custom {
            padding: 12px 1.5rem;
            font-size: 1rem;
          }
        }

        /* Smooth scrolling */
        * {
          scroll-behavior: smooth;
        }

        /* Custom scrollbar for webkit browsers */
        ::-webkit-scrollbar {
          width: 8px;
        }

        ::-webkit-scrollbar-track {
          background: rgba(0, 0, 0, 0.05);
          border-radius: 10px;
        }

        ::-webkit-scrollbar-thumb {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border-radius: 10px;
        }

        ::-webkit-scrollbar-thumb:hover {
          background: linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%);
        }
      `}</style>

      <div className="bulk-container">
        <div className="container">
          <div className="main-card fade-in">
            <div className="card-header-custom text-center">
              <h1 className="h3 mb-2">📤 Bulk Message Sender</h1>
              <p className="mb-0 opacity-75">Send WhatsApp messages to multiple contacts efficiently</p>
            </div>

            <div className="card-body p-4">
              {/* Enhanced Statistics Cards */}
              <div className="row mb-5">
                <div className="col-md-3 col-sm-6 mb-3">
                  <div className="info-card text-center bounce-in" style={{ animationDelay: '0.1s' }}>
                    <span className="card-number">{validNumbersCount}</span>
                    <span className="card-label">📱 Valid Numbers</span>
                  </div>
                </div>
                <div className="col-md-3 col-sm-6 mb-3">
                  <div className="info-card text-center bounce-in" style={{
                    background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
                    animationDelay: '0.2s'
                  }}>
                    <span className="card-number">{messageLength}</span>
                    <span className="card-label">✏️ Characters</span>
                  </div>
                </div>
                <div className="col-md-3 col-sm-6 mb-3">
                  <div className="info-card text-center bounce-in" style={{
                    background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
                    animationDelay: '0.3s'
                  }}>
                    <span className="card-number">{formatTime(estimatedTime)}</span>
                    <span className="card-label">⏱️ Est. Time</span>
                  </div>
                </div>
                <div className="col-md-3 col-sm-6 mb-3">
                  <div className="info-card text-center bounce-in" style={{
                    background: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
                    animationDelay: '0.4s'
                  }}>
                    <span className="card-number">
                      {validNumbersCount > 0 && (messageLength > 0 || formData.file) ? '🚀' : '⏳'}
                    </span>
                    <span className="card-label">📊 Status</span>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="row">
                  {/* Phone Numbers Section */}
                  <div className="col-lg-6 mb-4">
                    <div className="form-section slide-in-left">
                      <div className="d-flex align-items-center mb-3">
                        <div className="me-3 p-2 rounded-circle" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                          <span className="text-white fs-5">📱</span>
                        </div>
                        <div>
                          <label className="form-label fw-bold mb-0">Phone Numbers</label>
                          <small className="text-muted d-block">Add recipients for your campaign</small>
                        </div>
                      </div>
                      <textarea
                        name="numbers"
                        rows="10"
                        value={formData.numbers}
                        onChange={handleChange}
                        className="form-control form-control-custom"
                        placeholder="Enter phone numbers (one per line)&#10;Format: 919876543210&#10;&#10;Example:&#10;919876543210&#10;919123456789&#10;919000000000"
                      />
                      <div className="mt-3 p-3 rounded-3" style={{ background: 'rgba(102, 126, 234, 0.05)' }}>
                        <small className="text-muted">
                          💡 <strong>Pro Tips:</strong><br />
                          • Use Indian format: 91XXXXXXXXXX (91 + 10 digits)<br />
                          • One number per line for better organization<br />
                          • Paste from Excel/CSV for bulk import
                        </small>
                      </div>
                    </div>
                  </div>

                  {/* Message Content Section */}
                  <div className="col-lg-6 mb-4">
                    <div className="form-section slide-in-right">
                      <div className="d-flex align-items-center mb-3">
                        <div className="me-3 p-2 rounded-circle" style={{ background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' }}>
                          <span className="text-white fs-5">📝</span>
                        </div>
                        <div>
                          <label className="form-label fw-bold mb-0">Message Content</label>
                          <small className="text-muted d-block">Choose template or write custom message</small>
                        </div>
                      </div>

                      {/* Enhanced Template Selection */}
                      <div className="mb-4">
                        <label className="form-label">🎯 Message Template</label>
                        <select
                          value={selectedTemplate}
                          onChange={(e) => handleTemplateSelect(e.target.value)}
                          className="form-select template-select mb-3"
                        >
                          <option value="">🆕 Create new message or select template...</option>
                          {templates.map((template) => (
                            <option key={template.id} value={template.id}>
                              📋 {template.name} - {template.category}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Enhanced Template Variables */}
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
                            💡 <strong>Personalize:</strong> Fill in these variables to customize your message for each recipient
                          </small>
                        </div>
                      )}

                      {/* Enhanced Message Textarea */}
                      <div className="mb-4">
                        <label className="form-label fw-semibold">💬 Message Content</label>
                        <textarea
                          name="message"
                          rows="8"
                          value={formData.message}
                          onChange={handleChange}
                          className="form-control form-control-custom"
                          placeholder="✍️ Type your message here or select a template above...&#10;&#10;💡 Tips:&#10;• Keep it personal and engaging&#10;• Use emojis to grab attention&#10;• Include a clear call-to-action"
                          maxLength="1000"
                        />
                        <div className="d-flex justify-content-between align-items-center mt-3">
                          <div className="d-flex align-items-center">
                            <span className="me-2">💡</span>
                            <small className="text-muted">
                              <strong>Pro tip:</strong> Keep under 800 characters for optimal delivery
                            </small>
                          </div>
                          <div className="d-flex align-items-center">
                            <span className={`badge ${messageLength > 800 ? 'bg-warning' : messageLength > 950 ? 'bg-danger' : 'bg-success'} me-2`}>
                              {messageLength}/1000
                            </span>
                            <div className="progress" style={{ width: '60px', height: '8px' }}>
                              <div
                                className="progress-bar"
                                style={{
                                  width: `${(messageLength / 1000) * 100}%`,
                                  background: messageLength > 800 ? '#ffc107' : messageLength > 950 ? '#dc3545' : '#28a745'
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Enhanced File Upload Section */}
                      <div className="mb-4">
                        <div className="d-flex align-items-center mb-3">
                          <span className="me-2 fs-4">📎</span>
                          <div>
                            <label className="form-label fw-semibold mb-0">Attach Image</label>
                            <small className="text-muted d-block">Optional - Add visual impact to your message</small>
                          </div>
                        </div>

                        <div className="file-upload-area">
                          <input
                            type="file"
                            ref={fileInputRef}
                            className="d-none"
                            accept="image/*"
                            onChange={handleFileChange}
                            id="fileInput"
                          />
                          <label htmlFor="fileInput" className="cursor-pointer">
                            {!filePreview ? (
                              <div>
                                <div className="mb-3">
                                  <span className="display-4">📷</span>
                                </div>
                                <h6 className="fw-bold text-primary">Click to upload or drag & drop</h6>
                                <small className="text-muted">
                                  Images only (JPEG, PNG, GIF, WEBP) • Max 5MB
                                </small>
                              </div>
                            ) : (
                              <div className="text-center">
                                <span className="text-success fs-4">✅</span>
                                <p className="mb-0 fw-semibold text-success">Image uploaded successfully!</p>
                                <small className="text-muted">Click to change image</small>
                              </div>
                            )}
                          </label>
                        </div>

                        {filePreview && (
                          <div className="mt-4 fade-in">
                            <div className="card border-0" style={{
                              background: 'rgba(255, 255, 255, 0.9)',
                              backdropFilter: 'blur(20px)',
                              borderRadius: '20px',
                              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.1)'
                            }}>
                              <div className="card-header border-0 d-flex justify-content-between align-items-center" style={{
                                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                                borderRadius: '20px 20px 0 0',
                                color: 'white'
                              }}>
                                <div className="d-flex align-items-center">
                                  <span className="me-2">📷</span>
                                  <span className="fw-semibold">Image Preview</span>
                                </div>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={removeFile}
                                  style={{
                                    background: 'rgba(255, 255, 255, 0.2)',
                                    border: 'none',
                                    color: 'white',
                                    borderRadius: '10px'
                                  }}
                                >
                                  🗑️ Remove
                                </button>
                              </div>
                              <div className="card-body text-center p-4">
                                <img
                                  src={filePreview}
                                  alt="Preview"
                                  className="img-fluid rounded-3 shadow"
                                  style={{ maxHeight: "250px", maxWidth: "100%" }}
                                />
                                <div className="mt-3 p-3 rounded-3" style={{ background: 'rgba(102, 126, 234, 0.05)' }}>
                                  <small className="text-muted">
                                    📤 <strong>Bulk Send:</strong> This image will be sent with your message to all recipients
                                  </small>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="d-flex gap-3 justify-content-end">
                        <button
                          type="button"
                          onClick={clearForm}
                          className="btn btn-outline-secondary rounded-pill px-4"
                          style={{ borderWidth: '2px' }}
                        >
                          🗑️ Clear All
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Enhanced Submit Section */}
                <div className="text-center my-5">
                  <div className="d-inline-block position-relative">
                    <button
                      type="submit"
                      className={`btn btn-primary-custom ${sending ? 'pulse' : ''}`}
                      disabled={sending || validNumbersCount === 0 || (messageLength === 0 && !formData.file)}
                      style={{
                        minWidth: '250px',
                        position: 'relative',
                        overflow: 'hidden'
                      }}
                    >
                      {sending ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-3" />
                          <span>Sending Messages...</span>
                          <div className="position-absolute top-0 start-0 w-100 h-100" style={{
                            background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent)',
                            animation: 'slide 2s linear infinite'
                          }} />
                        </>
                      ) : (
                        <>
                          <span className="me-2">🚀</span>
                          <span>Send to {validNumbersCount} Numbers</span>
                        </>
                      )}
                    </button>

                    {!sending && validNumbersCount > 0 && (messageLength > 0 || formData.file) && (
                      <div className="mt-3">
                        <small className="text-muted">
                          ⚡ Ready to send • Est. time: {formatTime(estimatedTime)}
                        </small>
                      </div>
                    )}
                  </div>
                </div>
              </form>

              {/* Enhanced Progress Section */}
              {(sending || results.length > 0) && (
                <div className="progress-section fade-in">
                  <div className="d-flex align-items-center mb-4">
                    <div className="me-3 p-3 rounded-circle" style={{
                      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                      boxShadow: '0 10px 20px rgba(102, 126, 234, 0.3)'
                    }}>
                      <span className="text-white fs-4">📊</span>
                    </div>
                    <div>
                      <h5 className="mb-0 fw-bold">Campaign Progress</h5>
                      <small className="text-muted">Real-time delivery tracking</small>
                    </div>
                  </div>

                  {sending && (
                    <div className="mb-4">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className="fw-semibold">Sending Progress</span>
                        <span className="badge bg-primary">{progress.total > 0 ? Math.round(((progress.sent + progress.failed) / progress.total) * 100) : 0}%</span>
                      </div>
                      <div className="progress mb-3" style={{ height: '15px', borderRadius: '10px' }}>
                        <div
                          className="progress-bar progress-bar-custom"
                          style={{ width: `${progress.total > 0 ? ((progress.sent + progress.failed) / progress.total) * 100 : 0}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="row g-4">
                    <div className="col-md-3 col-sm-6">
                      <div className="text-center p-3 rounded-3" style={{ background: 'rgba(13, 110, 253, 0.1)' }}>
                        <div className="display-6 fw-bold text-primary mb-2">{progress.total}</div>
                        <div className="d-flex align-items-center justify-content-center">
                          <span className="me-2">📱</span>
                          <small className="text-muted fw-semibold">Total Recipients</small>
                        </div>
                      </div>
                    </div>
                    <div className="col-md-3 col-sm-6">
                      <div className="text-center p-3 rounded-3" style={{ background: 'rgba(25, 135, 84, 0.1)' }}>
                        <div className="display-6 fw-bold text-success mb-2">{progress.sent}</div>
                        <div className="d-flex align-items-center justify-content-center">
                          <span className="me-2">✅</span>
                          <small className="text-muted fw-semibold">Successfully Sent</small>
                        </div>
                      </div>
                    </div>
                    <div className="col-md-3 col-sm-6">
                      <div className="text-center p-3 rounded-3" style={{ background: 'rgba(220, 53, 69, 0.1)' }}>
                        <div className="display-6 fw-bold text-danger mb-2">{progress.failed}</div>
                        <div className="d-flex align-items-center justify-content-center">
                          <span className="me-2">❌</span>
                          <small className="text-muted fw-semibold">Failed</small>
                        </div>
                      </div>
                    </div>
                    <div className="col-md-3 col-sm-6">
                      <div className="text-center p-3 rounded-3" style={{ background: 'rgba(13, 202, 240, 0.1)' }}>
                        <div className="display-6 fw-bold text-info mb-2">
                          {progress.total > 0 ? Math.round(((progress.sent + progress.failed) / progress.total) * 100) : 0}%
                        </div>
                        <div className="d-flex align-items-center justify-content-center">
                          <span className="me-2">⚡</span>
                          <small className="text-muted fw-semibold">Complete</small>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Enhanced Results Section */}
              {results.length > 0 && (
                <div className="fade-in">
                  <div className="d-flex justify-content-between align-items-center mb-4">
                    <div className="d-flex align-items-center">
                      <div className="me-3 p-2 rounded-circle" style={{
                        background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
                        boxShadow: '0 5px 15px rgba(67, 233, 123, 0.3)'
                      }}>
                        <span className="text-white fs-5">📊</span>
                      </div>
                      <div>
                        <h5 className="mb-0 fw-bold">Campaign Results</h5>
                        <small className="text-muted">Detailed delivery report for all recipients</small>
                      </div>
                    </div>
                    <button
                      onClick={downloadResults}
                      className="btn rounded-pill px-4 py-2"
                      style={{
                        background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
                        border: 'none',
                        color: 'white',
                        fontWeight: '600',
                        boxShadow: '0 5px 15px rgba(67, 233, 123, 0.3)',
                        transition: 'all 0.3s ease'
                      }}
                      onMouseOver={(e) => {
                        e.target.style.transform = 'translateY(-2px)';
                        e.target.style.boxShadow = '0 10px 25px rgba(67, 233, 123, 0.4)';
                      }}
                      onMouseOut={(e) => {
                        e.target.style.transform = 'translateY(0)';
                        e.target.style.boxShadow = '0 5px 15px rgba(67, 233, 123, 0.3)';
                      }}
                    >
                      <span className="me-2">📥</span>
                      Download Report
                    </button>
                  </div>

                  <div className="results-container" ref={resultsRef}>
                    {results.map((result, index) => (
                      <div key={result.id} className={`result-item ${result.success ? 'border-success' : 'border-danger'}`}>
                        <div className="d-flex align-items-center">
                          <div className="me-3 p-2 rounded-circle" style={{
                            background: result.success ? 'rgba(25, 135, 84, 0.1)' : 'rgba(220, 53, 69, 0.1)',
                            color: result.success ? '#198754' : '#dc3545',
                            minWidth: '40px',
                            height: '40px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 'bold',
                            fontSize: '0.9rem'
                          }}>
                            #{index + 1}
                          </div>
                          <div className="flex-grow-1">
                            <div className="fw-semibold mb-1">{result.number}</div>
                            <small className="text-muted">
                              {result.success ? 'Message delivered successfully' : `Failed: ${result.error}`}
                            </small>
                          </div>
                        </div>
                        <div className="d-flex align-items-center">
                          <span className={`badge rounded-pill px-3 py-2 ${result.success ? 'bg-success' : 'bg-danger'}`} style={{
                            fontSize: '0.85rem',
                            fontWeight: '600'
                          }}>
                            {result.success ? (
                              <>
                                <span className="me-1">✅</span>
                                Delivered
                              </>
                            ) : (
                              <>
                                <span className="me-1">❌</span>
                                Failed
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Results Summary */}
                  <div className="mt-4 p-4 rounded-3" style={{
                    background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.05) 0%, rgba(240, 147, 251, 0.05) 100%)',
                    border: '1px solid rgba(102, 126, 234, 0.1)'
                  }}>
                    <div className="row text-center">
                      <div className="col-md-4">
                        <div className="h4 text-success">{results.filter(r => r.success).length}</div>
                        <small className="text-muted">✅ Successfully Delivered</small>
                      </div>
                      <div className="col-md-4">
                        <div className="h4 text-danger">{results.filter(r => !r.success).length}</div>
                        <small className="text-muted">❌ Failed Deliveries</small>
                      </div>
                      <div className="col-md-4">
                        <div className="h4 text-primary">
                          {Math.round((results.filter(r => r.success).length / results.length) * 100)}%
                        </div>
                        <small className="text-muted">📈 Success Rate</small>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default BulkMessageSender;
