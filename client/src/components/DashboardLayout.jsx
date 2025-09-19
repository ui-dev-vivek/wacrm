import axios from "axios";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const DashboardLayout = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState("checking");
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    // Update time every second
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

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

    checkConnection();
    const interval = setInterval(checkConnection, 30000); // Check every 30 seconds
    return () => clearInterval(interval);
  }, []);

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

  const menuItems = [
    {
      path: "/dashboard",
      icon: "🏠",
      title: "Dashboard",
      description: "Overview & Analytics"
    },
    {
      path: "/customers",
      icon: "👤",
      title: "Customers",
      description: "Customer Management"
    },
    {
      path: "/send-message",
      icon: "📨",
      title: "Send Message",
      description: "Individual Messages"
    },
    {
      path: "/bulk-message",
      icon: "📤",
      title: "Bulk Messages",
      description: "Mass Communication"
    },
    {
      path: "/groups",
      icon: "👥",
      title: "Groups",
      description: "WhatsApp Groups"
    },
    {
      path: "/extract-members",
      icon: "📋",
      title: "Extract Members",
      description: "Export Contact Lists"
    },
    {
      path: "/templates",
      icon: "📝",
      title: "Templates",
      description: "Message Templates"
    }
  ];

  return (
    <>
      <style>{`
        .dashboard-layout {
          display: flex;
          min-height: 100vh;
          background: var(--green-50);
        }

        .sidebar {
          width: ${sidebarExpanded ? '280px' : '80px'};
          background: linear-gradient(180deg, var(--green-700) 0%, var(--green-800) 100%);
          transition: all 0.2s ease;
          position: fixed;
          height: 100vh;
          z-index: 1000;
          box-shadow: 2px 0 8px rgba(0, 0, 0, 0.08);
          overflow: hidden;
        }

        .sidebar-header {
          padding: 1.5rem 1rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
          text-align: center;
        }

        .logo {
          color: white;
          font-size: ${sidebarExpanded ? '1.4rem' : '1.6rem'};
          font-weight: 600;
          text-decoration: none;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          transition: all 0.2s ease;
        }

        .logo:hover {
          color: var(--green-200);
        }

        .sidebar-toggle {
          position: absolute;
          top: 1rem;
          right: -12px;
          background: var(--green-600);
          color: white;
          border: none;
          border-radius: var(--radius-md);
          width: 24px;
          height: 24px;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: var(--shadow-sm);
          cursor: pointer;
          transition: all 0.2s ease;
          z-index: 1001;
        }

        .sidebar-toggle:hover {
          background: var(--green-700);
        }

        .sidebar-menu {
          padding: 1rem 0;
        }

        .menu-item {
          display: flex;
          align-items: center;
          padding: 0.75rem 1rem;
          color: rgba(255, 255, 255, 0.8);
          text-decoration: none;
          transition: all 0.2s ease;
          position: relative;
          margin: 0.125rem 0.75rem;
          border-radius: var(--radius-md);
          overflow: hidden;
        }

        .menu-item::before {
          content: '';
          position: absolute;
          left: 0;
          top: 0;
          width: 3px;
          height: 100%;
          background: var(--green-400);
          transform: scaleY(0);
          transition: transform 0.2s ease;
        }

        .menu-item:hover,
        .menu-item.active {
          background: rgba(255, 255, 255, 0.1);
          color: white;
        }

        .menu-item:hover::before,
        .menu-item.active::before {
          transform: scaleY(1);
        }

        .menu-icon {
          font-size: 1.3rem;
          min-width: 30px;
          text-align: center;
        }

        .menu-text {
          margin-left: 1rem;
          display: ${sidebarExpanded ? 'block' : 'none'};
          transition: all 0.3s ease;
        }

        .menu-title {
          font-weight: 600;
          font-size: 1rem;
          margin-bottom: 0.2rem;
        }

        .menu-description {
          font-size: 0.75rem;
          opacity: 0.8;
        }

        .sidebar-footer {
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          padding: 1.5rem;
          border-top: 1px solid rgba(255, 255, 255, 0.1);
        }

        .status-indicator {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          background: rgba(255, 255, 255, 0.1);
          padding: 0.5rem;
          border-radius: var(--radius-md);
          font-size: 0.85rem;
          color: white;
          margin-bottom: 0.75rem;
          justify-content: ${sidebarExpanded ? 'flex-start' : 'center'};
        }

        .logout-btn {
          background: rgba(255, 255, 255, 0.1);
          border: 1px solid rgba(255, 255, 255, 0.2);
          color: white;
          padding: 0.5rem;
          border-radius: var(--radius-md);
          transition: all 0.2s ease;
          font-weight: 500;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: ${sidebarExpanded ? 'center' : 'center'};
          gap: 0.5rem;
        }

        .logout-btn:hover {
          background: rgba(255, 255, 255, 0.2);
          border-color: rgba(255, 255, 255, 0.4);
          color: white;
        }

        .logout-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .main-content {
          flex: 1;
          margin-left: ${sidebarExpanded ? '280px' : '80px'};
          transition: all 0.2s ease;
          min-height: 100vh;
          display: flex;
          flex-direction: column;
        }

        .top-header {
          background: white;
          padding: 1rem 1.5rem;
          box-shadow: var(--shadow-sm);
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid var(--green-100);
        }

        .page-title {
          font-size: 1.5rem;
          font-weight: 600;
          color: var(--green-800);
          margin: 0;
        }

        .time-display {
          background: var(--green-600);
          color: white;
          padding: 0.375rem 0.75rem;
          border-radius: var(--radius-lg);
          font-weight: 500;
          font-size: 0.875rem;
          box-shadow: var(--shadow-sm);
        }

        .content-area {
          flex: 1;
          padding: 1.5rem;
          overflow-y: auto;
        }

        /* Mobile Responsiveness */
        @media (max-width: 768px) {
          .sidebar {
            width: ${sidebarExpanded ? '100%' : '0'};
            transform: translateX(${sidebarExpanded ? '0' : '-100%'});
          }
          
          .main-content {
            margin-left: 0;
          }
          
          .top-header {
            padding: 1rem;
            flex-direction: column;
            gap: 1rem;
            text-align: center;
          }
          
          .content-area {
            padding: 1rem;
          }
          
          .sidebar-toggle {
            position: fixed;
            top: 1rem;
            left: 1rem;
            z-index: 1002;
            display: ${sidebarExpanded ? 'none' : 'flex'};
          }
        }

        /* Scrollbar Styling */
        .content-area::-webkit-scrollbar {
          width: 6px;
        }

        .content-area::-webkit-scrollbar-track {
          background: rgba(0, 0, 0, 0.05);
          border-radius: 3px;
        }

        .content-area::-webkit-scrollbar-thumb {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border-radius: 3px;
        }

        .content-area::-webkit-scrollbar-thumb:hover {
          background: linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%);
        }

        .fade-in {
          animation: fadeIn 0.6s ease-in;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      <div className="dashboard-layout">
        {/* Sidebar */}
        <div className="sidebar">
          {/* Sidebar Toggle */}
          <button
            className="sidebar-toggle"
            onClick={() => setSidebarExpanded(!sidebarExpanded)}
            title={sidebarExpanded ? "Collapse Sidebar" : "Expand Sidebar"}
          >
            {sidebarExpanded ? "◀" : "▶"}
          </button>

          {/* Sidebar Header */}
          <div className="sidebar-header">
            <Link to="/dashboard" className="logo">
              <span>📱</span>
              {sidebarExpanded && <span>WhatsApp CRM</span>}
            </Link>
          </div>

          {/* Sidebar Menu */}
          <nav className="sidebar-menu">
            {menuItems.map(item => (
              <Link
                key={item.path}
                to={item.path}
                className={`menu-item ${location.pathname === item.path ? 'active' : ''}`}
                title={!sidebarExpanded ? item.title : ''}
              >
                <span className="menu-icon">{item.icon}</span>
                <div className="menu-text">
                  <div className="menu-title">{item.title}</div>
                  <div className="menu-description">{item.description}</div>
                </div>
              </Link>
            ))}
          </nav>

          {/* Sidebar Footer */}
          <div className="sidebar-footer">
            <div className="status-indicator">
              <span>{getStatusIcon()}</span>
              {sidebarExpanded && <span>{getStatusText()}</span>}
            </div>

            <button
              className="logout-btn"
              onClick={handleLogout}
              disabled={isLoggingOut}
              title={!sidebarExpanded ? "Logout" : ''}
            >
              {isLoggingOut ? (
                <>
                  <span className="spinner-border spinner-border-sm" />
                  {sidebarExpanded && <span>Logging out...</span>}
                </>
              ) : (
                <>
                  <span>🔒</span>
                  {sidebarExpanded && <span>Logout</span>}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Main Content */}
        <div className="main-content">
          {/* Top Header */}
          <div className="top-header">
            <h1 className="page-title">
              {menuItems.find(item => item.path === location.pathname)?.title || 'Dashboard'}
            </h1>
            <div className="time-display">
              🕐 {currentTime.toLocaleTimeString()} | {currentTime.toLocaleDateString()}
            </div>
          </div>

          {/* Content Area */}
          <div className="content-area">
            <div className="fade-in">
              {children}
            </div>
          </div>
        </div>

        {/* Mobile Sidebar Toggle */}
        <button
          className="sidebar-toggle d-md-none"
          onClick={() => setSidebarExpanded(!sidebarExpanded)}
          style={{ display: sidebarExpanded ? 'none' : 'flex' }}
        >
          ☰
        </button>
      </div>
    </>
  );
};

export default DashboardLayout;