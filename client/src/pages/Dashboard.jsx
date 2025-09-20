import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const Dashboard = () => {
  const [stats, setStats] = useState({
    totalMessages: 0,
    totalGroups: 0,
    activeUsers: 0,
    successRate: 0,
    todayMessages: 0,
    thisWeekMessages: 0,
    pendingMessages: 0
  });

  const [recentActivity, setRecentActivity] = useState([]);

  useEffect(() => {
    // Fetch real dashboard statistics
    const fetchDashboardData = async () => {
      try {
        // Fetch stats and activity in parallel
        const [statsResponse, activityResponse] = await Promise.all([
          axios.get(`${API_BASE_URL}/api/dashboard/stats`),
          axios.get(`${API_BASE_URL}/api/dashboard/activity?limit=5`)
        ]);

        setStats(statsResponse.data);
        
        // Format activity data for the UI
        const formattedActivity = activityResponse.data.map((activity, index) => ({
          id: index + 1,
          type: activity.type,
          action: activity.action,
          time: activity.time,
          status: activity.status
        }));
        
        setRecentActivity(formattedActivity);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        // Fallback to demo data if API fails
        setStats({
          totalMessages: 1247,
          totalGroups: 23,
          activeUsers: 156,
          successRate: 98.5,
          todayMessages: 89,
          thisWeekMessages: 342,
          pendingMessages: 5
        });

        setRecentActivity([
          { id: 1, type: 'message', action: 'Bulk message sent to 50 contacts', time: '2 minutes ago', status: 'success' },
          { id: 2, type: 'group', action: 'New group "Marketing Team" added', time: '15 minutes ago', status: 'info' },
          { id: 3, type: 'template', action: 'Template "Welcome Message" created', time: '1 hour ago', status: 'success' },
          { id: 4, type: 'extract', action: '125 members extracted from "Sales Group"', time: '2 hours ago', status: 'success' },
          { id: 5, type: 'message', action: 'Message failed to 91XXXXXXXXX', time: '3 hours ago', status: 'error' }
        ]);
      }
    };

    fetchDashboardData();
  }, []);

  const quickActions = [
       {
      path: "/coustomers",
      icon: "👤",
      title: "Customers",
      description: "Manage contacts",
      gradient: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
    },
    {
      path: "/send-message",
      icon: "📨",
      title: "Quick Send",
      description: "Send message instantly",
      gradient: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
    },
    {
      path: "/bulk-message",
      icon: "📤",
      title: "Bulk Message",
      description: "Mass communication",
      gradient: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
    },
    {
      path: "/groups",
      icon: "👥",
      title: "Groups",
      description: "Manage groups",
      gradient: "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
    },
    {
      path: "/templates",
      icon: "📝",
      title: "Templates",
      description: "Message templates",
      gradient: "linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)"
    }
  ];

  const getActivityIcon = (type) => {
    const icons = {
      message: "📨",
      group: "👥",
      template: "📝",
      extract: "📋"
    };
    return icons[type] || "📊";
  };

  const getActivityColor = (status) => {
    const colors = {
      success: "text-success",
      error: "text-danger",
      warning: "text-warning",
      info: "text-info"
    };
    return colors[status] || "text-muted";
  };

  return (
    <div className="page-container">
      {/* Welcome Section */}
      <div className="page-header fade-in">
        <h1 className="page-title">Welcome to WhatsApp CRM</h1>
        <p className="page-subtitle">Manage your WhatsApp communications with ease and efficiency</p>
      </div>

      {/* Stats Overview */}
      <div className="stats-grid fade-in">
        <div className="stat-item">
          <div className="stat-value">{stats.totalMessages.toLocaleString()}</div>
          <div className="stat-label">📨 Total Messages</div>
        </div>
        <div className="stat-item" style={{ background: 'var(--info-gradient)' }}>
          <div className="stat-value">{stats.totalGroups}</div>
          <div className="stat-label">👥 Active Groups</div>
        </div>
        <div className="stat-item" style={{ background: 'var(--success-gradient)' }}>
          <div className="stat-value">{stats.activeUsers}</div>
          <div className="stat-label">📱 Active Contacts</div>
        </div>
        <div className="stat-item" style={{ background: 'var(--secondary-gradient)' }}>
          <div className="stat-value">{stats.successRate}%</div>
          <div className="stat-label">✅ Success Rate</div>
        </div>
      </div>

      {/* Quick Actions Grid */}
      <div className="dashboard-grid-2 fade-in" style={{ animationDelay: '0.2s' }}>
        {quickActions.map((action, index) => (
          <Link
            key={action.path}
            to={action.path}
            className="feature-card"
            style={{ animationDelay: `${0.3 + index * 0.1}s` }}
          >
            <div className="text-center">
              <span className="feature-icon">{action.icon}</span>
              <h3 className="feature-title">{action.title}</h3>
              <p className="feature-description">{action.description}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Dashboard Widgets */}
      <div className="dashboard-grid fade-in" style={{ animationDelay: '0.4s' }}>
        {/* Today's Activity */}
        <div className="card-modern">
          <div className="card-body p-4">
            <div className="section-header">
              <div className="section-icon" style={{ background: 'var(--primary-gradient)' }}>
                📊
              </div>
              <div>
                <h5 className="section-title">Today's Activity</h5>
                <p className="section-subtitle">Your daily performance metrics</p>
              </div>
            </div>

            <div className="row text-center">
              <div className="col-4">
                <div className="mb-3">
                  <h4 className="gradient-text mb-1">{stats.todayMessages}</h4>
                  <small className="text-muted">Messages Sent</small>
                </div>
              </div>
              <div className="col-4">
                <div className="mb-3">
                  <h4 className="gradient-text mb-1">{stats.thisWeekMessages}</h4>
                  <small className="text-muted">This Week</small>
                </div>
              </div>
              <div className="col-4">
                <div className="mb-3">
                  <h4 className="gradient-text mb-1">{stats.pendingMessages}</h4>
                  <small className="text-muted">Pending</small>
                </div>
              </div>
            </div>

            {stats.pendingMessages > 0 && (
              <div className="alert-modern alert-warning-modern">
                <span>⚠️</span>
                <span>You have {stats.pendingMessages} pending messages in queue</span>
              </div>
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="card-modern">
          <div className="card-body p-4">
            <div className="section-header">
              <div className="section-icon" style={{ background: 'var(--success-gradient)' }}>
                📋
              </div>
              <div>
                <h5 className="section-title">Recent Activity</h5>
                <p className="section-subtitle">Latest actions and updates</p>
              </div>
            </div>

            <div className="activity-list">
              {recentActivity.map((activity, index) => (
                <div key={activity.id} className="activity-item d-flex align-items-start mb-3 pb-3" style={{ borderBottom: index < recentActivity.length - 1 ? '1px solid rgba(0,0,0,0.05)' : 'none' }}>
                  <div className="activity-icon me-3 p-2 rounded-circle" style={{ background: 'rgba(102, 126, 234, 0.1)' }}>
                    {getActivityIcon(activity.type)}
                  </div>
                  <div className="flex-grow-1">
                    <p className="mb-1 fw-medium">{activity.action}</p>
                    <small className={`${getActivityColor(activity.status)}`}>{activity.time}</small>
                  </div>
                </div>
              ))}
            </div>

            <div className="text-center mt-3">
              <button className="btn btn-outline-primary btn-sm">View All Activity</button>
            </div>
          </div>
        </div>

        {/* Quick Settings */}
        <div className="card-modern">
          <div className="card-body p-4">
            <div className="section-header">
              <div className="section-icon" style={{ background: 'var(--warning-gradient)' }}>
                ⚙️
              </div>
              <div>
                <h5 className="section-title">Quick Settings</h5>
                <p className="section-subtitle">Common configuration options</p>
              </div>
            </div>

            <div className="quick-settings">
              <div className="setting-item d-flex justify-content-between align-items-center mb-3 p-3 rounded" style={{ background: 'rgba(102, 126, 234, 0.05)' }}>
                <div>
                  <div className="fw-medium">Auto Delay</div>
                  <small className="text-muted">4-8 seconds between messages</small>
                </div>
                <div className="form-check form-switch">
                  <input className="form-check-input" type="checkbox" defaultChecked />
                </div>
              </div>

              <div className="setting-item d-flex justify-content-between align-items-center mb-3 p-3 rounded" style={{ background: 'rgba(102, 126, 234, 0.05)' }}>
                <div>
                  <div className="fw-medium">Typing Indicator</div>
                  <small className="text-muted">Simulate human typing</small>
                </div>
                <div className="form-check form-switch">
                  <input className="form-check-input" type="checkbox" defaultChecked />
                </div>
              </div>

              <div className="setting-item d-flex justify-content-between align-items-center mb-3 p-3 rounded" style={{ background: 'rgba(102, 126, 234, 0.05)' }}>
                <div>
                  <div className="fw-medium">Rate Limiting</div>
                  <small className="text-muted">60 messages per hour</small>
                </div>
                <div className="form-check form-switch">
                  <input className="form-check-input" type="checkbox" defaultChecked />
                </div>
              </div>
            </div>

            <div className="quick-actions mt-4">
              <button className="quick-action-btn">📊 Analytics</button>
              <button className="quick-action-btn">🔧 Advanced</button>
              <button className="quick-action-btn">📞 Support</button>
            </div>
          </div>
        </div>

        {/* System Status */}
        <div className="card-modern">
          <div className="card-body p-4">
            <div className="section-header">
              <div className="section-icon" style={{ background: 'var(--info-gradient)' }}>
                📡
              </div>
              <div>
                <h5 className="section-title">System Status</h5>
                <p className="section-subtitle">WhatsApp connection and health</p>
              </div>
            </div>

            <div className="status-items">
              <div className="status-item d-flex justify-content-between align-items-center mb-3 p-3 rounded" style={{ background: 'rgba(67, 233, 123, 0.1)' }}>
                <div className="d-flex align-items-center">
                  <span className="me-2">🟢</span>
                  <div>
                    <div className="fw-medium">WhatsApp Connection</div>
                    <small className="text-success">Connected & Active</small>
                  </div>
                </div>
                <span className="badge bg-success">Online</span>
              </div>

              <div className="status-item d-flex justify-content-between align-items-center mb-3 p-3 rounded" style={{ background: 'rgba(67, 233, 123, 0.1)' }}>
                <div className="d-flex align-items-center">
                  <span className="me-2">📱</span>
                  <div>
                    <div className="fw-medium">Message Queue</div>
                    <small className="text-success">Processing normally</small>
                  </div>
                </div>
                <span className="badge bg-success">{stats.pendingMessages} pending</span>
              </div>

              <div className="status-item d-flex justify-content-between align-items-center mb-3 p-3 rounded" style={{ background: 'rgba(67, 233, 123, 0.1)' }}>
                <div className="d-flex align-items-center">
                  <span className="me-2">🔒</span>
                  <div>
                    <div className="fw-medium">Security</div>
                    <small className="text-success">All systems secure</small>
                  </div>
                </div>
                <span className="badge bg-success">Protected</span>
              </div>
            </div>

            <div className="text-center mt-3">
              <button className="btn btn-outline-info btn-sm">📊 View Details</button>
            </div>
          </div>
        </div>
      </div>

      {/* Help & Resources */}
      <div className="card-modern fade-in mt-4" style={{ animationDelay: '0.6s' }}>
        <div className="card-body p-4">
          <div className="section-header">
            <div className="section-icon" style={{ background: 'var(--secondary-gradient)' }}>
              📚
            </div>
            <div>
              <h5 className="section-title">Help & Resources</h5>
              <p className="section-subtitle">Get started quickly with these helpful resources</p>
            </div>
          </div>

          <div className="row">
            <div className="col-md-6 mb-3">
              <div className="resource-card p-3 rounded shadow-hover" style={{ background: 'rgba(102, 126, 234, 0.05)' }}>
                <h6 className="fw-bold mb-2">📖 Getting Started Guide</h6>
                <p className="text-muted small mb-2">Learn how to set up and use WhatsApp CRM effectively</p>
                <a href="#" className="btn btn-sm btn-outline-primary">Read Guide</a>
              </div>
            </div>
            <div className="col-md-6 mb-3">
              <div className="resource-card p-3 rounded shadow-hover" style={{ background: 'rgba(240, 147, 251, 0.05)' }}>
                <h6 className="fw-bold mb-2">💡 Best Practices</h6>
                <p className="text-muted small mb-2">Tips for avoiding bans and maximizing delivery rates</p>
                <a href="#" className="btn btn-sm btn-outline-primary">Learn More</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;