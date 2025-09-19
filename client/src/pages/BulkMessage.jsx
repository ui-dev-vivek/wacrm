import axios from "axios";
import { useEffect, useRef, useState } from "react";
import { v4 as uuidv4 } from "uuid";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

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

  // CMS Integration state
  const [targetMode, setTargetMode] = useState('manual'); // 'manual', 'labels', 'groups', 'customers'
  const [labels, setLabels] = useState([]);
  const [customerGroups, setCustomerGroups] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [selectedLabels, setSelectedLabels] = useState([]);
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [selectedCustomers, setSelectedCustomers] = useState([]);
  const [cmsFilters, setCmsFilters] = useState({
    status: 'all',
    search: ''
  });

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

      const response = await axios.post(`${API_BASE_URL}/api/message/send-bulk`, formPayload, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });      // Track template usage if template was used and messages were sent successfully
      if (selectedTemplate && response.data.sentCount > 0) {
        try {
          // Track usage for bulk sends (increment by number of successful sends)
          await axios.post(`${API_BASE_URL}/api/templates/${selectedTemplate}/usage`, {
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
      <style>{`
        .bulk-dashboard {
          background: var(--green-50);
          min-height: 100%;
          padding: 0;
        }

        .dashboard-header {
          background: white;
          padding: 1.5rem;
          margin-bottom: 1.5rem;
          border-radius: var(--radius-lg);
          box-shadow: var(--shadow-sm);
          border: 1px solid var(--green-100);
        }

        .header-content {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 1rem;
        }

        .header-title {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .header-icon {
          width: 48px;
          height: 48px;
          background: linear-gradient(135deg, var(--green-600) 0%, var(--green-700) 100%);
          border-radius: var(--radius-lg);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.5rem;
          color: white;
          box-shadow: var(--shadow-sm);
        }

        .header-text h1 {
          font-size: 1.75rem;
          font-weight: 700;
          color: var(--green-800);
          margin: 0 0 0.25rem 0;
        }

        .header-text p {
          color: var(--green-600);
          margin: 0;
          font-size: 0.9rem;
        }

        .quick-stats {
          display: flex;
          gap: 1rem;
          align-items: center;
        }

        .stat-item {
          text-align: center;
          padding: 0.5rem 1rem;
          background: var(--green-100);
          border-radius: var(--radius-md);
          min-width: 80px;
        }

        .stat-number {
          font-size: 1.25rem;
          font-weight: 700;
          color: var(--green-700);
          display: block;
        }

        .stat-label {
          font-size: 0.75rem;
          color: var(--green-600);
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .dashboard-grid {
          display: grid;
          grid-template-columns: 1fr 400px;
          gap: 1.5rem;
          margin-bottom: 1.5rem;
        }

        .main-panel {
          background: white;
          border-radius: var(--radius-lg);
          box-shadow: var(--shadow-sm);
          border: 1px solid var(--green-100);
          overflow: hidden;
        }

        .side-panel {
          background: white;
          border-radius: var(--radius-lg);
          box-shadow: var(--shadow-sm);
          border: 1px solid var(--green-100);
          overflow: hidden;
        }

        .panel-header {
          background: linear-gradient(135deg, var(--green-600) 0%, var(--green-700) 100%);
          color: white;
          padding: 1rem 1.5rem;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .panel-content {
          padding: 1.5rem;
        }

        .step-indicator {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 1rem;
          margin-bottom: 2rem;
          padding: 1rem;
          background: var(--green-50);
          border-radius: var(--radius-lg);
          border: 1px solid var(--green-100);
        }

        .step {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.5rem 1rem;
          border-radius: var(--radius-md);
          font-size: 0.85rem;
          font-weight: 500;
          transition: all 0.2s ease;
        }

        .step.active {
          background: var(--green-600);
          color: white;
        }

        .step.completed {
          background: var(--green-100);
          color: var(--green-700);
        }

        .step-number {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.2);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.75rem;
          font-weight: 600;
        }

        .step.active .step-number {
          background: rgba(255, 255, 255, 0.9);
          color: var(--green-600);
        }

        .step.completed .step-number {
          background: var(--green-600);
          color: white;
        }

        .form-group {
          margin-bottom: 1.5rem;
        }

        .form-label {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-weight: 600;
          color: var(--green-800);
          margin-bottom: 0.5rem;
          font-size: 0.9rem;
        }

        .form-control-modern {
          width: 100%;
          border: 1px solid var(--green-200);
          border-radius: var(--radius-md);
          padding: 0.75rem;
          font-size: 0.9rem;
          transition: all 0.2s ease;
          background: white;
          resize: vertical;
        }

        .form-control-modern:focus {
          outline: none;
          border-color: var(--green-500);
          box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.1);
        }

        .form-control-modern:hover:not(:focus) {
          border-color: var(--green-300);
        }

        .textarea-large {
          min-height: 120px;
          font-family: inherit;
        }

        .file-upload-zone {
          border: 2px dashed var(--green-300);
          border-radius: var(--radius-lg);
          padding: 2rem;
          text-align: center;
          transition: all 0.2s ease;
          cursor: pointer;
          background: var(--green-50);
        }

        .file-upload-zone:hover {
          border-color: var(--green-500);
          background: var(--green-100);
        }

        .file-upload-zone.drag-over {
          border-color: var(--green-500);
          background: var(--green-100);
          transform: scale(1.02);
        }

        .upload-icon {
          font-size: 2rem;
          margin-bottom: 0.5rem;
          color: var(--green-600);
        }

        .upload-text {
          color: var(--green-700);
          font-weight: 500;
          margin-bottom: 0.25rem;
        }

        .upload-hint {
          color: var(--green-600);
          font-size: 0.8rem;
        }

        .template-selector {
          background: var(--green-50);
          border: 1px solid var(--green-200);
          border-radius: var(--radius-lg);
          padding: 1rem;
          margin-bottom: 1rem;
        }

        .template-select {
          width: 100%;
          padding: 0.75rem;
          border: 1px solid var(--green-200);
          border-radius: var(--radius-md);
          background: white;
          font-size: 0.9rem;
          transition: all 0.2s ease;
        }

        .template-select:focus {
          outline: none;
          border-color: var(--green-500);
          box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.1);
        }

        .template-variables {
          background: var(--yellow-50);
          border: 1px solid var(--yellow-200);
          border-radius: var(--radius-lg);
          padding: 1rem;
          margin-top: 1rem;
        }

        .variable-input {
          margin-bottom: 0.75rem;
        }

        .variable-label {
          font-size: 0.8rem;
          font-weight: 500;
          color: var(--yellow-800);
          margin-bottom: 0.25rem;
          display: block;
        }

        .progress-panel {
          background: white;
          border-radius: var(--radius-lg);
          box-shadow: var(--shadow-sm);
          border: 1px solid var(--green-100);
          margin-bottom: 1.5rem;
          overflow: hidden;
        }

        .progress-header {
          background: linear-gradient(135deg, var(--blue-600) 0%, var(--blue-700) 100%);
          color: white;
          padding: 1rem 1.5rem;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .progress-content {
          padding: 1.5rem;
        }

        .progress-stats {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 1rem;
          margin-bottom: 1.5rem;
        }

        .progress-stat {
          text-align: center;
          padding: 1rem;
          background: var(--gray-50);
          border-radius: var(--radius-md);
          border: 1px solid var(--gray-200);
        }

        .progress-stat.success {
          background: var(--green-50);
          border-color: var(--green-200);
        }

        .progress-stat.danger {
          background: var(--red-50);
          border-color: var(--red-200);
        }

        .progress-stat.info {
          background: var(--blue-50);
          border-color: var(--blue-200);
        }

        .stat-value {
          font-size: 1.5rem;
          font-weight: 700;
          color: var(--gray-800);
          display: block;
          margin-bottom: 0.25rem;
        }

        .progress-stat.success .stat-value {
          color: var(--green-700);
        }

        .progress-stat.danger .stat-value {
          color: var(--red-700);
        }

        .progress-stat.info .stat-value {
          color: var(--blue-700);
        }

        .stat-text {
          font-size: 0.75rem;
          color: var(--gray-600);
          text-transform: uppercase;
          letter-spacing: 0.5px;
          font-weight: 500;
        }

        .progress-bar-container {
          background: var(--gray-200);
          border-radius: var(--radius-lg);
          height: 8px;
          overflow: hidden;
          margin-bottom: 1rem;
        }

        .progress-bar-fill {
          background: linear-gradient(135deg, var(--green-600) 0%, var(--green-700) 100%);
          height: 100%;
          border-radius: var(--radius-lg);
          transition: width 0.3s ease;
          position: relative;
        }

        .progress-bar-fill::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent);
          animation: progressShine 2s linear infinite;
        }

        @keyframes progressShine {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }

        .action-buttons {
          display: flex;
          gap: 1rem;
          justify-content: flex-end;
          padding: 1.5rem;
          background: var(--gray-50);
          border-top: 1px solid var(--gray-200);
          margin: -1.5rem -1.5rem 0 -1.5rem;
          margin-top: 1.5rem;
        }

        .btn-modern {
          padding: 0.75rem 1.5rem;
          border-radius: var(--radius-md);
          font-weight: 600;
          font-size: 0.9rem;
          border: none;
          cursor: pointer;
          transition: all 0.2s ease;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          text-decoration: none;
        }

        .btn-primary {
          background: linear-gradient(135deg, var(--green-600) 0%, var(--green-700) 100%);
          color: white;
          box-shadow: var(--shadow-sm);
        }

        .btn-primary:hover:not(:disabled) {
          background: linear-gradient(135deg, var(--green-700) 0%, var(--green-800) 100%);
          box-shadow: var(--shadow-md);
          transform: translateY(-1px);
        }

        .btn-primary:disabled {
          opacity: 0.6;
          cursor: not-allowed;
          transform: none;
        }

        .btn-secondary {
          background: white;
          color: var(--gray-700);
          border: 1px solid var(--gray-300);
        }

        .btn-secondary:hover {
          background: var(--gray-50);
          border-color: var(--gray-400);
          transform: translateY(-1px);
        }

        .btn-large {
          padding: 1rem 2rem;
          font-size: 1rem;
          min-width: 200px;
          justify-content: center;
        }

        .results-panel {
          background: white;
          border-radius: var(--radius-lg);
          box-shadow: var(--shadow-sm);
          border: 1px solid var(--green-100);
          overflow: hidden;
        }

        .results-list {
          max-height: 400px;
          overflow-y: auto;
        }

        .result-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 1rem 1.5rem;
          border-bottom: 1px solid var(--gray-100);
          transition: all 0.2s ease;
        }

        .result-item:hover {
          background: var(--gray-50);
        }

        .result-item:last-child {
          border-bottom: none;
        }

        .result-number {
          font-weight: 500;
          color: var(--gray-800);
        }

        .result-status {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .status-badge {
          padding: 0.25rem 0.75rem;
          border-radius: var(--radius-full);
          font-size: 0.75rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .status-success {
          background: var(--green-100);
          color: var(--green-800);
        }

        .status-error {
          background: var(--red-100);
          color: var(--red-800);
        }

        .file-preview {
          background: white;
          border: 1px solid var(--green-200);
          border-radius: var(--radius-lg);
          padding: 1rem;
          margin-top: 1rem;
          text-align: center;
        }

        .file-preview img {
          max-width: 100%;
          max-height: 200px;
          border-radius: var(--radius-md);
        }

        .file-info {
          margin-top: 0.5rem;
          font-size: 0.8rem;
          color: var(--gray-600);
        }

        .remove-file {
          background: var(--red-100);
          color: var(--red-700);
          border: none;
          border-radius: var(--radius-md);
          padding: 0.5rem 1rem;
          font-size: 0.8rem;
          font-weight: 500;
          cursor: pointer;
          margin-top: 0.5rem;
          transition: all 0.2s ease;
        }

        .remove-file:hover {
          background: var(--red-200);
        }

        .spinner {
          width: 16px;
          height: 16px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          border-top: 2px solid white;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .fade-in {
          animation: fadeIn 0.3s ease-in;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        /* Mobile Responsiveness */
        @media (max-width: 1200px) {
          .dashboard-grid {
            grid-template-columns: 1fr;
          }
          
          .side-panel {
            order: -1;
          }
        }

        @media (max-width: 768px) {
          .header-content {
            flex-direction: column;
            text-align: center;
          }
          
          .quick-stats {
            flex-wrap: wrap;
            justify-content: center;
          }
          
          .dashboard-grid {
            gap: 1rem;
          }
          
          .panel-content {
            padding: 1rem;
          }
          
          .progress-stats {
            grid-template-columns: repeat(2, 1fr);
          }
          
          .action-buttons {
            flex-direction: column;
          }
          
          .step-indicator {
            overflow-x: auto;
            justify-content: flex-start;
          }
        }

        /* Smooth scrolling */
        * {
          scroll-behavior: smooth;
        }

        /* Custom scrollbar */
        ::-webkit-scrollbar {
          width: 6px;
        }

        ::-webkit-scrollbar-track {
          background: var(--gray-100);
          border-radius: 3px;
        }

        ::-webkit-scrollbar-thumb {
          background: linear-gradient(135deg, var(--green-600) 0%, var(--green-700) 100%);
          border-radius: 3px;
        }

        ::-webkit-scrollbar-thumb:hover {
          background: linear-gradient(135deg, var(--green-700) 0%, var(--green-800) 100%);
        }
      `}</style>

      <div className="bulk-dashboard">
        {/* Dashboard Header */}
        <div className="dashboard-header fade-in">
          <div className="header-content">
            <div className="header-title">
              <div className="header-icon">📤</div>
              <div className="header-text">
                <h1>Bulk Message Campaign</h1>
                <p>Send WhatsApp messages to multiple contacts efficiently</p>
              </div>
            </div>
            <div className="quick-stats">
              <div className="stat-item">
                <span className="stat-number">{validNumbersCount}</span>
                <span className="stat-label">Recipients</span>
              </div>
              <div className="stat-item">
                <span className="stat-number">{messageLength}</span>
                <span className="stat-label">Characters</span>
              </div>
              <div className="stat-item">
                <span className="stat-number">{formatTime(estimatedTime)}</span>
                <span className="stat-label">Est. Time</span>
              </div>
            </div>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="step-indicator fade-in">
          <div className={`step ${(validNumbersCount > 0) ? 'completed' : 'active'}`}>
            <div className="step-number">1</div>
            <span>Add Recipients</span>
          </div>
          <div className={`step ${(messageLength > 0 || formData.file) ? (validNumbersCount > 0 ? 'completed' : 'active') : ''}`}>
            <div className="step-number">2</div>
            <span>Create Message</span>
          </div>
          <div className={`step ${sending ? 'active' : results.length > 0 ? 'completed' : ''}`}>
            <div className="step-number">3</div>
            <span>Send Campaign</span>
          </div>
        </div>

        {/* Main Dashboard Grid */}
        <div className="dashboard-grid">
          {/* Main Panel - Form */}
          <div className="main-panel fade-in">
            <div className="panel-header">
              <span>📝</span>
              Campaign Setup
            </div>
            <div className="panel-content">
              <form onSubmit={handleSubmit}>
                {/* Phone Numbers Section */}
                <div className="form-group">
                  <label className="form-label">
                    <span>📱</span>
                    Phone Numbers
                  </label>
                  <textarea
                    name="numbers"
                    rows="8"
                    value={formData.numbers}
                    onChange={handleChange}
                    className="form-control-modern textarea-large"
                    placeholder="Enter phone numbers (one per line)
Format: 919876543210

Example:
919876543210
919123456789
919000000000"
                  />
                  <div style={{
                    background: 'var(--green-50)',
                    border: '1px solid var(--green-200)',
                    borderRadius: 'var(--radius-md)',
                    padding: '0.75rem',
                    marginTop: '0.5rem'
                  }}>
                    <small style={{ color: 'var(--green-700)' }}>
                      💡 <strong>Tips:</strong> Use Indian format (91XXXXXXXXXX) • One number per line • Copy from Excel/CSV
                    </small>
                  </div>
                </div>

                {/* Template Selection */}
                <div className="form-group">
                  <label className="form-label">
                    <span>🎯</span>
                    Message Template (Optional)
                  </label>
                  <div className="template-selector">
                    <select
                      value={selectedTemplate}
                      onChange={(e) => handleTemplateSelect(e.target.value)}
                      className="template-select"
                    >
                      <option value="">Create new message or select template...</option>
                      {templates.map((template) => (
                        <option key={template.id} value={template.id}>
                          {template.name} - {template.category}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Template Variables */}
                {showVariables && Object.keys(templateVariables).length > 0 && (
                  <div className="template-variables fade-in">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                      <span>🎯</span>
                      <h6 style={{ margin: 0, fontWeight: 600, color: 'var(--yellow-800)' }}>Template Variables</h6>
                    </div>
                    {Object.keys(templateVariables).map((varName) => (
                      <div key={varName} className="variable-input">
                        <label className="variable-label">
                          {varName.toUpperCase()}:
                        </label>
                        <input
                          type="text"
                          className="form-control-modern"
                          value={templateVariables[varName]}
                          onChange={(e) => handleVariableChange(varName, e.target.value)}
                          placeholder={`Enter value for {${varName}}`}
                        />
                      </div>
                    ))}
                    <small style={{ color: 'var(--yellow-700)' }}>
                      💡 Fill in these variables to personalize your message
                    </small>
                  </div>
                )}

                {/* Message Content */}
                <div className="form-group">
                  <label className="form-label">
                    <span>💬</span>
                    Message Content
                  </label>
                  <textarea
                    name="message"
                    rows="6"
                    value={formData.message}
                    onChange={handleChange}
                    className="form-control-modern textarea-large"
                    placeholder="Type your message here or select a template above...

💡 Tips:
• Keep it personal and engaging
• Use emojis to grab attention
• Include a clear call-to-action"
                    maxLength="1000"
                  />
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginTop: '0.5rem'
                  }}>
                    <small style={{ color: 'var(--gray-600)' }}>
                      💡 Keep under 800 characters for optimal delivery
                    </small>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{
                        padding: '0.25rem 0.5rem',
                        borderRadius: 'var(--radius-md)',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        background: messageLength > 800 ? 'var(--yellow-100)' : messageLength > 950 ? 'var(--red-100)' : 'var(--green-100)',
                        color: messageLength > 800 ? 'var(--yellow-800)' : messageLength > 950 ? 'var(--red-800)' : 'var(--green-800)'
                      }}>
                        {messageLength}/1000
                      </span>
                    </div>
                  </div>
                </div>

                {/* File Upload Section */}
                <div className="form-group">
                  <label className="form-label">
                    <span>📎</span>
                    Attach Image (Optional)
                  </label>
                  <div className="file-upload-zone" onClick={() => fileInputRef.current?.click()}>
                    <input
                      type="file"
                      ref={fileInputRef}
                      style={{ display: 'none' }}
                      accept="image/*"
                      onChange={handleFileChange}
                    />
                    {!filePreview ? (
                      <div>
                        <div className="upload-icon">📷</div>
                        <div className="upload-text">Click to upload or drag & drop</div>
                        <div className="upload-hint">Images only (JPEG, PNG, GIF, WEBP) • Max 5MB</div>
                      </div>
                    ) : (
                      <div>
                        <div className="upload-icon" style={{ color: 'var(--green-600)' }}>✅</div>
                        <div className="upload-text" style={{ color: 'var(--green-700)' }}>Image uploaded successfully!</div>
                        <div className="upload-hint">Click to change image</div>
                      </div>
                    )}
                  </div>

                  {filePreview && (
                    <div className="file-preview fade-in">
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '1rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span>📷</span>
                          <span style={{ fontWeight: 600, color: 'var(--green-700)' }}>Image Preview</span>
                        </div>
                        <button
                          type="button"
                          className="remove-file"
                          onClick={removeFile}
                        >
                          🗑️ Remove
                        </button>
                      </div>
                      <img
                        src={filePreview}
                        alt="Preview"
                        style={{ maxHeight: "200px", maxWidth: "100%" }}
                      />
                      <div className="file-info">
                        📤 This image will be sent with your message to all recipients
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="action-buttons">
                  <button
                    type="button"
                    onClick={clearForm}
                    className="btn-modern btn-secondary"
                  >
                    🗑️ Clear All
                  </button>
                  <button
                    type="submit"
                    className="btn-modern btn-primary btn-large"
                    disabled={sending || validNumbersCount === 0 || (messageLength === 0 && !formData.file)}
                  >
                    {sending ? (
                      <>
                        <div className="spinner" />
                        Sending...
                      </>
                    ) : (
                      <>
                        🚀 Send to {validNumbersCount} Numbers
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Side Panel - Quick Info */}
          <div className="side-panel fade-in">
            <div className="panel-header">
              <span>📊</span>
              Campaign Status
            </div>
            <div className="panel-content">
              {/* Campaign Readiness */}
              <div style={{ marginBottom: '1.5rem' }}>
                <h6 style={{ fontWeight: 600, color: 'var(--gray-800)', marginBottom: '1rem' }}>
                  📋 Campaign Readiness
                </h6>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.5rem',
                    background: validNumbersCount > 0 ? 'var(--green-50)' : 'var(--gray-50)',
                    borderRadius: 'var(--radius-md)',
                    border: `1px solid ${validNumbersCount > 0 ? 'var(--green-200)' : 'var(--gray-200)'}`
                  }}>
                    <span>{validNumbersCount > 0 ? '✅' : '⏳'}</span>
                    <span style={{
                      fontSize: '0.85rem',
                      color: validNumbersCount > 0 ? 'var(--green-700)' : 'var(--gray-600)'
                    }}>
                      {validNumbersCount} Recipients Added
                    </span>
                  </div>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.5rem',
                    background: (messageLength > 0 || formData.file) ? 'var(--green-50)' : 'var(--gray-50)',
                    borderRadius: 'var(--radius-md)',
                    border: `1px solid ${(messageLength > 0 || formData.file) ? 'var(--green-200)' : 'var(--gray-200)'}`
                  }}>
                    <span>{(messageLength > 0 || formData.file) ? '✅' : '⏳'}</span>
                    <span style={{
                      fontSize: '0.85rem',
                      color: (messageLength > 0 || formData.file) ? 'var(--green-700)' : 'var(--gray-600)'
                    }}>
                      Message Content Ready
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick Stats */}
              <div style={{ marginBottom: '1.5rem' }}>
                <h6 style={{ fontWeight: 600, color: 'var(--gray-800)', marginBottom: '1rem' }}>
                  📈 Quick Stats
                </h6>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--gray-600)' }}>Characters:</span>
                    <span style={{
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      color: messageLength > 800 ? 'var(--yellow-700)' : 'var(--green-700)'
                    }}>
                      {messageLength}/1000
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--gray-600)' }}>Est. Time:</span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--blue-700)' }}>
                      {formatTime(estimatedTime)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--gray-600)' }}>Template:</span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--purple-700)' }}>
                      {selectedTemplate ? 'Selected' : 'Custom'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--gray-600)' }}>Image:</span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--orange-700)' }}>
                      {formData.file ? 'Attached' : 'None'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Ready Indicator */}
              {validNumbersCount > 0 && (messageLength > 0 || formData.file) && !sending && (
                <div style={{
                  background: 'linear-gradient(135deg, var(--green-50) 0%, var(--green-100) 100%)',
                  border: '1px solid var(--green-200)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '1rem',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>🚀</div>
                  <div style={{ fontWeight: 600, color: 'var(--green-700)', marginBottom: '0.25rem' }}>
                    Ready to Send!
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--green-600)' }}>
                    Campaign is configured and ready to launch
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Progress Section */}
        {(sending || results.length > 0) && (
          <div className="progress-panel fade-in">
            <div className="progress-header">
              <span>📊</span>
              Campaign Progress
            </div>
            <div className="progress-content">
              {sending && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '0.5rem'
                  }}>
                    <span style={{ fontWeight: 600 }}>Sending Progress</span>
                    <span style={{
                      background: 'var(--blue-100)',
                      color: 'var(--blue-800)',
                      padding: '0.25rem 0.5rem',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '0.75rem',
                      fontWeight: 600
                    }}>
                      {progress.total > 0 ? Math.round(((progress.sent + progress.failed) / progress.total) * 100) : 0}%
                    </span>
                  </div>
                  <div className="progress-bar-container">
                    <div
                      className="progress-bar-fill"
                      style={{ width: `${progress.total > 0 ? ((progress.sent + progress.failed) / progress.total) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="progress-stats">
                <div className="progress-stat">
                  <span className="stat-value">{progress.total}</span>
                  <span className="stat-text">📱 Total</span>
                </div>
                <div className="progress-stat success">
                  <span className="stat-value">{progress.sent}</span>
                  <span className="stat-text">✅ Sent</span>
                </div>
                <div className="progress-stat danger">
                  <span className="stat-value">{progress.failed}</span>
                  <span className="stat-text">❌ Failed</span>
                </div>
                <div className="progress-stat info">
                  <span className="stat-value">
                    {progress.total > 0 ? Math.round(((progress.sent + progress.failed) / progress.total) * 100) : 0}%
                  </span>
                  <span className="stat-text">⚡ Complete</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Results Section */}
        {results.length > 0 && (
          <div className="results-panel fade-in">
            <div className="panel-header" style={{
              background: 'linear-gradient(135deg, var(--green-600) 0%, var(--green-700) 100%)'
            }}>
              <span>📊</span>
              Campaign Results
              <div style={{ marginLeft: 'auto' }}>
                <button
                  onClick={downloadResults}
                  className="btn-modern btn-secondary"
                  style={{
                    background: 'rgba(255, 255, 255, 0.2)',
                    border: '1px solid rgba(255, 255, 255, 0.3)',
                    color: 'white',
                    fontSize: '0.8rem',
                    padding: '0.5rem 1rem'
                  }}
                >
                  📥 Download Report
                </button>
              </div>
            </div>

            <div className="results-list" ref={resultsRef}>
              {results.map((result, index) => (
                <div key={result.id} className="result-item">
                  <div className="result-number">
                    <div style={{ fontWeight: 600 }}>#{index + 1} {result.number}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--gray-600)' }}>
                      {result.success ? 'Message delivered successfully' : `Failed: ${result.error}`}
                    </div>
                  </div>
                  <div className="result-status">
                    <span className={`status-badge ${result.success ? 'status-success' : 'status-error'}`}>
                      {result.success ? (
                        <>
                          <span>✅</span>
                          Delivered
                        </>
                      ) : (
                        <>
                          <span>❌</span>
                          Failed
                        </>
                      )}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Results Summary */}
            <div style={{
              background: 'var(--gray-50)',
              padding: '1.5rem',
              borderTop: '1px solid var(--gray-200)'
            }}>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '1rem',
                textAlign: 'center'
              }}>
                <div>
                  <div style={{
                    fontSize: '1.5rem',
                    fontWeight: 700,
                    color: 'var(--green-700)',
                    marginBottom: '0.25rem'
                  }}>
                    {results.filter(r => r.success).length}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--gray-600)' }}>
                    ✅ Successfully Delivered
                  </div>
                </div>
                <div>
                  <div style={{
                    fontSize: '1.5rem',
                    fontWeight: 700,
                    color: 'var(--red-700)',
                    marginBottom: '0.25rem'
                  }}>
                    {results.filter(r => !r.success).length}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--gray-600)' }}>
                    ❌ Failed Deliveries
                  </div>
                </div>
                <div>
                  <div style={{
                    fontSize: '1.5rem',
                    fontWeight: 700,
                    color: 'var(--blue-700)',
                    marginBottom: '0.25rem'
                  }}>
                    {Math.round((results.filter(r => r.success).length / results.length) * 100)}%
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--gray-600)' }}>
                    📈 Success Rate
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default BulkMessageSender;
