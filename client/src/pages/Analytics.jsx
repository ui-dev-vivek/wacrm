import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import { Line, Bar, Pie, Doughnut } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  BarElement,
  ArcElement,
} from 'chart.js';

// Register ChartJS components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  BarElement,
  ArcElement
);

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const Analytics = () => {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [analytics, setAnalytics] = useState({
    overview: {},
    customers: {},
    labels: {},
    groups: {},
    reminders: {},
    messaging: {}
  });
  const [dateRange, setDateRange] = useState({
    start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0]
  });

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [
        overviewRes,
        customersRes,
        labelsRes,
        groupsRes,
        remindersRes
      ] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/customers/stats`),
        axios.get(`${API_BASE_URL}/api/analytics/customers?start_date=${dateRange.start}&end_date=${dateRange.end}`),
        axios.get(`${API_BASE_URL}/api/analytics/labels`),
        axios.get(`${API_BASE_URL}/api/analytics/groups`),
        axios.get(`${API_BASE_URL}/api/analytics/reminders?start_date=${dateRange.start}&end_date=${dateRange.end}`)
      ]);

      setAnalytics({
        overview: overviewRes.data,
        customers: customersRes.data,
        labels: labelsRes.data,
        groups: groupsRes.data,
        reminders: remindersRes.data,
        messaging: {} // Placeholder for future messaging analytics
      });
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  // Chart configurations
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
      },
      title: {
        display: false,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(0, 0, 0, 0.1)',
        },
      },
      x: {
        grid: {
          color: 'rgba(0, 0, 0, 0.1)',
        },
      },
    },
  };

  const pieOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'right',
      },
    },
  };

  // Generate chart data
  const getCustomerGrowthData = () => {
    if (!analytics.customers.growth_data) return { labels: [], datasets: [] };
    
    return {
      labels: analytics.customers.growth_data.map(item => item.date),
      datasets: [
        {
          label: 'New Customers',
          data: analytics.customers.growth_data.map(item => item.count),
          borderColor: 'rgb(22, 163, 74)',
          backgroundColor: 'rgba(22, 163, 74, 0.2)',
          tension: 0.1,
        },
      ],
    };
  };

  const getLabelDistributionData = () => {
    if (!analytics.labels.distribution) return { labels: [], datasets: [] };
    
    return {
      labels: analytics.labels.distribution.map(item => item.name),
      datasets: [
        {
          data: analytics.labels.distribution.map(item => item.count),
          backgroundColor: analytics.labels.distribution.map(item => item.color || '#16a34a'),
          borderWidth: 2,
          borderColor: '#fff',
        },
      ],
    };
  };

  const getGroupSizeData = () => {
    if (!analytics.groups.size_data) return { labels: [], datasets: [] };
    
    return {
      labels: analytics.groups.size_data.map(item => item.name),
      datasets: [
        {
          label: 'Members',
          data: analytics.groups.size_data.map(item => item.member_count),
          backgroundColor: 'rgba(59, 130, 246, 0.8)',
          borderColor: 'rgb(59, 130, 246)',
          borderWidth: 1,
        },
      ],
    };
  };

  const getReminderStatusData = () => {
    if (!analytics.reminders.status_data) return { labels: [], datasets: [] };
    
    const statusColors = {
      pending: '#f59e0b',
      completed: '#10b981',
      overdue: '#ef4444',
      snoozed: '#8b5cf6'
    };
    
    return {
      labels: analytics.reminders.status_data.map(item => 
        item.status.charAt(0).toUpperCase() + item.status.slice(1)
      ),
      datasets: [
        {
          data: analytics.reminders.status_data.map(item => item.count),
          backgroundColor: analytics.reminders.status_data.map(item => statusColors[item.status] || '#6b7280'),
          borderWidth: 2,
          borderColor: '#fff',
        },
      ],
    };
  };

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
      }}>
        <div style={{ textAlign: 'center', color: 'white' }}>
          <div className="spinner-border mb-3" style={{ width: '3rem', height: '3rem' }} />
          <h4>Loading Analytics...</h4>
        </div>
      </div>
    );
  }

  return (
    <>
      <style>{`
        .analytics-container {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          min-height: 100vh;
          padding: 2rem 1rem;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
        }

        .main-card {
          background: rgba(255, 255, 255, 0.95);
          border-radius: 20px;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
          overflow: hidden;
          max-width: 1400px;
          margin: 0 auto;
        }

        .header-section {
          background: linear-gradient(135deg, #16a34a, #15803d);
          color: white;
          padding: 2rem;
          text-align: center;
        }

        .header-title {
          font-size: 2.5rem;
          font-weight: 700;
          margin-bottom: 0.5rem;
        }

        .header-subtitle {
          opacity: 0.9;
          font-size: 1.1rem;
        }

        .controls-section {
          background: #f8fafc;
          padding: 1.5rem;
          border-bottom: 1px solid #e2e8f0;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 1rem;
        }

        .date-controls {
          display: flex;
          gap: 1rem;
          align-items: center;
        }

        .form-control {
          padding: 0.5rem 0.75rem;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 0.875rem;
        }

        .btn {
          padding: 0.5rem 1rem;
          border: none;
          border-radius: 6px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
        }

        .btn-primary {
          background: #16a34a;
          color: white;
        }

        .btn-primary:hover {
          background: #15803d;
        }

        .tabs-container {
          display: flex;
          background: #f1f5f9;
          padding: 0;
          overflow-x: auto;
        }

        .tab-button {
          flex: 1;
          min-width: 150px;
          padding: 1rem 1.5rem;
          border: none;
          background: transparent;
          color: #64748b;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
          border-bottom: 3px solid transparent;
          white-space: nowrap;
        }

        .tab-button.active {
          background: white;
          color: #16a34a;
          border-bottom-color: #16a34a;
        }

        .tab-button:hover:not(.active) {
          background: rgba(255, 255, 255, 0.5);
        }

        .content-section {
          padding: 2rem;
          min-height: 600px;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 1.5rem;
          margin-bottom: 2rem;
        }

        .stat-card {
          background: white;
          padding: 1.5rem;
          border-radius: 12px;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
          border: 1px solid #e2e8f0;
          transition: transform 0.2s, box-shadow 0.2s;
        }

        .stat-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.12);
        }

        .stat-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1rem;
        }

        .stat-title {
          font-size: 0.875rem;
          color: #6b7280;
          font-weight: 500;
        }

        .stat-icon {
          font-size: 1.5rem;
          opacity: 0.7;
        }

        .stat-number {
          font-size: 2.5rem;
          font-weight: 700;
          color: #1f2937;
          margin-bottom: 0.5rem;
        }

        .stat-change {
          font-size: 0.875rem;
          font-weight: 500;
        }

        .stat-change.positive {
          color: #16a34a;
        }

        .stat-change.negative {
          color: #dc2626;
        }

        .stat-change.neutral {
          color: #6b7280;
        }

        .charts-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
          gap: 2rem;
          margin-top: 2rem;
        }

        .chart-card {
          background: white;
          padding: 1.5rem;
          border-radius: 12px;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
          border: 1px solid #e2e8f0;
        }

        .chart-title {
          font-size: 1.1rem;
          font-weight: 600;
          color: #1f2937;
          margin-bottom: 1rem;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .chart-container {
          height: 300px;
          position: relative;
        }

        .insights-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          gap: 1.5rem;
          margin-top: 2rem;
        }

        .insight-card {
          background: linear-gradient(135deg, #f0f9ff, #e0f2fe);
          border: 1px solid #0ea5e9;
          border-radius: 12px;
          padding: 1.5rem;
        }

        .insight-card.warning {
          background: linear-gradient(135deg, #fffbeb, #fef3c7);
          border-color: #f59e0b;
        }

        .insight-card.success {
          background: linear-gradient(135deg, #f0fdf4, #dcfce7);
          border-color: #16a34a;
        }

        .insight-title {
          font-weight: 600;
          color: #1f2937;
          margin-bottom: 0.5rem;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .insight-text {
          color: #4b5563;
          line-height: 1.5;
        }

        .empty-state {
          text-align: center;
          padding: 4rem 2rem;
          color: #6b7280;
        }

        .empty-state-icon {
          font-size: 4rem;
          margin-bottom: 1rem;
          opacity: 0.5;
        }

        @media (max-width: 768px) {
          .controls-section {
            flex-direction: column;
            align-items: stretch;
          }
          
          .date-controls {
            justify-content: space-between;
          }
          
          .charts-grid {
            grid-template-columns: 1fr;
          }
          
          .stats-grid {
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          }
        }
      `}</style>

      <div className="analytics-container">
        <div className="main-card">
          <div className="header-section">
            <h1 className="header-title">📊 Analytics Dashboard</h1>
            <p className="header-subtitle">Comprehensive insights into your CRM performance</p>
          </div>

          {/* Date Range Controls */}
          <div className="controls-section">
            <div className="date-controls">
              <label>Date Range:</label>
              <input
                type="date"
                className="form-control"
                value={dateRange.start}
                onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
              />
              <span>to</span>
              <input
                type="date"
                className="form-control"
                value={dateRange.end}
                onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
              />
              <button className="btn btn-primary" onClick={fetchAnalytics}>
                📈 Update
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="tabs-container">
            <button
              className={`tab-button ${activeTab === 'overview' ? 'active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              🏠 Overview
            </button>
            <button
              className={`tab-button ${activeTab === 'customers' ? 'active' : ''}`}
              onClick={() => setActiveTab('customers')}
            >
              👤 Customers
            </button>
            <button
              className={`tab-button ${activeTab === 'labels' ? 'active' : ''}`}
              onClick={() => setActiveTab('labels')}
            >
              🏷️ Labels
            </button>
            <button
              className={`tab-button ${activeTab === 'groups' ? 'active' : ''}`}
              onClick={() => setActiveTab('groups')}
            >
              👥 Groups
            </button>
            <button
              className={`tab-button ${activeTab === 'reminders' ? 'active' : ''}`}
              onClick={() => setActiveTab('reminders')}
            >
              ⏰ Reminders
            </button>
          </div>

          <div className="content-section">
            {/* Overview Tab */}
            {activeTab === 'overview' && (
              <>
                <div className="stats-grid">
                  <div className="stat-card">
                    <div className="stat-header">
                      <div className="stat-title">Total Customers</div>
                      <div className="stat-icon">👥</div>
                    </div>
                    <div className="stat-number">{analytics.overview.total_customers || 0}</div>
                    <div className="stat-change positive">
                      +{analytics.overview.active_customers || 0} Active
                    </div>
                  </div>

                  <div className="stat-card">
                    <div className="stat-header">
                      <div className="stat-title">Total Labels</div>
                      <div className="stat-icon">🏷️</div>
                    </div>
                    <div className="stat-number">{analytics.labels.total_labels || 0}</div>
                    <div className="stat-change neutral">
                      Categories available
                    </div>
                  </div>

                  <div className="stat-card">
                    <div className="stat-header">
                      <div className="stat-title">Customer Groups</div>
                      <div className="stat-icon">👥</div>
                    </div>
                    <div className="stat-number">{analytics.groups.total_groups || 0}</div>
                    <div className="stat-change neutral">
                      Segments created
                    </div>
                  </div>

                  <div className="stat-card">
                    <div className="stat-header">
                      <div className="stat-title">Pending Reminders</div>
                      <div className="stat-icon">⏰</div>
                    </div>
                    <div className="stat-number">{analytics.reminders.pending_count || 0}</div>
                    <div className="stat-change warning">
                      {analytics.reminders.overdue_count || 0} Overdue
                    </div>
                  </div>
                </div>

                <div className="insights-grid">
                  <div className="insight-card success">
                    <div className="insight-title">
                      <span>✅</span> System Health
                    </div>
                    <div className="insight-text">
                      Your CRM system is running well with {analytics.overview.total_customers || 0} customers 
                      and {analytics.overview.active_customers || 0} active profiles.
                    </div>
                  </div>

                  <div className="insight-card warning">
                    <div className="insight-title">
                      <span>⚠️</span> Attention Required
                    </div>
                    <div className="insight-text">
                      You have {analytics.reminders.overdue_count || 0} overdue reminders that need attention.
                      Consider following up with these customers.
                    </div>
                  </div>

                  <div className="insight-card">
                    <div className="insight-title">
                      <span>💡</span> Growth Opportunity
                    </div>
                    <div className="insight-text">
                      Consider creating more customer segments to better target your marketing efforts. 
                      You currently have {analytics.groups.total_groups || 0} groups.
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Customers Tab */}
            {activeTab === 'customers' && (
              <>
                <div className="stats-grid">
                  <div className="stat-card">
                    <div className="stat-header">
                      <div className="stat-title">New Customers</div>
                      <div className="stat-icon">🆕</div>
                    </div>
                    <div className="stat-number">{analytics.customers.new_customers || 0}</div>
                    <div className="stat-change positive">This period</div>
                  </div>

                  <div className="stat-card">
                    <div className="stat-header">
                      <div className="stat-title">Active Customers</div>
                      <div className="stat-icon">💚</div>
                    </div>
                    <div className="stat-number">{analytics.customers.active_customers || 0}</div>
                    <div className="stat-change positive">Currently active</div>
                  </div>

                  <div className="stat-card">
                    <div className="stat-header">
                      <div className="stat-title">Inactive Customers</div>
                      <div className="stat-icon">💤</div>
                    </div>
                    <div className="stat-number">{analytics.customers.inactive_customers || 0}</div>
                    <div className="stat-change negative">Need attention</div>
                  </div>
                </div>

                <div className="charts-grid">
                  <div className="chart-card">
                    <div className="chart-title">
                      <span>📈</span> Customer Growth
                    </div>
                    <div className="chart-container">
                      <Line data={getCustomerGrowthData()} options={chartOptions} />
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Labels Tab */}
            {activeTab === 'labels' && (
              <>
                <div className="stats-grid">
                  <div className="stat-card">
                    <div className="stat-header">
                      <div className="stat-title">Total Labels</div>
                      <div className="stat-icon">🏷️</div>
                    </div>
                    <div className="stat-number">{analytics.labels.total_labels || 0}</div>
                    <div className="stat-change neutral">Categories</div>
                  </div>

                  <div className="stat-card">
                    <div className="stat-header">
                      <div className="stat-title">Most Popular</div>
                      <div className="stat-icon">⭐</div>
                    </div>
                    <div className="stat-number" style={{ fontSize: '1.5rem' }}>
                      {analytics.labels.most_popular || 'N/A'}
                    </div>
                    <div className="stat-change positive">Top label</div>
                  </div>
                </div>

                <div className="charts-grid">
                  <div className="chart-card">
                    <div className="chart-title">
                      <span>🎨</span> Label Distribution
                    </div>
                    <div className="chart-container">
                      <Doughnut data={getLabelDistributionData()} options={pieOptions} />
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Groups Tab */}
            {activeTab === 'groups' && (
              <>
                <div className="stats-grid">
                  <div className="stat-card">
                    <div className="stat-header">
                      <div className="stat-title">Total Groups</div>
                      <div className="stat-icon">👥</div>
                    </div>
                    <div className="stat-number">{analytics.groups.total_groups || 0}</div>
                    <div className="stat-change neutral">Segments</div>
                  </div>

                  <div className="stat-card">
                    <div className="stat-header">
                      <div className="stat-title">Average Size</div>
                      <div className="stat-icon">📊</div>
                    </div>
                    <div className="stat-number">{analytics.groups.average_size || 0}</div>
                    <div className="stat-change neutral">Members per group</div>
                  </div>
                </div>

                <div className="charts-grid">
                  <div className="chart-card">
                    <div className="chart-title">
                      <span>📊</span> Group Sizes
                    </div>
                    <div className="chart-container">
                      <Bar data={getGroupSizeData()} options={chartOptions} />
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Reminders Tab */}
            {activeTab === 'reminders' && (
              <>
                <div className="stats-grid">
                  <div className="stat-card">
                    <div className="stat-header">
                      <div className="stat-title">Total Reminders</div>
                      <div className="stat-icon">⏰</div>
                    </div>
                    <div className="stat-number">{analytics.reminders.total_count || 0}</div>
                    <div className="stat-change neutral">All time</div>
                  </div>

                  <div className="stat-card">
                    <div className="stat-header">
                      <div className="stat-title">Pending</div>
                      <div className="stat-icon">⏳</div>
                    </div>
                    <div className="stat-number">{analytics.reminders.pending_count || 0}</div>
                    <div className="stat-change warning">Awaiting action</div>
                  </div>

                  <div className="stat-card">
                    <div className="stat-header">
                      <div className="stat-title">Completed</div>
                      <div className="stat-icon">✅</div>
                    </div>
                    <div className="stat-number">{analytics.reminders.completed_count || 0}</div>
                    <div className="stat-change positive">Done</div>
                  </div>

                  <div className="stat-card">
                    <div className="stat-header">
                      <div className="stat-title">Overdue</div>
                      <div className="stat-icon">🚨</div>
                    </div>
                    <div className="stat-number">{analytics.reminders.overdue_count || 0}</div>
                    <div className="stat-change negative">Need attention</div>
                  </div>
                </div>

                <div className="charts-grid">
                  <div className="chart-card">
                    <div className="chart-title">
                      <span>📋</span> Reminder Status
                    </div>
                    <div className="chart-container">
                      <Pie data={getReminderStatusData()} options={pieOptions} />
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default Analytics;