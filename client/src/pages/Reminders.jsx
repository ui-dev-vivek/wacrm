import axios from "axios";
import { useCallback, useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const Reminders = () => {
  const [reminders, setReminders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('add'); // add, edit, view
  const [currentReminder, setCurrentReminder] = useState(null);
  const [stats, setStats] = useState({});
  
  // Filters
  const [filters, setFilters] = useState({
    status: 'all',
    customer_id: '',
    due_date_from: '',
    due_date_to: '',
    type: 'all',
    priority: 'all'
  });
  
  // Pagination
  const [pagination, setPagination] = useState({
    current_page: 1,
    per_page: 20,
    total_pages: 1,
    total_reminders: 0
  });

  const [formData, setFormData] = useState({
    customer_id: "",
    title: "",
    description: "",
    due_date: "",
    type: "task",
    priority: "medium",
    status: "pending"
  });

  const reminderTypes = [
    { value: 'task', label: 'Task', icon: '📝' },
    { value: 'follow_up', label: 'Follow Up', icon: '📞' },
    { value: 'renewal', label: 'Renewal', icon: '🔄' },
    { value: 'meeting', label: 'Meeting', icon: '🤝' },
    { value: 'call', label: 'Call', icon: '📱' },
    { value: 'email', label: 'Email', icon: '✉️' }
  ];

  const priorityLevels = [
    { value: 'low', label: 'Low', color: '#10B981' },
    { value: 'medium', label: 'Medium', color: '#F59E0B' },
    { value: 'high', label: 'High', color: '#EF4444' },
    { value: 'urgent', label: 'Urgent', color: '#DC2626' }
  ];

  const fetchReminders = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: pagination.current_page,
        limit: pagination.per_page,
        ...filters
      });
      
      // Remove empty filters
      Object.keys(filters).forEach(key => {
        if (filters[key] === '' || filters[key] === 'all') {
          params.delete(key);
        }
      });

      const response = await axios.get(`${API_BASE_URL}/api/reminders?${params}`);
      setReminders(response.data.reminders);
      setPagination(response.data.pagination);
    } catch (error) {
      console.error("Error fetching reminders:", error);
    } finally {
      setLoading(false);
    }
  }, [filters, pagination.current_page, pagination.per_page]);

  const fetchStats = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/reminders/stats`);
      setStats(response.data);
    } catch (error) {
      console.error("Error fetching reminder stats:", error);
    }
  }, []);

  const fetchCustomers = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/customers`);
      setCustomers(response.data.customers || []);
    } catch (error) {
      console.error("Error fetching customers:", error);
    }
  }, []);

  useEffect(() => {
    fetchReminders();
    fetchStats();
    fetchCustomers();
  }, [fetchReminders, fetchStats, fetchCustomers]);

  const handleAddReminder = () => {
    setFormData({
      customer_id: "",
      title: "",
      description: "",
      due_date: "",
      type: "task",
      priority: "medium",
      status: "pending"
    });
    setCurrentReminder(null);
    setModalType('add');
    setShowModal(true);
  };

  const handleEditReminder = (reminder) => {
    setFormData({
      customer_id: reminder.customer_id || "",
      title: reminder.title || "",
      description: reminder.description || "",
      due_date: reminder.due_date ? reminder.due_date.slice(0, 16) : "",
      type: reminder.type || "task",
      priority: reminder.priority || "medium",
      status: reminder.status || "pending"
    });
    setCurrentReminder(reminder);
    setModalType('edit');
    setShowModal(true);
  };

  const handleViewReminder = (reminder) => {
    setCurrentReminder(reminder);
    setModalType('view');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      if (modalType === 'add') {
        await axios.post(`${API_BASE_URL}/api/reminders`, formData);
      } else if (modalType === 'edit') {
        await axios.put(`${API_BASE_URL}/api/reminders/${currentReminder.id}`, formData);
      }
      
      setShowModal(false);
      fetchReminders();
      fetchStats();
    } catch (error) {
      console.error("Error saving reminder:", error);
      alert("Error saving reminder: " + (error.response?.data?.error || error.message));
    }
  };

  const handleCompleteReminder = async (reminderId) => {
    if (window.confirm("Mark this reminder as completed?")) {
      try {
        await axios.patch(`${API_BASE_URL}/api/reminders/${reminderId}/complete`);
        fetchReminders();
        fetchStats();
      } catch (error) {
        console.error("Error completing reminder:", error);
        alert("Error completing reminder: " + (error.response?.data?.error || error.message));
      }
    }
  };

  const handleSnoozeReminder = async (reminderId) => {
    const snoozeDate = prompt("Snooze until (YYYY-MM-DD HH:MM):");
    if (snoozeDate) {
      try {
        await axios.patch(`${API_BASE_URL}/api/reminders/${reminderId}/snooze`, {
          snooze_until: snoozeDate
        });
        fetchReminders();
        fetchStats();
      } catch (error) {
        console.error("Error snoozing reminder:", error);
        alert("Error snoozing reminder: " + (error.response?.data?.error || error.message));
      }
    }
  };

  const handleDeleteReminder = async (reminderId) => {
    if (window.confirm("Are you sure you want to delete this reminder?")) {
      try {
        await axios.delete(`${API_BASE_URL}/api/reminders/${reminderId}`);
        fetchReminders();
        fetchStats();
      } catch (error) {
        console.error("Error deleting reminder:", error);
        alert("Error deleting reminder: " + (error.response?.data?.error || error.message));
      }
    }
  };

  const getUrgencyClass = (reminder) => {
    const dueDate = new Date(reminder.due_date);
    const today = new Date();
    const diffTime = dueDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (reminder.status === 'completed') return 'completed';
    if (diffDays < 0) return 'overdue';
    if (diffDays === 0) return 'due-today';
    if (diffDays <= 7) return 'due-soon';
    return 'upcoming';
  };

  const getUrgencyText = (reminder) => {
    const dueDate = new Date(reminder.due_date);
    const today = new Date();
    const diffTime = dueDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (reminder.status === 'completed') return 'Completed';
    if (diffDays < 0) return `Overdue (${Math.abs(diffDays)} days)`;
    if (diffDays === 0) return 'Due Today';
    if (diffDays === 1) return 'Due Tomorrow';
    if (diffDays <= 7) return `Due in ${diffDays} days`;
    return 'Upcoming';
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, current_page: 1 }));
  };

  const handlePageChange = (newPage) => {
    setPagination(prev => ({ ...prev, current_page: newPage }));
  };

  return (
    <>
      <style>{`
        .reminders-container {
          background: #f8fafc;
          min-height: 100vh;
          padding: 2rem 1rem;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', sans-serif;
        }

        .page-header {
          margin-bottom: 2rem;
        }

        .page-title {
          font-size: 2.25rem;
          font-weight: 700;
          color: #16a34a;
          margin-bottom: 0.5rem;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1rem;
          margin-bottom: 2rem;
        }

        .stat-card {
          background: white;
          padding: 1.5rem;
          border-radius: 12px;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
          text-align: center;
        }

        .stat-number {
          font-size: 2rem;
          font-weight: 700;
          color: #1f2937;
          display: block;
        }

        .stat-label {
          font-size: 0.875rem;
          color: #6b7280;
          margin-top: 0.5rem;
        }

        .filters-section {
          background: white;
          padding: 1.5rem;
          border-radius: 12px;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
          margin-bottom: 2rem;
        }

        .filters-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1rem;
          align-items: end;
        }

        .form-group {
          margin-bottom: 0;
        }

        .form-label {
          display: block;
          margin-bottom: 0.5rem;
          font-weight: 500;
          color: #374151;
          font-size: 0.875rem;
        }

        .form-control {
          width: 100%;
          padding: 0.75rem;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 0.875rem;
        }

        .form-control:focus {
          outline: none;
          border-color: #16a34a;
          box-shadow: 0 0 0 0.2rem rgba(22, 163, 74, 0.15);
        }

        .reminders-table {
          background: white;
          border-radius: 12px;
          overflow: hidden;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
        }

        .table {
          margin: 0;
        }

        .table th {
          background: #f8fafc;
          border-bottom: 2px solid #e5e7eb;
          font-weight: 600;
          color: #374151;
        }

        .reminder-row {
          transition: background-color 0.2s;
        }

        .reminder-row:hover {
          background-color: #f9fafb;
        }

        .urgency-badge {
          padding: 0.25rem 0.5rem;
          border-radius: 12px;
          font-size: 0.75rem;
          font-weight: 500;
        }

        .urgency-badge.overdue {
          background: #fee2e2;
          color: #dc2626;
        }

        .urgency-badge.due-today {
          background: #fed7aa;
          color: #ea580c;
        }

        .urgency-badge.due-soon {
          background: #fef3c7;
          color: #d97706;
        }

        .urgency-badge.upcoming {
          background: #dbeafe;
          color: #2563eb;
        }

        .urgency-badge.completed {
          background: #dcfce7;
          color: #16a34a;
        }

        .priority-badge {
          padding: 0.25rem 0.5rem;
          border-radius: 12px;
          font-size: 0.75rem;
          font-weight: 500;
          color: white;
        }

        .type-badge {
          padding: 0.25rem 0.5rem;
          border-radius: 12px;
          font-size: 0.75rem;
          font-weight: 500;
          background: #f3f4f6;
          color: #374151;
        }

        .action-buttons {
          display: flex;
          gap: 0.25rem;
        }

        .btn-action {
          padding: 0.25rem 0.5rem;
          border: none;
          border-radius: 4px;
          font-size: 0.75rem;
          cursor: pointer;
          transition: all 0.2s;
        }

        .btn-complete {
          background: #16a34a;
          color: white;
        }

        .btn-snooze {
          background: #f59e0b;
          color: white;
        }

        .btn-edit {
          background: #3b82f6;
          color: white;
        }

        .btn-delete {
          background: #dc2626;
          color: white;
        }

        .btn-view {
          background: #6b7280;
          color: white;
        }

        .modal-backdrop {
          position: fixed;
          top: 0;
          left: 0;
          width: 100vw;
          height: 100vh;
          background: rgba(0, 0, 0, 0.5);
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .modal-content {
          background: white;
          border-radius: 12px;
          width: 90%;
          max-width: 600px;
          max-height: 90vh;
          overflow-y: auto;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.15);
        }

        .modal-header {
          background: #16a34a;
          color: white;
          padding: 1rem 1.5rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-radius: 12px 12px 0 0;
        }

        .modal-body {
          padding: 1.5rem;
        }

        .pagination {
          display: flex;
          justify-content: center;
          align-items: center;
          margin-top: 2rem;
          gap: 0.5rem;
        }

        .loading-spinner {
          text-align: center;
          padding: 3rem;
        }

        .empty-state {
          text-align: center;
          padding: 3rem;
          color: #6b7280;
        }
      `}</style>

      <div className="reminders-container">
        <div className="container-fluid">
          {/* Page Header */}
          <div className="page-header">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <h1 className="page-title">⏰ Reminders</h1>
                <p className="text-muted">Manage follow-ups, tasks, and notifications</p>
              </div>
              <button 
                className="btn btn-success"
                onClick={handleAddReminder}
              >
                ➕ Add Reminder
              </button>
            </div>
          </div>

          {/* Statistics */}
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-number">{stats.total_reminders || 0}</span>
              <div className="stat-label">Total Reminders</div>
            </div>
            <div className="stat-card">
              <span className="stat-number">{stats.pending_reminders || 0}</span>
              <div className="stat-label">Pending</div>
            </div>
            <div className="stat-card">
              <span className="stat-number">{stats.overdue_reminders || 0}</span>
              <div className="stat-label">Overdue</div>
            </div>
            <div className="stat-card">
              <span className="stat-number">{stats.due_today || 0}</span>
              <div className="stat-label">Due Today</div>
            </div>
            <div className="stat-card">
              <span className="stat-number">{stats.due_this_week || 0}</span>
              <div className="stat-label">Due This Week</div>
            </div>
          </div>

          {/* Filters */}
          <div className="filters-section">
            <h5 className="mb-3">🔍 Filters</h5>
            <div className="filters-grid">
              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  className="form-control"
                  value={filters.status}
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                >
                  <option value="all">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="overdue">Overdue</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Customer</label>
                <select
                  className="form-control"
                  value={filters.customer_id}
                  onChange={(e) => handleFilterChange('customer_id', e.target.value)}
                >
                  <option value="">All Customers</option>
                  {customers.map(customer => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name} ({customer.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Type</label>
                <select
                  className="form-control"
                  value={filters.type}
                  onChange={(e) => handleFilterChange('type', e.target.value)}
                >
                  <option value="all">All Types</option>
                  {reminderTypes.map(type => (
                    <option key={type.value} value={type.value}>
                      {type.icon} {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Priority</label>
                <select
                  className="form-control"
                  value={filters.priority}
                  onChange={(e) => handleFilterChange('priority', e.target.value)}
                >
                  <option value="all">All Priorities</option>
                  {priorityLevels.map(priority => (
                    <option key={priority.value} value={priority.value}>
                      {priority.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Due From</label>
                <input
                  type="date"
                  className="form-control"
                  value={filters.due_date_from}
                  onChange={(e) => handleFilterChange('due_date_from', e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Due To</label>
                <input
                  type="date"
                  className="form-control"
                  value={filters.due_date_to}
                  onChange={(e) => handleFilterChange('due_date_to', e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Reminders Table */}
          {loading ? (
            <div className="loading-spinner">
              <div className="spinner-border text-success" />
              <p>Loading reminders...</p>
            </div>
          ) : reminders.length === 0 ? (
            <div className="empty-state">
              <h4>No reminders found</h4>
              <p>Create your first reminder to get started</p>
            </div>
          ) : (
            <div className="reminders-table">
              <table className="table table-hover">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Customer</th>
                    <th>Due Date</th>
                    <th>Status</th>
                    <th>Type</th>
                    <th>Priority</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reminders.map(reminder => (
                    <tr key={reminder.id} className="reminder-row">
                      <td>
                        <div className="fw-bold">{reminder.title}</div>
                        {reminder.description && (
                          <div className="text-muted small">
                            {reminder.description.length > 50 
                              ? reminder.description.substring(0, 50) + '...'
                              : reminder.description
                            }
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="fw-bold">{reminder.customer_name || 'Unknown'}</div>
                        <div className="text-muted small">{reminder.customer_phone}</div>
                      </td>
                      <td>
                        <div>{new Date(reminder.due_date).toLocaleDateString()}</div>
                        <div className="small">{new Date(reminder.due_date).toLocaleTimeString()}</div>
                      </td>
                      <td>
                        <span className={`urgency-badge ${getUrgencyClass(reminder)}`}>
                          {getUrgencyText(reminder)}
                        </span>
                      </td>
                      <td>
                        <span className="type-badge">
                          {reminderTypes.find(t => t.value === reminder.type)?.icon} {' '}
                          {reminderTypes.find(t => t.value === reminder.type)?.label || reminder.type}
                        </span>
                      </td>
                      <td>
                        <span 
                          className="priority-badge"
                          style={{ 
                            backgroundColor: priorityLevels.find(p => p.value === reminder.priority)?.color || '#6b7280'
                          }}
                        >
                          {priorityLevels.find(p => p.value === reminder.priority)?.label || reminder.priority}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button
                            className="btn-action btn-view"
                            onClick={() => handleViewReminder(reminder)}
                          >
                            👁️
                          </button>
                          {reminder.status === 'pending' && (
                            <>
                              <button
                                className="btn-action btn-complete"
                                onClick={() => handleCompleteReminder(reminder.id)}
                              >
                                ✅
                              </button>
                              <button
                                className="btn-action btn-snooze"
                                onClick={() => handleSnoozeReminder(reminder.id)}
                              >
                                😴
                              </button>
                              <button
                                className="btn-action btn-edit"
                                onClick={() => handleEditReminder(reminder)}
                              >
                                ✏️
                              </button>
                            </>
                          )}
                          <button
                            className="btn-action btn-delete"
                            onClick={() => handleDeleteReminder(reminder.id)}
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Pagination */}
              {pagination.total_pages > 1 && (
                <div className="pagination">
                  <button
                    className="btn btn-outline-secondary btn-sm"
                    disabled={pagination.current_page === 1}
                    onClick={() => handlePageChange(pagination.current_page - 1)}
                  >
                    Previous
                  </button>
                  
                  <span className="mx-3">
                    Page {pagination.current_page} of {pagination.total_pages}
                  </span>
                  
                  <button
                    className="btn btn-outline-secondary btn-sm"
                    disabled={pagination.current_page === pagination.total_pages}
                    onClick={() => handlePageChange(pagination.current_page + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal */}
        {showModal && (
          <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setShowModal(false)}>
            <div className="modal-content">
              <div className="modal-header">
                <h5>
                  {modalType === 'add' && '➕ Add Reminder'}
                  {modalType === 'edit' && '✏️ Edit Reminder'}
                  {modalType === 'view' && '👁️ View Reminder'}
                </h5>
                <button 
                  className="btn btn-link text-white p-0"
                  onClick={() => setShowModal(false)}
                >
                  ✕
                </button>
              </div>
              
              <div className="modal-body">
                {modalType === 'view' ? (
                  <div>
                    <div className="mb-3">
                      <strong>Title:</strong> {currentReminder?.title}
                    </div>
                    <div className="mb-3">
                      <strong>Customer:</strong> {currentReminder?.customer_name} ({currentReminder?.customer_phone})
                    </div>
                    <div className="mb-3">
                      <strong>Description:</strong> {currentReminder?.description || 'No description'}
                    </div>
                    <div className="mb-3">
                      <strong>Due Date:</strong> {new Date(currentReminder?.due_date).toLocaleString()}
                    </div>
                    <div className="mb-3">
                      <strong>Type:</strong> {reminderTypes.find(t => t.value === currentReminder?.type)?.label}
                    </div>
                    <div className="mb-3">
                      <strong>Priority:</strong> {priorityLevels.find(p => p.value === currentReminder?.priority)?.label}
                    </div>
                    <div className="mb-3">
                      <strong>Status:</strong> {currentReminder?.status}
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit}>
                    <div className="form-group">
                      <label className="form-label">Customer *</label>
                      <select
                        className="form-control"
                        value={formData.customer_id}
                        onChange={(e) => setFormData({...formData, customer_id: e.target.value})}
                        required
                      >
                        <option value="">Select Customer</option>
                        {customers.map(customer => (
                          <option key={customer.id} value={customer.id}>
                            {customer.name} ({customer.phone})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Title *</label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.title}
                        onChange={(e) => setFormData({...formData, title: e.target.value})}
                        required
                        placeholder="e.g. Follow up on proposal"
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Description</label>
                      <textarea
                        className="form-control"
                        rows="3"
                        value={formData.description}
                        onChange={(e) => setFormData({...formData, description: e.target.value})}
                        placeholder="Additional details about the reminder"
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Due Date & Time *</label>
                      <input
                        type="datetime-local"
                        className="form-control"
                        value={formData.due_date}
                        onChange={(e) => setFormData({...formData, due_date: e.target.value})}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Type</label>
                      <select
                        className="form-control"
                        value={formData.type}
                        onChange={(e) => setFormData({...formData, type: e.target.value})}
                      >
                        {reminderTypes.map(type => (
                          <option key={type.value} value={type.value}>
                            {type.icon} {type.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Priority</label>
                      <select
                        className="form-control"
                        value={formData.priority}
                        onChange={(e) => setFormData({...formData, priority: e.target.value})}
                      >
                        {priorityLevels.map(priority => (
                          <option key={priority.value} value={priority.value}>
                            {priority.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {modalType === 'edit' && (
                      <div className="form-group">
                        <label className="form-label">Status</label>
                        <select
                          className="form-control"
                          value={formData.status}
                          onChange={(e) => setFormData({...formData, status: e.target.value})}
                        >
                          <option value="pending">Pending</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>
                    )}

                    <div className="d-flex justify-content-end gap-2 mt-4">
                      <button 
                        type="button" 
                        className="btn btn-secondary"
                        onClick={() => setShowModal(false)}
                      >
                        Cancel
                      </button>
                      <button type="submit" className="btn btn-success">
                        {modalType === 'add' ? 'Create Reminder' : 'Update Reminder'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default Reminders;