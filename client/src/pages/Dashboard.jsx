import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const Dashboard = () => {
  const [stats, setStats] = useState({
    totalMessages: 0,
    totalGroups: 0,
    activeUsers: 0,
    successRate: 0
  });

  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    // Update time every second
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    // Simulate stats (you can replace with real API calls)
    setStats({
      totalMessages: 1247,
      totalGroups: 23,
      activeUsers: 156,
      successRate: 98.5
    });

    return () => clearInterval(timer);
  }, []);

  const menuItems = [
    {
      path: "/bulk-message",
      icon: "📤",
      title: "Send Bulk Message",
      description: "Send messages to multiple contacts at once",
      color: "primary",
      gradient: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
    },
    {
      path: "/send-message",
      icon: "📨",
      title: "Send to Number",
      description: "Send message to a specific phone number",
      color: "success",
      gradient: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
    },
    {
      path: "/groups",
      icon: "👥",
      title: "Show Groups",
      description: "View and manage WhatsApp groups",
      color: "info",
      gradient: "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
    },
    {
      path: "/extract-members",
      icon: "📋",
      title: "Extract Members",
      description: "Extract member lists from groups",
      color: "warning",
      gradient: "linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)"
    },
    {
      path: "/templates",
      icon: "📝",
      title: "Message Templates",
      description: "Create and manage reusable message templates",
      color: "dark",
      gradient: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
    }
  ];

  return (
    <>
      <style jsx>{`
        .dashboard-card {
          background: white;
          border-radius: 15px;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
          transition: all 0.3s ease;
          text-decoration: none;
          border: none;
          position: relative;
          overflow: hidden;
        }
          
        .dashboard-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 4px;
          background: var(--gradient);
          transform: scaleX(0);
          transform-origin: left;
          transition: transform 0.3s ease;
        }

        .dashboard-card:hover::before {
          transform: scaleX(1);
        }

        .dashboard-card:hover {
          transform: translateY(-8px);
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.15);
          text-decoration: none;
        }

        .dashboard-card .card-body {
          padding: 2rem;
          text-align: center;
        }

        .dashboard-icon {
          font-size: 3rem;
          margin-bottom: 1rem;
          display: block;
          transition: transform 0.3s ease;
        }

        .dashboard-card:hover .dashboard-icon {
          transform: scale(1.1) rotate(5deg);
        }

        .stat-card {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border-radius: 15px;
          color: white;
          padding: 1.5rem;
          text-align: center;
          margin-bottom: 1rem;
          box-shadow: 0 5px 15px rgba(0, 0, 0, 0.1);
          transition: transform 0.3s ease;
        }

        .stat-card:hover {
          transform: translateY(-3px);
        }

        .welcome-header {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          font-weight: 700;
          margin-bottom: 0.5rem;
        }

        .time-display {
          background: linear-gradient(45deg, #f093fb 0%, #f5576c 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          font-weight: 600;
        }

        .fade-in {
          animation: fadeIn 0.6s ease-in;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .pulse {
          animation: pulse 2s infinite;
        }

        @keyframes pulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.05); }
          100% { transform: scale(1); }
        }
      `}</style>

      <div className="container py-5">
        {/* Welcome Header */}
        <div className="text-center mb-5 fade-in">
          <h1 className="welcome-header">� WhatsApp CRM Dashboard</h1>
          <p className="lead text-muted">Manage your WhatsApp communications efficiently</p>
          <p className="time-display fs-5">
            🕐 {currentTime.toLocaleTimeString()} | {currentTime.toLocaleDateString()}
          </p>
        </div>

        {/* Stats Cards */}
        <div className="row mb-5 fade-in">
          <div className="col-md-3 col-sm-6 mb-3">
            <div className="stat-card">
              <div className="fs-3 fw-bold">{stats.totalMessages.toLocaleString()}</div>
              <div className="small">Total Messages Sent</div>
            </div>
          </div>
          <div className="col-md-3 col-sm-6 mb-3">
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)' }}>
              <div className="fs-3 fw-bold">{stats.totalGroups}</div>
              <div className="small">Active Groups</div>
            </div>
          </div>
          <div className="col-md-3 col-sm-6 mb-3">
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)' }}>
              <div className="fs-3 fw-bold">{stats.activeUsers}</div>
              <div className="small">Active Contacts</div>
            </div>
          </div>
          <div className="col-md-3 col-sm-6 mb-3">
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' }}>
              <div className="fs-3 fw-bold">{stats.successRate}%</div>
              <div className="small">Success Rate</div>
            </div>
          </div>
        </div>

        {/* Main Menu Cards */}
        <div className="row g-4">
          {menuItems.map((item, index) => (
            <div key={item.path} className="col-lg-6 col-md-6 fade-in" style={{ animationDelay: `${index * 0.1}s` }}>
              <Link
                to={item.path}
                className="dashboard-card d-block"
                style={{ '--gradient': item.gradient }}
              >
                <div className="card-body">
                  <span className="dashboard-icon">{item.icon}</span>
                  <h4 className="card-title fw-bold text-dark mb-2">{item.title}</h4>
                  <p className="card-text text-muted mb-0">{item.description}</p>
                  <div className="mt-3">
                    <span className="btn btn-outline-primary btn-sm pulse">
                      Get Started →
                    </span>
                  </div>
                </div>
              </Link>
            </div>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="row mt-5 fade-in">
          <div className="col-12">
            <div className="card border-0 shadow-sm" style={{ borderRadius: '15px' }}>
              <div className="card-body p-4">
                <h5 className="card-title mb-3">🚀 Quick Actions</h5>
                <div className="d-flex flex-wrap gap-2">
                  <button className="btn btn-outline-primary btn-sm">📊 View Analytics</button>
                  <button className="btn btn-outline-success btn-sm">⚙️ Settings</button>
                  <button className="btn btn-outline-info btn-sm">📞 Support</button>
                  <button className="btn btn-outline-warning btn-sm">� Documentation</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Dashboard;
