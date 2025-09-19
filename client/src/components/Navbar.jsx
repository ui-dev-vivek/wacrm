import axios from "axios";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState("checking");

  useEffect(() => {
    // Check connection status periodically
    const checkConnection = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/`);
        setConnectionStatus(res.data.status === "authenticated" ? "connected" : "disconnected");
      } catch (error) {
        console.error("Connection check failed:", error);
        setConnectionStatus("error");
      }
    };

    // Only check if not on login page
    if (location.pathname !== "/") {
      checkConnection();
      const interval = setInterval(checkConnection, 30000); // Check every 30 seconds
      return () => clearInterval(interval);
    }
  }, [location.pathname]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await axios.get(`${API_BASE_URL}/api/auth/logout`);
      navigate("/");
    } catch (error) {
      console.error("Logout failed:", error);
    } finally {
      setIsLoggingOut(false);
    }
  };

  const getStatusIcon = () => {
    switch (connectionStatus) {
      case "connected": return "🟢";
      case "disconnected": return "🟡";
      case "error": return "🔴";
      default: return "⚪";
    }
  };

  const getStatusText = () => {
    switch (connectionStatus) {
      case "connected": return "Connected";
      case "disconnected": return "Connecting";
      case "error": return "Error";
      default: return "Checking";
    }
  };

  // Don't show navbar on login page
  if (location.pathname === "/") {
    return null;
  }

  return (
    <>
      <style>{`
        .modern-navbar {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          backdrop-filter: blur(20px);
          box-shadow: 0 2px 20px rgba(0, 0, 0, 0.1);
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }

        .navbar-brand-custom {
          font-weight: 700;
          font-size: 1.5rem;
          color: white !important;
          text-decoration: none;
          transition: all 0.3s ease;
        }

        .navbar-brand-custom:hover {
          transform: scale(1.05);
          color: rgba(255, 255, 255, 0.9) !important;
        }

        .nav-menu {
          display: flex;
          gap: 1rem;
          align-items: center;
        }

        .nav-link-custom {
          color: rgba(255, 255, 255, 0.8) !important;
          text-decoration: none;
          padding: 0.5rem 1rem;
          border-radius: 20px;
          transition: all 0.3s ease;
          font-weight: 500;
        }

        .nav-link-custom:hover {
          background: rgba(255, 255, 255, 0.1);
          color: white !important;
          transform: translateY(-1px);
        }

        .nav-link-custom.active {
          background: rgba(255, 255, 255, 0.2);
          color: white !important;
        }

        .status-indicator {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          background: rgba(255, 255, 255, 0.1);
          padding: 0.3rem 0.8rem;
          border-radius: 15px;
          font-size: 0.85rem;
          color: white;
        }

        .logout-btn {
          background: rgba(255, 255, 255, 0.1);
          border: 1px solid rgba(255, 255, 255, 0.3);
          color: white;
          padding: 0.5rem 1.2rem;
          border-radius: 20px;
          transition: all 0.3s ease;
          font-weight: 500;
        }

        .logout-btn:hover {
          background: rgba(255, 255, 255, 0.2);
          border-color: rgba(255, 255, 255, 0.5);
          color: white;
          transform: translateY(-1px);
        }

        .logout-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .navbar-toggler-custom {
          border: none;
          padding: 0.25rem 0.5rem;
        }

        .navbar-toggler-custom:focus {
          box-shadow: none;
        }

        @media (max-width: 768px) {
          .nav-menu {
            flex-direction: column;
            gap: 0.5rem;
            width: 100%;
            margin-top: 1rem;
          }

          .status-indicator {
            justify-content: center;
          }
        }
      `}</style>

      <nav className="navbar navbar-expand-lg modern-navbar px-4">
        <div className="container-fluid">
          <Link to="/dashboard" className="navbar-brand-custom">
            � WhatsApp CRM
          </Link>

          <button
            className="navbar-toggler navbar-toggler-custom"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#navbarNav"
            aria-controls="navbarNav"
            aria-expanded="false"
            aria-label="Toggle navigation"
          >
            <span style={{ color: 'white' }}>☰</span>
          </button>

          <div className="collapse navbar-collapse" id="navbarNav">
            <div className="nav-menu ms-auto">
              <Link
                to="/dashboard"
                className={`nav-link-custom ${location.pathname === '/dashboard' ? 'active' : ''}`}
              >
                🏠 Dashboard
              </Link>
              <Link
                to="/customers"
                className={`nav-link-custom ${location.pathname === '/customers' ? 'active' : ''}`}
              >
                👤 Customers
              </Link>
              <Link
                to="/labels"
                className={`nav-link-custom ${location.pathname === '/labels' ? 'active' : ''}`}
              >
                🏷️ Labels
              </Link>
              <Link
                to="/customer-groups"
                className={`nav-link-custom ${location.pathname === '/customer-groups' ? 'active' : ''}`}
              >
                👥 CMS Groups
              </Link>
              <Link
                to="/reminders"
                className={`nav-link-custom ${location.pathname === '/reminders' ? 'active' : ''}`}
              >
                ⏰ Reminders
              </Link>
              <Link
                to="/import-export"
                className={`nav-link-custom ${location.pathname === '/import-export' ? 'active' : ''}`}
              >
                📊 Import/Export
              </Link>
              <Link
                to="/analytics"
                className={`nav-link-custom ${location.pathname === '/analytics' ? 'active' : ''}`}
              >
                📈 Analytics
              </Link>
              <Link
                to="/bulk-message"
                className={`nav-link-custom ${location.pathname === '/bulk-message' ? 'active' : ''}`}
              >
                📤 Bulk
              </Link>
              <Link
                to="/send-message"
                className={`nav-link-custom ${location.pathname === '/send-message' ? 'active' : ''}`}
              >
                📨 Send
              </Link>
              <Link
                to="/groups"
                className={`nav-link-custom ${location.pathname === '/groups' ? 'active' : ''}`}
              >
                � WhatsApp Groups
              </Link>
              <Link
                to="/templates"
                className={`nav-link-custom ${location.pathname === '/templates' ? 'active' : ''}`}
              >
                📝 Templates
              </Link>

              <div className="status-indicator">
                <span>{getStatusIcon()}</span>
                <span className="d-none d-md-inline">{getStatusText()}</span>
              </div>

              <button
                className="logout-btn"
                onClick={handleLogout}
                disabled={isLoggingOut}
              >
                {isLoggingOut ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" />
                    Logging out...
                  </>
                ) : (
                  <>🔒 Logout</>
                )}
              </button>
            </div>
          </div>
        </div>
      </nav>
    </>
  );
};

export default Navbar;
