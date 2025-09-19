import axios from "axios";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const Login = () => {
  const [status, setStatus] = useState("Initializing...");
  const [qr, setQr] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [dots, setDots] = useState("");

  const navigate = useNavigate();

  useEffect(() => {
    // Animated dots for loading
    const dotInterval = setInterval(() => {
      setDots(prev => prev.length >= 3 ? "" : prev + ".");
    }, 500);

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
          setStatus("⏳ Connecting to WhatsApp");
          setQr(null);
          setLoading(true);
          setIsConnected(false);
        }
      } catch (error) {
        console.error("Connection error:", error);
        setStatus("❌ Server not reachable");
        setLoading(false);
      }
    };

    fetchQR();
    const interval = setInterval(fetchQR, 3000);

    return () => {
      clearInterval(interval);
      clearInterval(dotInterval);
    };
  }, []);

  return (
    <>
      <style jsx>{`
        .login-container {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          overflow: hidden;
        }

        .login-container::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><pattern id="grain" width="100" height="100" patternUnits="userSpaceOnUse"><circle cx="25" cy="25" r="1" fill="white" opacity="0.1"/><circle cx="75" cy="75" r="1" fill="white" opacity="0.1"/><circle cx="50" cy="10" r="1" fill="white" opacity="0.1"/><circle cx="10" cy="90" r="1" fill="white" opacity="0.1"/></pattern></defs><rect width="100" height="100" fill="url(%23grain)"/></svg>');
        }

        .login-card {
          background: rgba(255, 255, 255, 0.95);
          backdrop-filter: blur(20px);
          border-radius: 25px;
          box-shadow: 0 25px 50px rgba(0, 0, 0, 0.2);
          border: 1px solid rgba(255, 255, 255, 0.3);
          padding: 3rem 2rem;
          max-width: 450px;
          width: 100%;
          position: relative;
          z-index: 1;
          animation: slideUp 0.6s ease-out;
        }

        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .whatsapp-logo {
          font-size: 4rem;
          background: linear-gradient(135deg, #25D366, #128C7E);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          margin-bottom: 1rem;
          animation: bounce 2s infinite;
        }

        @keyframes bounce {
          0%, 20%, 50%, 80%, 100% {
            transform: translateY(0);
          }
          40% {
            transform: translateY(-10px);
          }
          60% {
            transform: translateY(-5px);
          }
        }

        .status-alert {
          border-radius: 15px;
          border: none;
          font-weight: 500;
          padding: 1rem;
          margin-bottom: 1.5rem;
          position: relative;
          overflow: hidden;
        }

        .status-alert.alert-primary {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
        }

        .status-alert.alert-success {
          background: linear-gradient(135deg, #56ab2f 0%, #a8e6cf 100%);
          color: white;
        }

        .status-alert.alert-secondary {
          background: linear-gradient(135deg, #636363 0%, #a2a2a2 100%);
          color: white;
        }

        .status-alert.alert-danger {
          background: linear-gradient(135deg, #ff416c 0%, #ff4b2b 100%);
          color: white;
        }

        .custom-spinner {
          width: 60px;
          height: 60px;
          border: 4px solid rgba(102, 126, 234, 0.3);
          border-left: 4px solid #667eea;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin: 2rem auto;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .qr-container {
          background: white;
          border-radius: 20px;
          padding: 1rem;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
          margin: 1.5rem auto;
          max-width: 280px;
          animation: fadeIn 0.5s ease-in;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: scale(0.9); }
          to { opacity: 1; transform: scale(1); }
        }

        .qr-image {
          border-radius: 15px;
          transition: transform 0.3s ease;
        }

        .qr-image:hover {
          transform: scale(1.05);
        }

        .start-button {
          background: linear-gradient(135deg, #56ab2f 0%, #a8e6cf 100%);
          border: none;
          border-radius: 50px;
          padding: 12px 2rem;
          font-weight: 600;
          color: white;
          transition: all 0.3s ease;
          box-shadow: 0 5px 15px rgba(86, 171, 47, 0.4);
          animation: pulse 2s infinite;
        }

        .start-button:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 25px rgba(86, 171, 47, 0.6);
          color: white;
        }

        @keyframes pulse {
          0% {
            box-shadow: 0 5px 15px rgba(86, 171, 47, 0.4);
          }
          50% {
            box-shadow: 0 5px 25px rgba(86, 171, 47, 0.6);
          }
          100% {
            box-shadow: 0 5px 15px rgba(86, 171, 47, 0.4);
          }
        }

        .footer-text {
          color: rgba(102, 126, 234, 0.8);
          font-size: 0.9rem;
          margin-top: 1.5rem;
        }

        .floating-shapes {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          overflow: hidden;
          z-index: 0;
        }

        .shape {
          position: absolute;
          background: rgba(255, 255, 255, 0.1);
          border-radius: 50%;
          animation: float 6s ease-in-out infinite;
        }

        .shape:nth-child(1) {
          width: 60px;
          height: 60px;
          top: 10%;
          left: 10%;
          animation-delay: 0s;
        }

        .shape:nth-child(2) {
          width: 80px;
          height: 80px;
          top: 70%;
          right: 10%;
          animation-delay: 2s;
        }

        .shape:nth-child(3) {
          width: 40px;
          height: 40px;
          top: 40%;
          left: 80%;
          animation-delay: 4s;
        }

        @keyframes float {
          0%, 100% {
            transform: translateY(0) rotate(0deg);
          }
          50% {
            transform: translateY(-20px) rotate(180deg);
          }
        }
      `}</style>

      <div className="login-container">
        <div className="floating-shapes">
          <div className="shape"></div>
          <div className="shape"></div>
          <div className="shape"></div>
        </div>

        <div className="login-card text-center">
          <div className="whatsapp-logo">💬</div>
          <h2 className="mb-3 fw-bold" style={{ color: '#667eea' }}>WhatsApp CRM</h2>
          <p className="text-muted mb-4">Connect your WhatsApp to get started</p>

          <div className={`status-alert ${isConnected ? 'alert-success' :
              qr ? 'alert-primary' :
                status.includes('❌') ? 'alert-danger' :
                  'alert-secondary'
            }`}>
            {loading ? `${status}${dots}` : status}
          </div>

          {loading && !isConnected ? (
            <div className="custom-spinner"></div>
          ) : qr ? (
            <div className="qr-container">
              <img
                src={qr}
                alt="WhatsApp QR Code"
                className="img-fluid qr-image"
                style={{ maxWidth: "250px", width: "100%" }}
              />
              <div className="mt-3">
                <small className="text-muted">
                  📱 Open WhatsApp → Settings → Linked Devices → Link a Device
                </small>
              </div>
            </div>
          ) : null}

          {isConnected && (
            <button
              onClick={() => navigate("/dashboard")}
              className="start-button"
            >
              🚀 Launch Dashboard
            </button>
          )}

          <div className="footer-text">
            <div className="d-flex justify-content-center align-items-center gap-2 mb-2">
              <span>🔒 Secure Connection</span>
              <span>•</span>
              <span>⚡ Fast Setup</span>
            </div>
            <small>Make sure your phone is connected to the internet</small>
          </div>
        </div>
      </div>
    </>
  );
};

export default Login;
