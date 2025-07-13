import React, { useState, useRef } from "react";
import axios from "axios";
import { v4 as uuidv4 } from "uuid";

const BulkMessageSender = () => {
  const [formData, setFormData] = useState({
    numbers: "",
    message: "",
  });

  const [progress, setProgress] = useState({
    total: 0,
    sent: 0,
    failed: 0,
    currentNumber: "",
  });

  const [results, setResults] = useState([]);
  const [sending, setSending] = useState(false);
  const resultsRef = useRef(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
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

    if (validNumbers.length === 0 || formData.message.trim() === "") {
      alert("Please enter valid numbers and a message.");
      return;
    }

    setSending(true);
    setResults([]);
    setProgress({ total: validNumbers.length, sent: 0, failed: 0, currentNumber: "" });

    try {
      const response = await axios.post("http://localhost:5000/api/message/send-bulk", {
        numbers: validNumbers,
        message: formData.message.trim(),
      });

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

  return (
    <div className="container my-5">
      <div className="card shadow-sm">
        <div className="card-body">
          <h2 className="card-title h4 mb-4 text-primary">
            📤 Bulk WhatsApp Message Sender
          </h2>

          <form onSubmit={handleSubmit}>
            <div className="row mb-3">
              <div className="col-md-6 mb-3">
                <label className="form-label">📱 Numbers (91xxxxxxxxxx)</label>
                <textarea
                  name="numbers"
                  rows="10"
                  value={formData.numbers}
                  onChange={handleChange}
                  className="form-control"
                  placeholder="Paste numbers line by line..."
                ></textarea>
              </div>
              <div className="col-md-6 mb-3">
                <label className="form-label">💬 Message</label>
                <textarea
                  name="message"
                  rows="10"
                  value={formData.message}
                  onChange={handleChange}
                  className="form-control"
                  placeholder="Enter your message..."
                ></textarea>

                <button
                  type="submit"
                  className={`btn btn-primary mt-3 w-100 ${sending ? "disabled" : ""}`}
                >
                  {sending ? "Sending..." : "🚀 Send Bulk Messages"}
                </button>
              </div>
            </div>
          </form>

          {/* Progress */}
          <div className="mb-4">
            <h5 className="mb-2">📊 Progress</h5>
            <div className="d-flex gap-4 flex-wrap bg-light p-3 rounded border">
              <div><strong>Total:</strong> {progress.total}</div>
              <div className="text-success"><strong>✅ Sent:</strong> {progress.sent}</div>
              <div className="text-danger"><strong>❌ Failed:</strong> {progress.failed}</div>
            </div>
          </div>

          {/* Results */}
          {results.length > 0 && (
            <div>
              <h5 className="mb-2">📄 Results</h5>
              <div
                className="border rounded p-2 bg-white"
                style={{ maxHeight: "300px", overflowY: "auto" }}
                ref={resultsRef}
              >
                {results.map((result) => (
                  <div
                    key={result.id}
                    className="d-flex justify-content-between align-items-center border-bottom py-2"
                  >
                    <span>{result.number}</span>
                    <span
                      className={`badge ${
                        result.success ? "bg-success" : "bg-danger"
                      }`}
                    >
                      {result.success ? "✅ Sent" : `❌ ${result.error}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BulkMessageSender;
