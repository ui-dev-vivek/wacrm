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
        largestGroup
      });
    } catch (error) {
      console.error("❌ Error fetching groups:", error);
      console.error("Error details:", error.response?.data || error.message);
      setWhatsappStatus("error");
    } finally {
      setLoading(false);
    }
  };

  const extractMembers = async (groupId, groupName) => {
    setExtractingId(groupId);
    try {
      const res = await axios.get(
        `${API_BASE_URL}/api/groups/${groupId}/members`
      );
      const memberList = res.data.map((m) => ({
        id: m.id.split("@")[0], // Extract phone number
        name: m.name || "Unknown",
      }));
      setMembers(memberList);
      setFilteredMembers(memberList);
      setSelectedGroup(groupName);
      setSelectedMembers(new Set());
      setSearchTerm("");
      setSelectAll(false);

      // Show modal using data attributes instead of bootstrap JS
      const modalElement = document.getElementById("membersModal");
      if (modalElement) {
        modalElement.style.display = 'block';
        modalElement.classList.add('show');
        document.body.classList.add('modal-open');
      }
    } catch (error) {
      console.error("❌ Failed to extract members:", error);
      alert("Failed to extract group members.");
    } finally {
      setExtractingId(null);
    }
  };

  const handleSearch = (e) => {
    const value = e.target.value.toLowerCase();
    setSearchTerm(value);
    setFilteredMembers(
      members.filter((m) =>
        m.id.toLowerCase().includes(value) || m.name.toLowerCase().includes(value)
      )
    );
  };

  const toggleSelectAll = () => {
    const newSet = new Set();
    if (!selectAll) {
      filteredMembers.forEach((m) => newSet.add(m.id));
    }
    setSelectAll(!selectAll);
    setSelectedMembers(newSet);
  };

  const toggleMember = (id) => {
    const newSet = new Set(selectedMembers);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedMembers(newSet);
  };

  const downloadCSV = () => {
    const csvContent = "data:text/csv;charset=utf-8," +
      Array.from(selectedMembers)
        .map((phone) => `"${phone}"`)
        .join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `GroupMembers_${selectedGroup}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const closeModal = () => {
    const modalElement = document.getElementById("membersModal");
    if (modalElement) {
      modalElement.style.display = 'none';
      modalElement.classList.remove('show');
      document.body.classList.remove('modal-open');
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
          text-align: left;
        }

        .page-title {
          font-size: 2.25rem;
          font-weight: 700;
          color: #16a34a;
          margin-bottom: 0.5rem;
          letter-spacing: -0.025em;
          text-shadow: 0 2px 4px rgba(22, 163, 74, 0.1);
        }

        .page-subtitle {
          font-size: 1rem;
          color: #6b7280;
          font-weight: 400;
          margin: 0;
          opacity: 0.8;
        }

        .card-header-custom::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: linear-gradient(45deg, transparent 49%, rgba(255,255,255,0.1) 50%, transparent 51%);
          animation: shimmer 3s infinite;
        }

        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }

        .stats-card {
          background: linear-gradient(135deg, #16a34a 0%, #22c55e 100%);
          border-radius: 12px;
          color: white;
          padding: 1rem 1.5rem;
          box-shadow: 0 2px 10px rgba(22, 163, 74, 0.15);
          transition: all 0.3s ease;
          border: none;
          max-height: 100px;
          height: 100px;
          display: flex;
          align-items: center;
        }

        .stats-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 15px rgba(22, 163, 74, 0.25);
        }

        .stats-icon {
          flex-shrink: 0;
          width: 50px;
          height: 50px;
          border-radius: 10px;
          background: rgba(255, 255, 255, 0.15);
          display: flex;
          align-items: center;
          justify-content: center;
          margin-right: 1rem;
        }

        .stats-icon span {
          font-size: 1.5rem;
          filter: brightness(1.2);
        }

        .stats-content {
          flex: 1;
          text-align: left;
        }

        .stats-number {
          font-size: 1.8rem;
          font-weight: 700;
          color: white;
          line-height: 1.2;
          margin: 0;
          text-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
        }

        .stats-label {
          font-size: 0.8rem;
          font-weight: 500;
          color: rgba(255, 255, 255, 0.9);
          margin: 0;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }

        .groups-table-card {
          background: white;
          border-radius: 16px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
          overflow: hidden;
          border: 1px solid #e5e7eb;
        }

        .table-header {
          background: linear-gradient(135deg, #16a34a 0%, #22c55e 100%);
          color: white;
          padding: 1rem 1.5rem;
          font-weight: 600;
          font-size: 1.1rem;
          border: none;
        }

        .groups-table {
          width: 100%;
          border-collapse: collapse;
        }

        .table-row {
          transition: all 0.2s ease;
          border-bottom: 1px solid #f3f4f6;
        }

        .table-row:hover {
          background: #f8fffe;
          border-color: #d1fae5;
        }

        .table-row:last-child {
          border-bottom: none;
        }

        .table-cell {
          padding: 1rem 1.5rem;
          vertical-align: middle;
        }

        .group-info {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .group-name {
          font-size: 0.95rem;
          font-weight: 600;
          color: #1f2937;
          margin: 0;
          line-height: 1.4;
        }

        .group-members {
          font-size: 0.8rem;
          color: #6b7280;
          font-weight: 400;
          margin: 0;
        }

        .members-count {
          background: #f0fdf4;
          color: #166534;
          padding: 0.25rem 0.75rem;
          border-radius: 20px;
          font-size: 0.8rem;
          font-weight: 500;
          border: 1px solid #bbf7d0;
        }

        .group-icon {
          width: 40px;
          height: 40px;
          background: linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%);
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.1rem;
          color: #16a34a;
          border: 2px solid #d1fae5;
          flex-shrink: 0;
        }

        .extract-btn {
          background: #16a34a;
          border: none;
          border-radius: 8px;
          padding: 0.5rem 0.875rem;
          color: white;
          font-weight: 500;
          font-size: 0.8rem;
          transition: all 0.2s ease;
          box-shadow: none;
        }

        .extract-btn:hover:not(:disabled) {
          background: #15803d;
          color: white;
        }

        .extract-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
          background: #9ca3af;
        }

        .content-section {
          max-width: 1200px;
          margin: 0 auto;
        }

        .empty-state {
          text-align: center;
          padding: 4rem 2rem;
        }

        .empty-icon {
          font-size: 3rem;
          opacity: 0.5;
          margin-bottom: 1rem;
        }

        .empty-title {
          font-size: 1.25rem;
          font-weight: 600;
          color: #4b5563;
          margin-bottom: 0.5rem;
        }

        .empty-subtitle {
          font-size: 0.875rem;
          color: #9ca3af;
          margin: 0;
        }

        .custom-modal {
          position: fixed;
          top: 0;
          left: 0;
          width: 100vw;
          height: 100vh;
          background: rgba(0, 0, 0, 0.6);
          z-index: 1050;
          display: none;
          align-items: center;
          justify-content: center;
          padding: 1rem;
        }

        .custom-modal.show {
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
        }

        .modal-content-custom {
          background: white;
          border-radius: 16px;
          width: 90%;
          max-width: 700px;
          max-height: 80vh;
          display: flex;
          flex-direction: column;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.15);
          border: 1px solid #e5e7eb;
          margin: auto;
          position: relative;
          animation: modalSlide 0.3s ease-out;
        }

        @keyframes modalSlide {
          from {
            opacity: 0;
            transform: scale(0.9) translateY(-20px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }

        .modal-header-custom {
          background: #16a34a;
          color: white;
          padding: 1rem 1.5rem;
          border: none;
          position: relative;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: between;
        }

        .modal-body-custom {
          flex: 1;
          overflow-y: auto;
          padding: 1.5rem;
        }

        .modal-footer-custom {
          flex-shrink: 0;
          padding: 1rem 1.5rem;
          border-top: 1px solid #e5e7eb;
          background: #f9fafb;
        }

        .member-item {
          padding: 0.75rem;
          border-bottom: 1px solid #f3f4f6;
          transition: all 0.2s ease;
          border-radius: 6px;
          margin-bottom: 0.25rem;
        }

        .member-item:hover {
          background: #f8f9fa;
          border-color: #e5e7eb;
        }

        .members-list-container {
          max-height: 320px;
          overflow-y: auto;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          background: #fafafa;
        }

        .modal-btn {
          padding: 0.5rem 1rem;
          border-radius: 6px;
          font-size: 0.875rem;
          font-weight: 500;
          border: none;
          transition: all 0.2s ease;
        }

        .modal-btn-secondary {
          background: #f3f4f6;
          color: #374151;
        }

        .modal-btn-secondary:hover {
          background: #e5e7eb;
        }

        .modal-btn-primary {
          background: #16a34a;
          color: white;
        }

        .modal-btn-primary:hover {
          background: #15803d;
        }

        .modal-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .search-input {
          border-radius: 12px;
          border: 2px solid rgba(22, 163, 74, 0.15);
          padding: 0.75rem 1rem;
          transition: all 0.3s ease;
          background: rgba(255, 255, 255, 0.8);
          backdrop-filter: blur(10px);
        }

        .search-input:focus {
          border-color: #16a34a;
          box-shadow: 0 0 0 0.2rem rgba(22, 163, 74, 0.15);
          background: white;
        }

        .fade-in {
          animation: fadeIn 0.6s ease-in;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .loading-spinner {
          width: 48px;
          height: 48px;
          border: 3px solid rgba(22, 163, 74, 0.2);
          border-left: 3px solid #16a34a;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>

      <div className="groups-container">
        <div className="content-section fade-in">
         
          {/* Statistics */}
          <div className="row mb-5">
            <div className="col-md-4 mb-3">
              <div className="stats-card">
                <div className="d-flex align-items-center">
                  <div className="stats-icon">
                    <span>📊</span>
                  </div>
                  <div className="stats-content">
                    <div className="stats-number">{groupStats.totalGroups}</div>
                    <div className="stats-label">Total Groups</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="col-md-4 mb-3">
              <div className="stats-card" style={{ background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)' }}>
                <div className="d-flex align-items-center">
                  <div className="stats-icon">
                    <span>👥</span>
                  </div>
                  <div className="stats-content">
                    <div className="stats-number">{groupStats.totalMembers}</div>
                    <div className="stats-label">Total Members</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="col-md-4 mb-3">
              <div className="stats-card" style={{ background: 'linear-gradient(135deg, #047857 0%, #059669 100%)' }}>
                <div className="d-flex align-items-center">
                  <div className="stats-icon">
                    <span>🏆</span>
                  </div>
                  <div className="stats-content">
                    <div className="stats-number">{groupStats.largestGroup}</div>
                    <div className="stats-label">Largest Group</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-5">
              <div className="loading-spinner mx-auto mb-3"></div>
              <p className="text-muted">Fetching your WhatsApp groups...</p>
            </div>
          ) : groups.length === 0 ? (
            <div className="empty-state">
              {whatsappStatus === "error" ? (
                <>
                  <div className="empty-icon">❌</div>
                  <h3 className="empty-title">Connection Error</h3>
                  <p className="empty-subtitle">Unable to connect to WhatsApp server. Make sure the server is running.</p>
                </>
              ) : whatsappStatus === "qr" ? (
                <>
                  <div className="empty-icon">📱</div>
                  <h3 className="empty-title">WhatsApp Authentication Required</h3>
                  <p className="empty-subtitle">Please scan the QR code to authenticate WhatsApp Web.</p>
                </>
              ) : whatsappStatus === "initializing" ? (
                <>
                  <div className="empty-icon">⏳</div>
                  <h3 className="empty-title">Initializing WhatsApp</h3>
                  <p className="empty-subtitle">Please wait while we connect to WhatsApp...</p>
                </>
              ) : (
                <>
                  <div className="empty-icon">📭</div>
                  <h3 className="empty-title">No Groups Found</h3>
                  <p className="empty-subtitle">No WhatsApp groups available or you may not be in any groups.</p>
                </>
              )}
            </div>
          ) : (
            <div className="groups-table-card">
             
              <table className="groups-table">
                <tbody>
                  {groups.map((group) => (
                    <tr key={group.id} className="table-row">
                      <td className="table-cell">
                        <div className="group-info">
                          <div className="group-icon">
                            👥
                          </div>
                          <div>
                            <div className="group-name">{group.name}</div>
                            <div className="group-members">Group • WhatsApp</div>
                          </div>
                        </div>
                      </td>
                      <td className="table-cell text-center">
                        <div className="members-count">
                          {group.participants} member{group.participants !== 1 ? 's' : ''}
                        </div>
                      </td>
                      <td className="table-cell text-end">
                        <button
                          className="extract-btn"
                          onClick={() => extractMembers(group.id, group.name)}
                          disabled={extractingId === group.id}
                        >
                          {extractingId === group.id ? (
                            <>
                              <span className="spinner-border spinner-border-sm me-2" style={{ width: '10px', height: '10px' }} />
                              Extracting...
                            </>
                          ) : (
                            <>📋 Extract</>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Custom Modal */}
        <div className="custom-modal" id="membersModal">
          <div className="modal-content-custom">
            <div className="modal-header-custom">
              <h6 className="mb-0 flex-grow-1">📄 Members: {selectedGroup}</h6>
              <button
                type="button"
                className="btn btn-link text-white p-0"
                onClick={closeModal}
                style={{ fontSize: '1.25rem', textDecoration: 'none', lineHeight: 1 }}
              >
                ×
              </button>
            </div>

            <div className="modal-body-custom">
              <div className="row mb-3">
                <div className="col-md-8">
                  <input
                    type="text"
                    className="form-control search-input"
                    placeholder="🔍 Search by phone number or name..."
                    value={searchTerm}
                    onChange={handleSearch}
                  />
                </div>
                <div className="col-md-4 d-flex align-items-center">
                  <div className="form-check">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      checked={selectAll}
                      onChange={toggleSelectAll}
                      id="selectAll"
                    />
                    <label htmlFor="selectAll" className="form-check-label fw-medium">
                      Select All ({filteredMembers.length})
                    </label>
                  </div>
                </div>
              </div>

              <div className="members-list-container">
                {filteredMembers.map((member, idx) => (
                  <div key={member.id} className="member-item d-flex align-items-center">
                    <input
                      type="checkbox"
                      className="form-check-input me-3"
                      checked={selectedMembers.has(member.id)}
                      onChange={() => toggleMember(member.id)}
                    />
                    <div className="flex-grow-1">
                      <div className="fw-medium" style={{ fontSize: '0.9rem' }}>{member.id}</div>
                      {member.name !== "Unknown" && (
                        <small className="text-muted">{member.name}</small>
                      )}
                    </div>
                    <span className="badge bg-light text-dark" style={{ fontSize: '0.7rem' }}>#{idx + 1}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="modal-footer-custom">
              <div className="d-flex justify-content-between align-items-center">
                <div className="text-muted" style={{ fontSize: '0.85rem' }}>
                  {selectedMembers.size} of {filteredMembers.length} selected
                </div>
                <div className="d-flex gap-2">
                  <button className="modal-btn modal-btn-secondary" onClick={closeModal}>
                    Cancel
                  </button>
                  <button
                    className="modal-btn modal-btn-primary"
                    onClick={downloadCSV}
                    disabled={selectedMembers.size === 0}
                  >
                    📥 Download CSV ({selectedMembers.size})
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Groups;
