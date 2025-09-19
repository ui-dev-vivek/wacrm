import axios from "axios";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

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
        const res = await axios.get(`${API_BASE_URL}/`);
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
          // Auto redirect to dashboard after 2 seconds
          setTimeout(() => {
            navigate("/dashboard");
          }, 2000);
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
  }, [navigate]);

  return (
    <>
      <style jsx>{`
        .login-container {
          background: linear-gradient(135deg, #22c55e 0%, #16a34a 50%, #15803d 100%);
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          overflow: hidden;
          padding: 1rem;
        }

        .login-container::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: radial-gradient(circle at 20% 80%, rgba(34, 197, 94, 0.3), transparent 50%),
                      radial-gradient(circle at 80% 20%, rgba(22, 163, 74, 0.4), transparent 50%),
                      radial-gradient(circle at 40% 40%, rgba(21, 128, 61, 0.2), transparent 50%);
          animation: gradientShift 8s ease-in-out infinite;
        }

        @keyframes gradientShift {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.8; }
        }

        .login-card {
          background: rgba(255, 255, 255, 0.95);
          backdrop-filter: blur(20px);
          border-radius: 24px;
          box-shadow: 
            0 32px 64px rgba(0, 0, 0, 0.15),
            0 16px 32px rgba(0, 0, 0, 0.1),
            inset 0 1px 0 rgba(255, 255, 255, 0.4);
          border: 1px solid rgba(255, 255, 255, 0.2);
          padding: 0;
          max-width: 900px;
          width: 100%;
          max-height: 80vh;
          overflow: hidden;
          position: relative;
          z-index: 1;
          animation: slideUp 0.6s cubic-bezier(0.22, 1, 0.36, 1);
          display: flex;
          flex-direction: row;
        }

        @media (max-width: 768px) {
          .login-card {
            flex-direction: column;
            max-width: 420px;
            max-height: 80vh;
            overflow-y: auto;
          }
        }

        .qr-section {
          flex: 1;
          background: linear-gradient(135deg, #16a34a 0%, #15803d 100%);
          padding: 2rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          position: relative;
          overflow: hidden;
        }

        .qr-section::before {
          content: '';
          position: absolute;
          top: -50%;
          left: -50%;
          width: 200%;
          height: 200%;
          background: radial-gradient(circle, rgba(255,255,255,0.1) 0%, transparent 70%);
          animation: rotate 20s linear infinite;
        }

        @keyframes rotate {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .instructions-section {
          flex: 1;
          padding: 2rem;
          display: flex;
          flex-direction: column;
          justify-content: center;
          overflow-y: auto;
          position: relative;
        }

        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(40px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .login-card::-webkit-scrollbar {
          width: 6px;
        }
        
        .login-card::-webkit-scrollbar-track {
          background: rgba(0, 0, 0, 0.1);
          border-radius: 10px;
        }
        
        .login-card::-webkit-scrollbar-thumb {
          background: rgba(102, 126, 234, 0.3);
          border-radius: 10px;
        }
        
        .login-card::-webkit-scrollbar-thumb:hover {
          background: rgba(102, 126, 234, 0.5);
        }

        .whatsapp-logo {
          font-size: 3.5rem;
          background: linear-gradient(135deg, #25D366 0%, #128C7E 50%, #075E54 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          margin-bottom: 1rem;
          display: inline-block;
          animation: logoFloat 3s ease-in-out infinite;
          filter: drop-shadow(0 4px 8px rgba(37, 211, 102, 0.2));
        }

        @keyframes logoFloat {
          0%, 100% {
            transform: translateY(0) rotate(0deg);
          }
          50% {
            transform: translateY(-8px) rotate(2deg);
          }
        }

        .app-title {
          background: linear-gradient(135deg, #16a34a 0%, #15803d 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          font-weight: 700;
          font-size: 1.8rem;
          margin-bottom: 0.5rem;
          letter-spacing: -0.02em;
        }

        .app-subtitle {
          color: #64748b;
          font-size: 0.95rem;
          font-weight: 400;
          margin-bottom: 1.5rem;
          opacity: 0.8;
        }

        .status-alert {
          border-radius: 16px;
          border: none;
          font-weight: 500;
          padding: 1rem 1.25rem;
          margin-bottom: 1.5rem;
          position: relative;
          overflow: hidden;
          font-size: 0.9rem;
          backdrop-filter: blur(10px);
          animation: statusFade 0.5s ease-out;
        }

        @keyframes statusFade {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .status-alert.alert-primary {
          background: linear-gradient(135deg, rgba(22, 163, 74, 0.9) 0%, rgba(21, 128, 61, 0.9) 100%);
          color: white;
          border: 1px solid rgba(255, 255, 255, 0.1);
        }

        .status-alert.alert-success {
          background: linear-gradient(135deg, rgba(34, 197, 94, 0.9) 0%, rgba(16, 185, 129, 0.9) 100%);
          color: white;
          border: 1px solid rgba(255, 255, 255, 0.1);
        }

        .status-alert.alert-secondary {
          background: linear-gradient(135deg, rgba(100, 116, 139, 0.9) 0%, rgba(148, 163, 184, 0.9) 100%);
          color: white;
          border: 1px solid rgba(255, 255, 255, 0.1);
        }

        .status-alert.alert-danger {
          background: linear-gradient(135deg, rgba(239, 68, 68, 0.9) 0%, rgba(220, 38, 38, 0.9) 100%);
          color: white;
          border: 1px solid rgba(255, 255, 255, 0.1);
        }

        .custom-spinner {
          width: 60px;
          height: 60px;
          border: 4px solid rgba(22, 163, 74, 0.3);
          border-left: 4px solid #16a34a;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin: 2rem auto;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .qr-container {
          background: rgba(255, 255, 255, 0.95);
          border-radius: 20px;
          padding: 1.5rem;
          box-shadow: 0 15px 35px rgba(0, 0, 0, 0.1);
          margin: 1rem 0;
          animation: fadeIn 0.5s ease-in;
          position: relative;
          z-index: 1;
          backdrop-filter: blur(10px);
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: scale(0.9); }
          to { opacity: 1; transform: scale(1); }
        }

        .qr-image {
          border-radius: 15px;
          transition: transform 0.3s ease;
          width: 100%;
          max-width: 250px;
        }

        .qr-image:hover {
          transform: scale(1.02);
        }

        .qr-title {
          color: white;
          font-size: 1.5rem;
          font-weight: 600;
          margin-bottom: 1rem;
          text-align: center;
        }

        .qr-subtitle {
          color: rgba(255, 255, 255, 0.9);
          font-size: 0.9rem;
          text-align: center;
          margin-bottom: 1.5rem;
          line-height: 1.5;
        }

        .start-button {
          background: linear-gradient(135deg, #34d399 0%, #10b981 100%);
          border: none;
          border-radius: 12px;
          padding: 14px 2rem;
          font-weight: 600;
          color: white;
          transition: all 0.3s ease;
          box-shadow: 0 8px 20px rgba(52, 211, 153, 0.3);
          font-size: 1rem;
          width: 100%;
          margin-top: 1rem;
        }

        .start-button:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 30px rgba(52, 211, 153, 0.4);
          color: white;
        }

        .instructions-list {
          list-style: none;
          padding: 0;
          margin: 1.5rem 0;
        }

        .instructions-list li {
          display: flex;
          align-items: center;
          margin-bottom: 0.5rem;
          padding: 0.4rem 0;
          border-left: 2px solid rgba(22, 163, 74, 0.1);
          padding-left: 0.5rem;
        }

        .step-number {
          background: #16a34a;
          color: white;
          border-radius: 50%;
          width: 18px;
          height: 18px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.7rem;
          font-weight: 600;
          margin-right: 0.5rem;
          flex-shrink: 0;
        }

        .step-text {
          flex: 1;
          color: #64748b;
          font-size: 0.85rem;
          line-height: 1.3;
        }

        .footer-text {
          color: rgba(22, 163, 74, 0.8);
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

        <div className="login-card">
          {/* Left Side - QR Code Section */}
          <div className="qr-section">
            <div className="whatsapp-logo">💬</div>
            <h2 className="qr-title">WhatsApp CRM</h2>
            <p className="qr-subtitle">Scan the QR code with your phone to connect</p>

            {loading && !isConnected ? (
              <div className="custom-spinner"></div>
            ) : qr ? (
              <div className="qr-container">
                <img
                  src={qr}
                  alt="WhatsApp QR Code"
                  className="qr-image"
                />
              </div>
            ) : isConnected ? (
              <div className="qr-container text-center">
                <div style={{ fontSize: '3rem', color: '#34d399', marginBottom: '1rem' }}>✅</div>
                <h4 style={{ color: '#1f2937', marginBottom: '0.5rem' }}>Connected!</h4>
                <p style={{ color: '#6b7280', margin: 0 }}>Redirecting to dashboard...</p>
              </div>
            ) : (
              <div className="qr-container text-center">
                <div style={{ fontSize: '2rem', color: '#ef4444', marginBottom: '1rem' }}>⚠️</div>
                <p style={{ color: '#1f2937', margin: 0 }}>Connection Error</p>
              </div>
            )}
          </div>

          {/* Right Side - Instructions Section */}
          <div className="instructions-section">
            <div className="whatsapp-logo" style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📱</div>
            <h3 className="app-title">Connect WhatsApp</h3>
            <p className="app-subtitle">Follow these simple steps to get started</p>

            <div className={`status-alert ${isConnected ? 'alert-success' :
                qr ? 'alert-primary' :
                  status.includes('❌') ? 'alert-danger' :
                    'alert-secondary'
              }`}>
              {loading ? `${status}${dots}` : status}
            </div>

            <ul className="instructions-list">
              <li>
                <span className="step-number">1</span>
                <span className="step-text">Open WhatsApp</span>
              </li>
              <li>
                <span className="step-number">2</span>
                <span className="step-text">Settings → Linked Devices</span>
              </li>
              <li>
                <span className="step-number">3</span>
                <span className="step-text">Link a Device</span>
              </li>
              <li>
                <span className="step-number">4</span>
                <span className="step-text">Scan QR code</span>
              </li>
            </ul>

            {isConnected && (
              <button
                onClick={() => navigate("/dashboard")}
                className="start-button"
              >
                🚀 Launch Dashboard
              </button>
            )}

            <div className="footer-text" style={{ textAlign: 'center', marginTop: 'auto' }}>
              <div className="d-flex justify-content-center align-items-center gap-2 mb-2">
                <span>🔒 Secure Connection</span>
                <span>•</span>
                <span>⚡ Fast Setup</span>
              </div>
              <small>Make sure your phone is connected to the internet</small>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Login;
