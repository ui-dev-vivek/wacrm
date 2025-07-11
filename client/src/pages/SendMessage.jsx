import React, { useState, useRef } from "react";
import axios from "axios";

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
  const fileInputRef = useRef(null);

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

      setStatus({
        loading: false,
        error: null,
        success: response.data.message || "Message sent successfully!"
      });

      // Reset form
      setFormData({ number: "", message: "", file: null });
      setPreview({ image: null, message: "" });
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
    <div className="container py-5">
      <div className="card shadow-sm border-0">
        <div className="card-body">
          <h3 className="card-title mb-4">📨 Send WhatsApp Message</h3>

          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label className="form-label fw-semibold">
                WhatsApp Number <span className="text-muted">(10 digits with 91 or +91)</span>
              </label>
              <input
                type="tel"
                name="number"
                className={`form-control ${formData.number && !isValidNumber(formData.number) ? "is-invalid" : ""}`}
                value={formData.number}
                placeholder="919876543210 or +919876543210"
                onChange={handleInputChange}
                maxLength="12"
              />
              {formData.number && !isValidNumber(formData.number) && (
                <div className="invalid-feedback">
                  Please enter a valid 10-digit Indian number with 91 or +91 prefix
                </div>
              )}
            </div>

            <div className="mb-3">
              <label className="form-label fw-semibold">Message</label>
              <textarea
                name="message"
                className="form-control"
                rows={3}
                placeholder="Type your message..."
                value={formData.message}
                onChange={handleInputChange}
              />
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
              <div className="mb-4">
                <label className="form-label fw-semibold">Message Preview</label>
                <div className="border p-3 rounded bg-light">
                  <p className="mb-0" style={{ whiteSpace: "pre-line" }}>
                    {preview.message}
                  </p>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-success w-100"
              disabled={status.loading}
            >
              {status.loading ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" />
                  Sending...
                </>
              ) : (
                "Send Message"
              )}
            </button>

            {status.error && (
              <div className="alert alert-danger mt-3">
                <i className="bi bi-exclamation-triangle-fill me-2" />
                {status.error}
              </div>
            )}

            {status.success && (
              <div className="alert alert-success mt-3">
                <i className="bi bi-check-circle-fill me-2" />
                {status.success}
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};

export default SendMessage;