import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useNavigate } from 'react-router-dom';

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
  const navigate = useNavigate();

  // Import Modal State
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importLabels, setImportLabels] = useState([]);
  const [importGroups, setImportGroups] = useState([]);
  const [importNewGroupName, setImportNewGroupName] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  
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
      toast.error("Failed to fetch customers.");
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
      toast.error("Failed to fetch labels.");
    }
  };

  const fetchGroups = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/customer-groups`);
      setGroups(response.data);
    } catch (error) {
      console.error("Error fetching groups:", error);
      toast.error("Failed to fetch groups.");
    }
  };

  const handleAddCustomer = () => {
    setFormData({ name: "", phone: "", email: "", address: "", notes: "", status: "active", labels: [], groups: [] });
    setCurrentCustomer(null);
    setModalType('add');
    setShowModal(true);
  };

  const handleEditCustomer = async (customer) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/customers/${customer.id}`);
      const fullCustomer = response.data;
      setFormData({ name: fullCustomer.name, phone: fullCustomer.phone, email: fullCustomer.email || "", address: fullCustomer.address || "", notes: fullCustomer.notes || "", status: fullCustomer.status, labels: fullCustomer.labels.map(l => l.id), groups: fullCustomer.groups.map(g => g.id) });
      setCurrentCustomer(fullCustomer);
      setModalType('edit');
      setShowModal(true);
    } catch (error) {
      console.error("Error fetching customer details:", error);
      toast.error("Failed to fetch customer details.");
    }
  };

  const handleViewCustomer = async (customer) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/customers/${customer.id}`);
      setCurrentCustomer(response.data);
      setModalType('view');
      setShowModal(true);
    } catch (error) {
      console.error("Error fetching customer details:", error);
      toast.error("Failed to fetch customer details.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (modalType === 'add') {
        await axios.post(`${API_BASE_URL}/api/customers`, formData);
        toast.success("Customer added successfully!");
      } else if (modalType === 'edit') {
        await axios.put(`${API_BASE_URL}/api/customers/${currentCustomer.id}`, formData);
        toast.success("Customer updated successfully!");
      }
      setShowModal(false);
      fetchCustomers();
    } catch (error) {
      console.error("Error saving customer:", error);
      toast.error(error.response?.data?.error || "Error saving customer");
    }
  };

  const handleDeleteCustomer = async (customerId) => {
    if (window.confirm("Are you sure you want to delete this customer?")) {
      try {
        await axios.delete(`${API_BASE_URL}/api/customers/${customerId}`);
        toast.success("Customer deleted successfully!");
        fetchCustomers();
      } catch (error) {
        console.error("Error deleting customer:", error);
        toast.error(error.response?.data?.error || "Error deleting customer");
      }
    }
  };

  const handleBulkMessage = () => {
    const customerIds = Array.from(selectedCustomers);
    navigate('/bulk-message', { state: { customerIds } });
  };

  const handleImportSubmit = async (e) => {
    e.preventDefault();
    if (!importFile) {
        toast.warn("Please select a CSV file to import.");
        return;
    }
    setIsImporting(true);
    const importFormData = new FormData();
    importFormData.append('csvfile', importFile);
    importFormData.append('labels', importLabels.join(','));
    importFormData.append('groups', importGroups.join(','));
    importFormData.append('new_group_name', importNewGroupName);

    try {
        const response = await axios.post(`${API_BASE_URL}/api/customers/import-csv`, importFormData, {
            headers: {
                'Content-Type': 'multipart/form-data'
            }
        });
        toast.success(response.data.message);
        setShowImportModal(false);
        fetchCustomers();
    } catch (error) {
        console.error("Error importing customers:", error);
        toast.error(error.response?.data?.message || "Failed to import customers.");
    } finally {
        setIsImporting(false);
    }
  };

  const handleDownloadSample = () => {
    const csvContent = "data:text/csv;charset=utf-8,name,phone,email\nJohn Doe,1234567890,john.doe@example.com\nJane Smith,0987654321,jane.smith@example.com";
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "sample_customers.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
    const statusStyles = { active: "bg-success", inactive: "bg-secondary", blocked: "bg-danger" };
    return `badge ${statusStyles[status] || 'bg-secondary'}`;
  };

  const formatPhoneNumber = (phone) => {
    if (phone && phone.length === 10) {
      return phone.replace(/(\d{3})(\d{3})(\d{4})/, '($1) $2-$3');
    }
    return phone;
  };

  return (
    <>
      <ToastContainer position="bottom-right" autoClose={5000} hideProgressBar={false} />
      <div className="customers-container">
        <div className="container-fluid">
          <div className="d-flex justify-content-end align-items-center mb-4 gap-2">
            {selectedCustomers.size > 0 && (
                <button className="btn btn-primary" onClick={handleBulkMessage}>
                    <i className="fa fa-comment-dots me-2"></i>
                    Bulk Message ({selectedCustomers.size})
                </button>
            )}
            <button className="btn btn-info" onClick={() => setShowImportModal(true)}>
                <i className="fa fa-upload me-2"></i>Import
            </button>
            <button className="btn btn-success" onClick={handleAddCustomer}>
              <i className="fa fa-plus me-2"></i>Add Customer
            </button>
          </div>

          <div className="filters-card">
            <div className="row g-2">
              <div className="col-md-3">
                <div className="input-group">
                   <span className="input-group-text bg-light"><i className="fa fa-search"></i></span>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Search customers..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </div>
              <div className="col-md-2">
                <select 
                  className="form-select"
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
                  className="form-select"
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
                  className="form-select"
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
                <div className="input-group">
                  <select 
                    className="form-select"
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
                    <i className={`fa ${sortOrder === 'ASC' ? 'fa-arrow-up' : 'fa-arrow-down'}`}></i>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="customers-card">
            <div className="table-header">
              <div className="d-flex justify-content-between align-items-center">
                <span><i className="fa fa-users me-2"></i>Customers ({totalCustomers})</span>
                {selectedCustomers.size > 0 && (
                  <span className="badge bg-light text-dark">{selectedCustomers.size} selected</span>
                )}
              </div>
            </div>

            {loading ? (
              <div className="loading-spinner">
                <div className="spinner-border text-success" />
                <p className="mt-2">Loading customers...</p>
              </div>
            ) : customers.length === 0 ? (
              <div className="empty-state">
                <h4>No customers found</h4>
                <p>Add your first customer to get started.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="customers-table">
                  <thead>
                    <tr style={{ background: '#f8f9fa' }}>
                      <th className="table-cell" style={{width: '5%'}}>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={customers.length > 0 && selectedCustomers.size === customers.length}
                          onChange={toggleSelectAll}
                        />
                      </th>
                      <th className="table-cell">Customer</th>
                      <th className="table-cell">Phone</th>
                      <th className="table-cell">Status</th>
                      <th className="table-cell">Labels</th>
                      <th className="table-cell" style={{width: '20%'}}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map(customer => (
                      <tr key={customer.id} className="table-row">
                        <td className="table-cell">
                          <input
                            type="checkbox"
                            className="form-check-input"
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
                              <div className="fw-bold">{customer.name}</div>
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
                          {customer.labels && customer.labels.map((label) => (
                            <span key={label.id} className="label-tag" style={{ background: `${label.color}20`, color: label.color }}>
                              {label.name}
                            </span>
                          ))}
                        </td>
                        <td className="table-cell">
                          <button
                            className="btn-action btn-primary"
                            onClick={() => handleViewCustomer(customer)}
                          >
                            <i className="fa fa-eye me-1"></i> View
                          </button>
                          <button
                            className="btn-action btn-success"
                            onClick={() => handleEditCustomer(customer)}
                          >
                            <i className="fa fa-edit me-1"></i> Edit
                          </button>
                          <button
                            className="btn-action btn-danger"
                            onClick={() => handleDeleteCustomer(customer.id)}
                          >
                            <i className="fa fa-trash me-1"></i> Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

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

        {showModal && (
          <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setShowModal(false)}>
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  {modalType === 'add' && <><i className="fa fa-plus me-2"></i> Add Customer</>}
                  {modalType === 'edit' && <><i className="fa fa-edit me-2"></i> Edit Customer</>}
                  {modalType === 'view' && <><i className="fa fa-eye me-2"></i> Customer Details</>}
                </h5>
                <button 
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setShowModal(false)}
                ></button>
              </div>
              
              <div className="modal-body">
                {modalType === 'view' ? (
                  currentCustomer && (
                    <div>
                      <div className="row mb-3">
                        <div className="col-md-6"><strong>Name:</strong> {currentCustomer.name}</div>
                        <div className="col-md-6"><strong>Phone:</strong> {formatPhoneNumber(currentCustomer.phone)}</div>
                      </div>
                      {currentCustomer.email && <div className="mb-3"><strong>Email:</strong> {currentCustomer.email}</div>}
                      {currentCustomer.address && <div className="mb-3"><strong>Address:</strong> {currentCustomer.address}</div>}
                      <div className="mb-3"><strong>Status:</strong> <span className={`ms-2 ${getStatusBadge(currentCustomer.status)}`}>{currentCustomer.status}</span></div>
                      
                      {currentCustomer.labels?.length > 0 && (
                        <div className="mb-3">
                          <strong>Labels:</strong>
                          <div className="mt-2 d-flex flex-wrap gap-2">
                            {currentCustomer.labels.map(label => (
                              <span key={label.id} className="label-tag" style={{ background: `${label.color}20`, color: label.color }}>{label.name}</span>
                            ))}
                          </div>
                        </div>
                      )}

                      {currentCustomer.notes && (
                        <div className="mb-3">
                          <strong>Notes:</strong>
                          <p className="mt-1 bg-light p-2 rounded">{currentCustomer.notes}</p>
                        </div>
                      )}

                      {currentCustomer.reminders?.length > 0 && (
                        <div className="mb-3">
                            <strong>Pending Reminders:</strong>
                            <ul className="list-group mt-2">
                                {currentCustomer.reminders.map(r => (
                                    <li key={r.id} className="list-group-item">
                                        <div className="d-flex justify-content-between">
                                            <span>{r.title}</span>
                                            <small>{new Date(r.reminder_date).toLocaleString()}</small>
                                        </div>
                                        <p className="mb-0 text-muted"><small>{r.notes}</small></p>
                                    </li>
                                ))}
                            </ul>
                        </div>
                      )}

                      {currentCustomer.messages?.length > 0 && (
                        <div className="mb-3">
                            <strong>Recent Messages:</strong>
                            <ul className="list-group mt-2">
                                {currentCustomer.messages.map(m => (
                                    <li key={m.id} className="list-group-item">
                                        <p className="mb-1">{m.content}</p>
                                        <small className="text-muted">{m.status} - {new Date(m.sent_at).toLocaleString()}</small>
                                    </li>
                                ))}
                            </ul>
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
                          <input type="text" className="form-control" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} required />
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div className="form-group">
                          <label className="form-label">Phone *</label>
                          <input type="tel" className="form-control" value={formData.phone} onChange={(e) => setFormData({...formData, phone: e.target.value})} required />
                        </div>
                      </div>
                    </div>
                    
                    <div className="row">
                      <div className="col-md-6">
                        <div className="form-group">
                          <label className="form-label">Email</label>
                          <input type="email" className="form-control" value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} />
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div className="form-group">
                          <label className="form-label">Status</label>
                          <select className="form-select" value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})}>
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                            <option value="blocked">Blocked</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Address</label>
                      <textarea className="form-control" rows="2" value={formData.address} onChange={(e) => setFormData({...formData, address: e.target.value})} />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Notes</label>
                      <textarea className="form-control" rows="3" value={formData.notes} onChange={(e) => setFormData({...formData, notes: e.target.value})} />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Labels</label>
                      <div className="checkbox-group">
                        {labels.map(label => (
                          <div key={label.id} className={`checkbox-item ${formData.labels.includes(label.id) ? 'selected' : ''}`} onClick={() => {
                              const newLabels = formData.labels.includes(label.id) ? formData.labels.filter(id => id !== label.id) : [...formData.labels, label.id];
                              setFormData({...formData, labels: newLabels});
                            }}>
                            <input type="checkbox" checked={formData.labels.includes(label.id)} readOnly className="form-check-input me-2" />
                            <span style={{ color: label.color }}>{label.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Groups</label>
                      <div className="checkbox-group">
                        {groups.filter(g => g.name !== 'All Customers').map(group => (
                          <div key={group.id} className={`checkbox-item ${formData.groups.includes(group.id) ? 'selected' : ''}`} onClick={() => {
                              const newGroups = formData.groups.includes(group.id) ? formData.groups.filter(id => id !== group.id) : [...formData.groups, group.id];
                              setFormData({...formData, groups: newGroups});
                            }}>
                            <input type="checkbox" checked={formData.groups.includes(group.id)} readOnly className="form-check-input me-2" />
                            {group.name}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="d-flex justify-content-end gap-2 mt-4">
                      <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                      <button type="submit" className="btn btn-success">{modalType === 'add' ? 'Add Customer' : 'Update Customer'}</button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Import Modal */} 
        {showImportModal && (
            <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && !isImporting && setShowImportModal(false)}>
                <div className="modal-content">
                    <div className="modal-header">
                        <h5 className="modal-title"><i className="fa fa-upload me-2"></i>Import Customers from CSV</h5>
                        <button type="button" className="btn-close btn-close-white" onClick={() => !isImporting && setShowImportModal(false)}></button>
                    </div>
                    <form onSubmit={handleImportSubmit}>
                        <div className="modal-body">
                            <div className="form-group">
                                <label className="form-label">CSV File *</label>
                                <p className="form-text text-muted small">CSV must contain a 'phone' column. 'name' and 'email' are optional.</p>
                                <input type="file" className="form-control" accept=".csv" onChange={(e) => setImportFile(e.target.files[0])} required />
                                <button type="button" className="btn btn-link btn-sm p-0" onClick={handleDownloadSample}>Download Sample CSV</button>
                            </div>

                            <div className="form-group">
                                <label className="form-label">Apply Labels (Optional)</label>
                                <div className="checkbox-group">
                                    {labels.map(label => (
                                        <div key={label.id} className={`checkbox-item ${importLabels.includes(label.id) ? 'selected' : ''}`} onClick={() => {
                                            const newLabels = importLabels.includes(label.id) ? importLabels.filter(id => id !== label.id) : [...importLabels, label.id];
                                            setImportLabels(newLabels);
                                        }}>
                                            <input type="checkbox" checked={importLabels.includes(label.id)} readOnly className="form-check-input me-2" />
                                            <span style={{ color: label.color }}>{label.name}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="form-group">
                                <label className="form-label">Add to Existing Groups (Optional)</label>
                                <div className="checkbox-group">
                                    {groups.filter(g => g.name !== 'All Customers').map(group => (
                                        <div key={group.id} className={`checkbox-item ${importGroups.includes(group.id) ? 'selected' : ''}`} onClick={() => {
                                            const newGroups = importGroups.includes(group.id) ? importGroups.filter(id => id !== group.id) : [...importGroups, group.id];
                                            setImportGroups(newGroups);
                                        }}>
                                            <input type="checkbox" checked={importGroups.includes(group.id)} readOnly className="form-check-input me-2" />
                                            {group.name}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="form-group">
                                <label className="form-label">Add to a New Group (Optional)</label>
                                <input type="text" className="form-control" placeholder="Enter new group name..." value={importNewGroupName} onChange={(e) => setImportNewGroupName(e.target.value)} />
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="btn btn-secondary" onClick={() => setShowImportModal(false)} disabled={isImporting}>Cancel</button>
                            <button type="submit" className="btn btn-primary" disabled={isImporting}>
                                {isImporting ? <><span className="spinner-border spinner-border-sm me-2"></span>Importing...</> : 'Start Import'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        )}
      </div>
    </>
  );
};

export default Customers;