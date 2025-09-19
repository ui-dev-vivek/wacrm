import axios from "axios";
import { useCallback, useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const Groups = () => {
  const [groups, setGroups] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('add'); // add, edit, members
  const [currentGroup, setCurrentGroup] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    type: "manual"
  });
  
  // For member management
  const [groupMembers, setGroupMembers] = useState([]);
  const [availableCustomers, setAvailableCustomers] = useState([]);
  const [selectedCustomers, setSelectedCustomers] = useState([]);

  const fetchGroups = useCallback(async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_BASE_URL}/api/customer-groups`);
      setGroups(response.data);
    } catch (error) {
      console.error("Error fetching groups:", error);
    } finally {
      setLoading(false);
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
    fetchGroups();
    fetchCustomers();
  }, [fetchGroups, fetchCustomers]);

  const handleAddGroup = () => {
    setFormData({
      name: "",
      description: "",
      type: "manual"
    });
    setCurrentGroup(null);
    setModalType('add');
    setShowModal(true);
  };

  const handleEditGroup = (group) => {
    setFormData({
      name: group.name,
      description: group.description || "",
      type: group.type
    });
    setCurrentGroup(group);
    setModalType('edit');
    setShowModal(true);
  };

  const handleManageMembers = async (group) => {
    setCurrentGroup(group);
    setModalType('members');
    
    try {
      // Fetch current members
      const membersResponse = await axios.get(`${API_BASE_URL}/api/customer-groups/${group.id}/members`);
      setGroupMembers(membersResponse.data);
      
      // Filter available customers (not in this group)
      const memberIds = membersResponse.data.map(member => member.id);
      const available = customers.filter(customer => !memberIds.includes(customer.id));
      setAvailableCustomers(available);
      
      setShowModal(true);
    } catch (error) {
      console.error("Error fetching group members:", error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      if (modalType === 'add') {
        await axios.post(`${API_BASE_URL}/api/customer-groups`, formData);
      } else if (modalType === 'edit') {
        await axios.put(`${API_BASE_URL}/api/customer-groups/${currentGroup.id}`, formData);
      }
      
      setShowModal(false);
      fetchGroups();
    } catch (error) {
      console.error("Error saving group:", error);
      alert("Error saving group: " + (error.response?.data?.error || error.message));
    }
  };

  const handleDeleteGroup = async (groupId) => {
    if (window.confirm("Are you sure you want to delete this group? This will remove all members.")) {
      try {
        await axios.delete(`${API_BASE_URL}/api/customer-groups/${groupId}`);
        fetchGroups();
      } catch (error) {
        console.error("Error deleting group:", error);
        alert("Error deleting group: " + (error.response?.data?.error || error.message));
      }
    }
  };

  const handleAddMembers = async () => {
    if (selectedCustomers.length === 0) return;
    
    try {
      await axios.post(`${API_BASE_URL}/api/customer-groups/${currentGroup.id}/members`, {
        customer_ids: selectedCustomers
      });
      
      // Refresh member list
      await handleManageMembers(currentGroup);
      setSelectedCustomers([]);
    } catch (error) {
      console.error("Error adding members:", error);
      alert("Error adding members: " + (error.response?.data?.error || error.message));
    }
  };

  const handleRemoveMember = async (customerId) => {
    if (window.confirm("Remove this customer from the group?")) {
      try {
        await axios.delete(`${API_BASE_URL}/api/customer-groups/${currentGroup.id}/members/${customerId}`);
        
        // Refresh member list
        await handleManageMembers(currentGroup);
        fetchGroups(); // Refresh group counts
      } catch (error) {
        console.error("Error removing member:", error);
        alert("Error removing member: " + (error.response?.data?.error || error.message));
      }
    }
  };

  const getGroupTypeIcon = (type) => {
    switch (type) {
      case 'system': return '⚙️';
      case 'automatic': return '🤖';
      default: return '👥';
    }
  };

  const getGroupTypeColor = (type) => {
    switch (type) {
      case 'system': return '#6b7280';
      case 'automatic': return '#3b82f6';
      default: return '#16a34a';
    }
  };

  return (
    <>
      <style>{`
        .groups-container {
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

        .groups-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
          gap: 1.5rem;
        }

        .group-card {
          background: white;
          border-radius: 12px;
          padding: 1.5rem;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
          transition: transform 0.2s, box-shadow 0.2s;
        }

        .group-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.12);
        }

        .group-header {
          display: flex;
          align-items: center;
          margin-bottom: 1rem;
        }

        .group-icon {
          font-size: 1.5rem;
          margin-right: 0.75rem;
        }

        .group-info {
          flex: 1;
        }

        .group-name {
          font-size: 1.1rem;
          font-weight: 600;
          color: #1f2937;
          margin-bottom: 0.25rem;
        }

        .group-type {
          font-size: 0.75rem;
          font-weight: 500;
          padding: 0.25rem 0.5rem;
          border-radius: 12px;
          color: white;
          text-transform: uppercase;
        }

        .group-count {
          background: #f3f4f6;
          color: #6b7280;
          padding: 0.25rem 0.75rem;
          border-radius: 20px;
          font-size: 0.875rem;
          font-weight: 500;
        }

        .group-description {
          color: #6b7280;
          font-size: 0.875rem;
          margin-bottom: 1rem;
          line-height: 1.4;
        }

        .group-actions {
          display: flex;
          gap: 0.5rem;
          flex-wrap: wrap;
        }

        .btn-action {
          padding: 0.375rem 0.75rem;
          border: none;
          border-radius: 6px;
          font-size: 0.75rem;
          cursor: pointer;
          transition: all 0.2s;
          font-weight: 500;
        }

        .btn-members {
          background: #3b82f6;
          color: white;
        }

        .btn-members:hover {
          background: #2563eb;
        }

        .btn-edit {
          background: #f59e0b;
          color: white;
        }

        .btn-edit:hover {
          background: #d97706;
        }

        .btn-delete {
          background: #dc2626;
          color: white;
        }

        .btn-delete:hover {
          background: #b91c1c;
        }

        .btn-delete:disabled {
          background: #9ca3af;
          cursor: not-allowed;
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

        .members-section {
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 1rem;
          margin-bottom: 1rem;
        }

        .section-title {
          font-weight: 600;
          margin-bottom: 0.75rem;
          color: #374151;
        }

        .member-list {
          max-height: 200px;
          overflow-y: auto;
        }

        .member-item {
          display: flex;
          justify-content: between;
          align-items: center;
          padding: 0.5rem;
          border-bottom: 1px solid #f3f4f6;
        }

        .member-info {
          flex: 1;
        }

        .member-name {
          font-weight: 500;
          color: #1f2937;
        }

        .member-phone {
          font-size: 0.75rem;
          color: #6b7280;
        }

        .customer-checkbox {
          margin-right: 0.5rem;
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

        .add-group-card {
          background: linear-gradient(135deg, #16a34a 0%, #22c55e 100%);
          color: white;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: transform 0.2s;
          min-height: 200px;
        }

        .add-group-card:hover {
          transform: translateY(-2px);
        }

        .add-icon {
          font-size: 2rem;
          margin-bottom: 0.5rem;
        }
      `}</style>

      <div className="groups-container">
        <div className="container-fluid">
          {/* Page Header */}
          <div className="page-header">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <h1 className="page-title">👥 Customer Groups</h1>
                <p className="text-muted">Organize customers into groups for bulk operations</p>
              </div>
              <button 
                className="btn btn-success"
                onClick={handleAddGroup}
              >
                ➕ Create Group
              </button>
            </div>
          </div>

          {/* Groups Grid */}
          {loading ? (
            <div className="loading-spinner">
              <div className="spinner-border text-success" />
              <p>Loading groups...</p>
            </div>
          ) : (
            <div className="groups-grid">
              {/* Add Group Card */}
              <div className="group-card add-group-card" onClick={handleAddGroup}>
                <div className="add-icon">➕</div>
                <div>Create New Group</div>
              </div>

              {/* Existing Groups */}
              {groups.map(group => (
                <div key={group.id} className="group-card">
                  <div className="group-header">
                    <div className="group-icon">
                      {getGroupTypeIcon(group.type)}
                    </div>
                    <div className="group-info">
                      <div className="group-name">{group.name}</div>
                      <div 
                        className="group-type"
                        style={{ backgroundColor: getGroupTypeColor(group.type) }}
                      >
                        {group.type}
                      </div>
                    </div>
                    <div className="group-count">
                      {group.member_count} member{group.member_count !== 1 ? 's' : ''}
                    </div>
                  </div>
                  
                  {group.description && (
                    <div className="group-description">
                      {group.description}
                    </div>
                  )}
                  
                  <div className="group-actions">
                    <button
                      className="btn-action btn-members"
                      onClick={() => handleManageMembers(group)}
                    >
                      👥 Members
                    </button>
                    
                    {group.type !== 'system' && (
                      <>
                        <button
                          className="btn-action btn-edit"
                          onClick={() => handleEditGroup(group)}
                        >
                          ✏️ Edit
                        </button>
                        <button
                          className="btn-action btn-delete"
                          onClick={() => handleDeleteGroup(group.id)}
                        >
                          🗑️ Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}

              {groups.length === 0 && (
                <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
                  <h4>No groups created yet</h4>
                  <p>Create your first group to organize customers</p>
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
                  {modalType === 'add' && '➕ Create Group'}
                  {modalType === 'edit' && '✏️ Edit Group'}
                  {modalType === 'members' && `👥 Manage Members - ${currentGroup?.name}`}
                </h5>
                <button 
                  className="btn btn-link text-white p-0"
                  onClick={() => setShowModal(false)}
                >
                  ✕
                </button>
              </div>
              
              <div className="modal-body">
                {modalType === 'members' ? (
                  <div>
                    {/* Current Members */}
                    <div className="members-section">
                      <div className="section-title">
                        Current Members ({groupMembers.length})
                      </div>
                      
                      {groupMembers.length === 0 ? (
                        <p className="text-muted">No members in this group</p>
                      ) : (
                        <div className="member-list">
                          {groupMembers.map(member => (
                            <div key={member.id} className="member-item">
                              <div className="member-info">
                                <div className="member-name">{member.name}</div>
                                <div className="member-phone">{member.phone}</div>
                              </div>
                              {currentGroup?.type !== 'system' && (
                                <button
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => handleRemoveMember(member.id)}
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Add Members */}
                    {currentGroup?.type !== 'system' && availableCustomers.length > 0 && (
                      <div className="members-section">
                        <div className="section-title">
                          Add Members ({availableCustomers.length} available)
                        </div>
                        
                        <div className="member-list">
                          {availableCustomers.map(customer => (
                            <div key={customer.id} className="member-item">
                              <input
                                type="checkbox"
                                className="customer-checkbox"
                                checked={selectedCustomers.includes(customer.id)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedCustomers([...selectedCustomers, customer.id]);
                                  } else {
                                    setSelectedCustomers(selectedCustomers.filter(id => id !== customer.id));
                                  }
                                }}
                              />
                              <div className="member-info">
                                <div className="member-name">{customer.name}</div>
                                <div className="member-phone">{customer.phone}</div>
                              </div>
                            </div>
                          ))}
                        </div>

                        {selectedCustomers.length > 0 && (
                          <button
                            className="btn btn-success mt-2"
                            onClick={handleAddMembers}
                          >
                            Add {selectedCustomers.length} Member{selectedCustomers.length !== 1 ? 's' : ''}
                          </button>
                        )}
                      </div>
                    )}

                    {availableCustomers.length === 0 && currentGroup?.type !== 'system' && (
                      <p className="text-muted">All customers are already in this group</p>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleSubmit}>
                    <div className="form-group">
                      <label className="form-label">Group Name *</label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.name}
                        onChange={(e) => setFormData({...formData, name: e.target.value})}
                        required
                        placeholder="e.g. Premium Customers"
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Group Type</label>
                      <select
                        className="form-control"
                        value={formData.type}
                        onChange={(e) => setFormData({...formData, type: e.target.value})}
                        disabled={modalType === 'edit' && currentGroup?.type === 'system'}
                      >
                        <option value="manual">Manual - Manually managed</option>
                        <option value="automatic">Automatic - Rule-based</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Description</label>
                      <textarea
                        className="form-control"
                        rows="3"
                        value={formData.description}
                        onChange={(e) => setFormData({...formData, description: e.target.value})}
                        placeholder="Optional description for this group"
                      />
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
                        {modalType === 'add' ? 'Create Group' : 'Update Group'}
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

export default Groups;