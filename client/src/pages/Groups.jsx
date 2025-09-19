import axios from "axios";
import { useEffect, useState } from "react";

const Groups = () => {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState([]);
  const [filteredMembers, setFilteredMembers] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [extractingId, setExtractingId] = useState(null);
  const [selectedMembers, setSelectedMembers] = useState(new Set());
  const [searchTerm, setSearchTerm] = useState("");
  const [selectAll, setSelectAll] = useState(false);
  const [groupStats, setGroupStats] = useState({
    totalGroups: 0,
    totalMembers: 0,
    largestGroup: 0
  });

  useEffect(() => {
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    try {
      const res = await axios.get("http://localhost:5000/api/groups/all");
      setGroups(res.data);

      // Calculate stats
      const totalMembers = res.data.reduce((sum, group) => sum + group.participants, 0);
      const largestGroup = Math.max(...res.data.map(group => group.participants), 0);
      setGroupStats({
        totalGroups: res.data.length,
        totalMembers,
        largestGroup
      });
    } catch (error) {
      console.error("❌ Error fetching groups:", error);
    } finally {
      setLoading(false);
    }
  };

  const extractMembers = async (groupId, groupName) => {
    setExtractingId(groupId);
    try {
      const res = await axios.get(
        `http://localhost:5000/api/groups/${groupId}/members`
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
      <style jsx>{`
        .groups-container {
          background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
          min-height: 100vh;
          padding: 2rem 0;
        }

        .main-card {
          background: white;
          border-radius: 20px;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
          border: none;
          overflow: hidden;
        }

        .card-header-custom {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          padding: 2rem;
          border: none;
        }

        .stats-card {
          background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
          border-radius: 15px;
          color: white;
          padding: 1.5rem;
          text-align: center;
          box-shadow: 0 10px 20px rgba(79, 172, 254, 0.3);
          transition: transform 0.3s ease;
        }

        .stats-card:hover {
          transform: translateY(-5px);
        }

        .group-card {
          background: white;
          border-radius: 15px;
          box-shadow: 0 5px 15px rgba(0, 0, 0, 0.08);
          transition: all 0.3s ease;
          border: 1px solid #e9ecef;
          margin-bottom: 1rem;
        }

        .group-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
        }

        .group-icon {
          width: 50px;
          height: 50px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.5rem;
          color: white;
        }

        .extract-btn {
          background: linear-gradient(135deg, #56ab2f 0%, #a8e6cf 100%);
          border: none;
          border-radius: 25px;
          padding: 8px 1.5rem;
          color: white;
          font-weight: 600;
          transition: all 0.3s ease;
        }

        .extract-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 5px 15px rgba(86, 171, 47, 0.4);
          color: white;
        }

        .extract-btn:disabled {
          opacity: 0.7;
          transform: none;
        }

        .custom-modal {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 0.5);
          z-index: 1050;
          display: none;
          align-items: center;
          justify-content: center;
        }

        .custom-modal.show {
          display: flex;
        }

        .modal-content-custom {
          background: white;
          border-radius: 20px;
          width: 90%;
          max-width: 800px;
          max-height: 90vh;
          overflow: hidden;
          box-shadow: 0 25px 50px rgba(0, 0, 0, 0.3);
        }

        .modal-header-custom {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          padding: 1.5rem;
          border: none;
        }

        .member-item {
          padding: 1rem;
          border-bottom: 1px solid #e9ecef;
          transition: background 0.3s ease;
          border-radius: 8px;
          margin-bottom: 0.5rem;
        }

        .member-item:hover {
          background: #f8f9fa;
        }

        .search-input {
          border-radius: 25px;
          border: 2px solid #e9ecef;
          padding: 10px 20px;
          transition: all 0.3s ease;
        }

        .search-input:focus {
          border-color: #667eea;
          box-shadow: 0 0 0 0.2rem rgba(102, 126, 234, 0.25);
        }

        .fade-in {
          animation: fadeIn 0.6s ease-in;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .loading-spinner {
          width: 60px;
          height: 60px;
          border: 4px solid rgba(102, 126, 234, 0.3);
          border-left: 4px solid #667eea;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>

      <div className="groups-container">
        <div className="container">
          <div className="main-card fade-in">
            <div className="card-header-custom text-center">
              <h1 className="h3 mb-2">👥 WhatsApp Groups Manager</h1>
              <p className="mb-0 opacity-75">View, manage and extract member data from your WhatsApp groups</p>
            </div>

            <div className="card-body p-4">
              {/* Statistics */}
              <div className="row mb-4">
                <div className="col-md-4 mb-3">
                  <div className="stats-card">
                    <div className="h3 mb-1">{groupStats.totalGroups}</div>
                    <small>Total Groups</small>
                  </div>
                </div>
                <div className="col-md-4 mb-3">
                  <div className="stats-card" style={{ background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' }}>
                    <div className="h3 mb-1">{groupStats.totalMembers}</div>
                    <small>Total Members</small>
                  </div>
                </div>
                <div className="col-md-4 mb-3">
                  <div className="stats-card" style={{ background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)' }}>
                    <div className="h3 mb-1">{groupStats.largestGroup}</div>
                    <small>Largest Group</small>
                  </div>
                </div>
              </div>

              {loading ? (
                <div className="text-center py-5">
                  <div className="loading-spinner mx-auto mb-3"></div>
                  <p className="text-muted">Fetching your WhatsApp groups...</p>
                </div>
              ) : groups.length === 0 ? (
                <div className="text-center py-5">
                  <div className="mb-3" style={{ fontSize: '4rem' }}>📭</div>
                  <h4 className="text-muted">No Groups Found</h4>
                  <p className="text-muted">Make sure you're connected to WhatsApp and have groups available.</p>
                </div>
              ) : (
                <div className="row">
                  {groups.map((group) => (
                    <div key={group.id} className="col-lg-6 col-md-6 mb-3">
                      <div className="group-card p-3">
                        <div className="d-flex align-items-center">
                          <div className="group-icon me-3">
                            👥
                          </div>
                          <div className="flex-grow-1">
                            <h6 className="mb-1 fw-bold">{group.name}</h6>
                            <small className="text-muted">
                              {group.participants} members
                            </small>
                          </div>
                          <button
                            className="extract-btn"
                            onClick={() => extractMembers(group.id, group.name)}
                            disabled={extractingId === group.id}
                          >
                            {extractingId === group.id ? (
                              <>
                                <span className="spinner-border spinner-border-sm me-2" style={{ width: '12px', height: '12px' }} />
                                Extracting...
                              </>
                            ) : (
                              <>📋 Extract</>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Custom Modal */}
        <div className="custom-modal" id="membersModal">
          <div className="modal-content-custom">
            <div className="modal-header-custom">
              <h5 className="mb-0">📄 Members of: {selectedGroup}</h5>
              <button
                type="button"
                className="btn btn-link text-white p-0 ms-3"
                onClick={closeModal}
                style={{ fontSize: '1.5rem', textDecoration: 'none' }}
              >
                ×
              </button>
            </div>

            <div className="p-4">
              <div className="row mb-4">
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

              <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                {filteredMembers.map((member, idx) => (
                  <div key={member.id} className="member-item d-flex align-items-center">
                    <input
                      type="checkbox"
                      className="form-check-input me-3"
                      checked={selectedMembers.has(member.id)}
                      onChange={() => toggleMember(member.id)}
                    />
                    <div className="flex-grow-1">
                      <div className="fw-medium">{member.id}</div>
                      {member.name !== "Unknown" && (
                        <small className="text-muted">{member.name}</small>
                      )}
                    </div>
                    <span className="badge bg-light text-dark">#{idx + 1}</span>
                  </div>
                ))}
              </div>

              <div className="d-flex justify-content-between align-items-center mt-4 pt-3 border-top">
                <div className="text-muted">
                  {selectedMembers.size} of {filteredMembers.length} selected
                </div>
                <div className="d-flex gap-2">
                  <button className="btn btn-secondary" onClick={closeModal}>
                    Close
                  </button>
                  <button
                    className="btn btn-success"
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
