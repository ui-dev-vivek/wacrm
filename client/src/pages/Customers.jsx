import axios from "axios";
import { useCallback, useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const Customers = () => {
  const [customers, setCustomers] = useState([]);
  const [labels, setLabels] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCustomers, setSelectedCustomers] = useState(new Set());
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('add'); // add, edit, view
  const [currentCustomer, setCurrentCustomer] = useState(null);
  
  // Filters and search
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [labelFilter, setLabelFilter] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortOrder, setSortOrder] = useState("DESC");
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCustomers, setTotalCustomers] = useState(0);
  const [customersPerPage] = useState(20);

  // Form data for add/edit modal
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    notes: "",
    status: "active",
    labels: [],
    groups: []
  });

  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage,
        limit: customersPerPage,
        search: searchTerm,
        status: statusFilter,
        label: labelFilter,
        group: groupFilter,
        sortBy: sortBy,
        sortOrder: sortOrder
      });

      const response = await axios.get(`${API_BASE_URL}/api/customers?${params}`);
      setCustomers(response.data.customers);
      setCurrentPage(response.data.pagination.page);
      setTotalPages(response.data.pagination.totalPages);
      setTotalCustomers(response.data.pagination.total);
    } catch (error) {
      console.error("Error fetching customers:", error);
    } finally {
      setLoading(false);
    }
  }, [currentPage, customersPerPage, searchTerm, statusFilter, labelFilter, groupFilter, sortBy, sortOrder]);

  useEffect(() => {
    fetchLabels();
    fetchGroups();
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const fetchLabels = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/labels`);
      setLabels(response.data);
    } catch (error) {
      console.error("Error fetching labels:", error);
    }
  };

  const fetchGroups = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/customer-groups`);
      setGroups(response.data);
    } catch (error) {
      console.error("Error fetching groups:", error);
    }
  };

  const handleAddCustomer = () => {
    setFormData({
      name: "",
      phone: "",
      email: "",
      address: "",
      notes: "",
      status: "active",
      labels: [],
      groups: []
    });
    setCurrentCustomer(null);
    setModalType('add');
    setShowModal(true);
  };

  const handleEditCustomer = async (customer) => {
    try {
      // Fetch full customer details
      const response = await axios.get(`${API_BASE_URL}/api/customers/${customer.id}`);
      const fullCustomer = response.data;
      
      setFormData({
        name: fullCustomer.name,
        phone: fullCustomer.phone,
        email: fullCustomer.email || "",
        address: fullCustomer.address || "",
        notes: fullCustomer.notes || "",
        status: fullCustomer.status,
        labels: fullCustomer.labels.map(l => l.id),
        groups: fullCustomer.groups.map(g => g.id)
      });
      setCurrentCustomer(fullCustomer);
      setModalType('edit');
      setShowModal(true);
    } catch (error) {
      console.error("Error fetching customer details:", error);
    }
  };

  const handleViewCustomer = async (customer) => {
    try {
      // Fetch full customer details
      const response = await axios.get(`${API_BASE_URL}/api/customers/${customer.id}`);
      setCurrentCustomer(response.data);
      setModalType('view');
      setShowModal(true);
    } catch (error) {
      console.error("Error fetching customer details:", error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      if (modalType === 'add') {
        await axios.post(`${API_BASE_URL}/api/customers`, formData);
      } else if (modalType === 'edit') {
        await axios.put(`${API_BASE_URL}/api/customers/${currentCustomer.id}`, formData);
      }
      
      setShowModal(false);
      fetchCustomers();
    } catch (error) {
      console.error("Error saving customer:", error);
      alert("Error saving customer: " + (error.response?.data?.error || error.message));
    }
  };

  const handleDeleteCustomer = async (customerId) => {
    if (window.confirm("Are you sure you want to delete this customer?")) {
      try {
        await axios.delete(`${API_BASE_URL}/api/customers/${customerId}`);
        fetchCustomers();
      } catch (error) {
        console.error("Error deleting customer:", error);
        alert("Error deleting customer: " + (error.response?.data?.error || error.message));
      }
    }
  };

  const toggleSelectCustomer = (customerId) => {
    const newSelected = new Set(selectedCustomers);
    if (newSelected.has(customerId)) {
      newSelected.delete(customerId);
    } else {
      newSelected.add(customerId);
    }
    setSelectedCustomers(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedCustomers.size === customers.length) {
      setSelectedCustomers(new Set());
    } else {
      setSelectedCustomers(new Set(customers.map(c => c.id)));
    }
  };

  const getStatusBadge = (status) => {
    const statusStyles = {
      active: "bg-success",
      inactive: "bg-secondary",
      blocked: "bg-danger"
    };
    return `badge ${statusStyles[status] || 'bg-secondary'}`;
  };

  const formatPhoneNumber = (phone) => {
    if (phone.length === 10) {
      return phone.replace(/(\d{3})(\d{3})(\d{4})/, '($1) $2-$3');
    }
    return phone;
  };

  return (
    <>
      <style>{`
        .customers-container {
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

        .filters-card {
          background: white;
          border-radius: 12px;
          padding: 1.5rem;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
          margin-bottom: 2rem;
        }

        .customers-card {
          background: white;
          border-radius: 12px;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
          overflow: hidden;
        }

        .table-header {
          background: linear-gradient(135deg, #16a34a 0%, #22c55e 100%);
          color: white;
          padding: 1rem 1.5rem;
        }

        .customers-table {
          width: 100%;
          border-collapse: collapse;
        }

        .table-row {
          border-bottom: 1px solid #f3f4f6;
          transition: background-color 0.2s;
        }

        .table-row:hover {
          background: #f8fffe;
        }

        .table-cell {
          padding: 1rem;
          vertical-align: middle;
        }

        .customer-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: linear-gradient(135deg, #16a34a 0%, #22c55e 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-weight: 600;
          margin-right: 0.75rem;
        }

        .label-tag {
          display: inline-block;
          padding: 0.25rem 0.5rem;
          border-radius: 12px;
          font-size: 0.75rem;
          font-weight: 500;
          margin-right: 0.25rem;
          margin-bottom: 0.25rem;
        }

        .btn-action {
          padding: 0.25rem 0.5rem;
          border: none;
          border-radius: 4px;
          font-size: 0.875rem;
          margin-right: 0.25rem;
          cursor: pointer;
          transition: all 0.2s;
        }

        .btn-primary {
          background: #3b82f6;
          color: white;
        }

        .btn-primary:hover {
          background: #2563eb;
        }

        .btn-success {
          background: #16a34a;
          color: white;
        }

        .btn-success:hover {
          background: #15803d;
        }

        .btn-danger {
          background: #dc2626;
          color: white;
        }

        .btn-danger:hover {
          background: #b91c1c;
        }

        .pagination {
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 1rem;
          gap: 0.5rem;
        }

        .page-btn {
          padding: 0.5rem 0.75rem;
          border: 1px solid #d1d5db;
          background: white;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .page-btn:hover {
          background: #f3f4f6;
        }

        .page-btn.active {
          background: #16a34a;
          color: white;
          border-color: #16a34a;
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
        }

        .modal-body {
          padding: 1.5rem;
        }

        .form-group {
          margin-bottom: 1rem;
        }

        .form-label {
          display: block;
          margin-bottom: 0.5rem;
          font-weight: 500;
          color: #374151;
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

        .checkbox-group {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
        }

        .checkbox-item {
          display: flex;
          align-items: center;
          padding: 0.5rem;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .checkbox-item:hover {
          background: #f3f4f6;
        }

        .checkbox-item.selected {
          background: #dcfce7;
          border-color: #16a34a;
        }

        .loading-spinner {
          text-align: center;
          padding: 2rem;
        }

        .empty-state {
          text-align: center;
          padding: 3rem;
          color: #6b7280;
        }
      `}</style>

      <div className="customers-container">
        <div className="container-fluid">
          {/* Page Header */}
        <div className="text-end">  <button 
                className="btn btn-success"
                onClick={handleAddCustomer}
              >
                ➕ Add Customer
              </button></div>

          {/* Filters */}
          <div className="filters-card">
            <div className="row">
              <div className="col-md-3">
                <input
                  type="text"
                  className="form-control"
                  placeholder="🔍 Search customers..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="col-md-2">
                <select 
                  className="form-control"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">All Status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="blocked">Blocked</option>
                </select>
              </div>
              <div className="col-md-2">
                <select 
                  className="form-control"
                  value={labelFilter}
                  onChange={(e) => setLabelFilter(e.target.value)}
                >
                  <option value="">All Labels</option>
                  {labels.map(label => (
                    <option key={label.id} value={label.name}>{label.name}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-2">
                <select 
                  className="form-control"
                  value={groupFilter}
                  onChange={(e) => setGroupFilter(e.target.value)}
                >
                  <option value="">All Groups</option>
                  {groups.map(group => (
                    <option key={group.id} value={group.name}>{group.name}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-3">
                <div className="d-flex gap-2">
                  <select 
                    className="form-control"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="created_at">Created Date</option>
                    <option value="name">Name</option>
                    <option value="phone">Phone</option>
                    <option value="status">Status</option>
                  </select>
                  <button
                    className="btn btn-outline-secondary"
                    onClick={() => setSortOrder(sortOrder === 'ASC' ? 'DESC' : 'ASC')}
                  >
                    {sortOrder === 'ASC' ? '↑' : '↓'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Customers Table */}
          <div className="customers-card">
            <div className="table-header">
              <div className="d-flex justify-content-between align-items-center">
                <span>📋 Customers ({totalCustomers})</span>
                {selectedCustomers.size > 0 && (
                  <span>{selectedCustomers.size} selected</span>
                )}
              </div>
            </div>

            {loading ? (
              <div className="loading-spinner">
                <div className="spinner-border text-success" />
                <p>Loading customers...</p>
              </div>
            ) : customers.length === 0 ? (
              <div className="empty-state">
                <h4>No customers found</h4>
                <p>Add your first customer to get started</p>
              </div>
            ) : (
              <table className="customers-table">
                <thead>
                  <tr style={{ background: '#f8f9fa' }}>
                    <th className="table-cell">
                      <input
                        type="checkbox"
                        checked={selectedCustomers.size === customers.length}
                        onChange={toggleSelectAll}
                      />
                    </th>
                    <th className="table-cell">Customer</th>
                    <th className="table-cell">Phone</th>
                    <th className="table-cell">Status</th>
                    <th className="table-cell">Labels</th>
                    <th className="table-cell">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map(customer => (
                    <tr key={customer.id} className="table-row">
                      <td className="table-cell">
                        <input
                          type="checkbox"
                          checked={selectedCustomers.has(customer.id)}
                          onChange={() => toggleSelectCustomer(customer.id)}
                        />
                      </td>
                      <td className="table-cell">
                        <div className="d-flex align-items-center">
                          <div className="customer-avatar">
                            {customer.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="fw-medium">{customer.name}</div>
                            {customer.email && (
                              <small className="text-muted">{customer.email}</small>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="table-cell">
                        {formatPhoneNumber(customer.phone)}
                      </td>
                      <td className="table-cell">
                        <span className={getStatusBadge(customer.status)}>
                          {customer.status}
                        </span>
                      </td>
                      <td className="table-cell">
                        {customer.labels && customer.labels.split(',').filter(Boolean).map((label, index) => (
                          <span key={index} className="label-tag" style={{ background: '#e0e7ff', color: '#3730a3' }}>
                            {label}
                          </span>
                        ))}
                      </td>
                      <td className="table-cell">
                        <button
                          className="btn-action btn-primary"
                          onClick={() => handleViewCustomer(customer)}
                        >
                          👁️ View
                        </button>
                        <button
                          className="btn-action btn-success"
                          onClick={() => handleEditCustomer(customer)}
                        >
                          ✏️ Edit
                        </button>
                        <button
                          className="btn-action btn-danger"
                          onClick={() => handleDeleteCustomer(customer.id)}
                        >
                          🗑️ Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="pagination">
                <button 
                  className="page-btn"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(1)}
                >
                  First
                </button>
                <button 
                  className="page-btn"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(currentPage - 1)}
                >
                  Previous
                </button>
                
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const page = Math.max(1, Math.min(totalPages - 4, currentPage - 2)) + i;
                  return (
                    <button
                      key={page}
                      className={`page-btn ${currentPage === page ? 'active' : ''}`}
                      onClick={() => setCurrentPage(page)}
                    >
                      {page}
                    </button>
                  );
                })}
                
                <button 
                  className="page-btn"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(currentPage + 1)}
                >
                  Next
                </button>
                <button 
                  className="page-btn"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                >
                  Last
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Modal */}
        {showModal && (
          <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setShowModal(false)}>
            <div className="modal-content">
              <div className="modal-header">
                <h5>
                  {modalType === 'add' && '➕ Add Customer'}
                  {modalType === 'edit' && '✏️ Edit Customer'}
                  {modalType === 'view' && '👁️ Customer Details'}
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
                  currentCustomer && (
                    <div>
                      <div className="row mb-3">
                        <div className="col-md-6">
                          <strong>Name:</strong> {currentCustomer.name}
                        </div>
                        <div className="col-md-6">
                          <strong>Phone:</strong> {formatPhoneNumber(currentCustomer.phone)}
                        </div>
                      </div>
                      {currentCustomer.email && (
                        <div className="mb-3">
                          <strong>Email:</strong> {currentCustomer.email}
                        </div>
                      )}
                      {currentCustomer.address && (
                        <div className="mb-3">
                          <strong>Address:</strong> {currentCustomer.address}
                        </div>
                      )}
                      <div className="mb-3">
                        <strong>Status:</strong> 
                        <span className={`ms-2 ${getStatusBadge(currentCustomer.status)}`}>
                          {currentCustomer.status}
                        </span>
                      </div>
                      {currentCustomer.labels && currentCustomer.labels.length > 0 && (
                        <div className="mb-3">
                          <strong>Labels:</strong>
                          <div className="mt-2">
                            {currentCustomer.labels.map(label => (
                              <span 
                                key={label.id} 
                                className="label-tag me-2" 
                                style={{ background: label.color + '20', color: label.color }}
                              >
                                {label.name}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {currentCustomer.notes && (
                        <div className="mb-3">
                          <strong>Notes:</strong>
                          <p className="mt-1">{currentCustomer.notes}</p>
                        </div>
                      )}
                    </div>
                  )
                ) : (
                  <form onSubmit={handleSubmit}>
                    <div className="row">
                      <div className="col-md-6">
                        <div className="form-group">
                          <label className="form-label">Name *</label>
                          <input
                            type="text"
                            className="form-control"
                            value={formData.name}
                            onChange={(e) => setFormData({...formData, name: e.target.value})}
                            required
                          />
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div className="form-group">
                          <label className="form-label">Phone *</label>
                          <input
                            type="tel"
                            className="form-control"
                            value={formData.phone}
                            onChange={(e) => setFormData({...formData, phone: e.target.value})}
                            required
                          />
                        </div>
                      </div>
                    </div>
                    
                    <div className="row">
                      <div className="col-md-6">
                        <div className="form-group">
                          <label className="form-label">Email</label>
                          <input
                            type="email"
                            className="form-control"
                            value={formData.email}
                            onChange={(e) => setFormData({...formData, email: e.target.value})}
                          />
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div className="form-group">
                          <label className="form-label">Status</label>
                          <select
                            className="form-control"
                            value={formData.status}
                            onChange={(e) => setFormData({...formData, status: e.target.value})}
                          >
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                            <option value="blocked">Blocked</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Address</label>
                      <textarea
                        className="form-control"
                        rows="2"
                        value={formData.address}
                        onChange={(e) => setFormData({...formData, address: e.target.value})}
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Notes</label>
                      <textarea
                        className="form-control"
                        rows="3"
                        value={formData.notes}
                        onChange={(e) => setFormData({...formData, notes: e.target.value})}
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Labels</label>
                      <div className="checkbox-group">
                        {labels.map(label => (
                          <div 
                            key={label.id}
                            className={`checkbox-item ${formData.labels.includes(label.id) ? 'selected' : ''}`}
                            onClick={() => {
                              const newLabels = formData.labels.includes(label.id)
                                ? formData.labels.filter(id => id !== label.id)
                                : [...formData.labels, label.id];
                              setFormData({...formData, labels: newLabels});
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={formData.labels.includes(label.id)}
                              onChange={() => {}} // Handled by div click
                              className="me-2"
                            />
                            <span style={{ color: label.color }}>{label.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Groups</label>
                      <div className="checkbox-group">
                        {groups.filter(g => g.name !== 'All Customers').map(group => (
                          <div 
                            key={group.id}
                            className={`checkbox-item ${formData.groups.includes(group.id) ? 'selected' : ''}`}
                            onClick={() => {
                              const newGroups = formData.groups.includes(group.id)
                                ? formData.groups.filter(id => id !== group.id)
                                : [...formData.groups, group.id];
                              setFormData({...formData, groups: newGroups});
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={formData.groups.includes(group.id)}
                              onChange={() => {}} // Handled by div click
                              className="me-2"
                            />
                            {group.name}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="d-flex justify-content-end gap-2 mt-4">
                      <button 
                        type="button" 
                        className="btn btn-secondary"
                        onClick={() => setShowModal(false)}
                      >
                        Cancel
                      </button>
                      <button type="submit" className="btn btn-success">
                        {modalType === 'add' ? 'Add Customer' : 'Update Customer'}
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

export default Customers;