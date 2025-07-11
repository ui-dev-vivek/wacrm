import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

const Login = () => {
  const [status, setStatus] = useState("Initializing...");
  const [qr, setQr] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    const fetchQR = async () => {
      try {
        const res = await axios.get("http://localhost:5000/");
        if (res.data.status === "qr") {
          setStatus("📱 Scan this QR code with your WhatsApp app");
          setQr(res.data.qr);
          setLoading(false);
          setIsConnected(false);
        } else if (res.data.status === "authenticated") {
          setStatus("✅ WhatsApp Connected Successfully");
          setQr(null);
          setIsConnected(true);
          setLoading(false);
        } else {
          setStatus("⏳ Connecting to WhatsApp...");
          setQr(null);
          setLoading(true);
          setIsConnected(false);
        }
      } catch (err) {
        setStatus("❌ Server not reachable");
        setLoading(false);
      }
    };

    fetchQR();
    const interval = setInterval(fetchQR, 3000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="container d-flex justify-content-center align-items-center vh-100">
      <div className="card shadow p-4 text-center" style={{ maxWidth: "400px", width: "100%" }}>
        <h3 className="mb-3">WhatsApp CRM Login</h3>
        <div className="mb-3">
          <div className={`alert ${qr ? "alert-primary" : "alert-secondary"}`}>
            {status}
          </div>
        </div>

        {loading ? (
          <div className="spinner-border text-primary my-4" role="status"></div>
        ) : (
          qr && (
            <img
              src={qr}
              alt="WhatsApp QR Code"
              className="img-fluid rounded"
              style={{ maxWidth: "250px", margin: "auto" }}
            />
          )
        )}

        {isConnected && (
          <button
            onClick={() => navigate("/dashboard")}
            className="btn btn-success mt-4"
          >
            🚀 Start Now
          </button>
        )}

        <p className="text-muted mt-3 small">
          Make sure your phone is connected to the internet.
        </p>
      </div>
    </div>
  );
};

export default Login;
