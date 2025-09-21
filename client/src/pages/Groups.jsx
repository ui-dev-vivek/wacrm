import axios from "axios";
import { useCallback, useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const Groups = () => {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [whatsappStatus, setWhatsappStatus] = useState("initializing");
  const [extractingId, setExtractingId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [members, setMembers] = useState([]);
  const [filteredMembers, setFilteredMembers] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState("");
  const [selectedMembers, setSelectedMembers] = useState(new Set());
  const [searchTerm, setSearchTerm] = useState("");
  const [selectAll, setSelectAll] = useState(false);
  const [savingCustomers, setSavingCustomers] = useState(false);
  const [groupStats, setGroupStats] = useState({
    totalGroups: 0,
    totalMembers: 0,
    largestGroup: 0,
    avgGroupSize: 0
  });

  const fetchGroups = useCallback(async () => {
    try {
      setLoading(true);
      setWhatsappStatus("initializing");
      
      // First check if WhatsApp is authenticated
      const authRes = await axios.get(`${API_BASE_URL}/`);
      console.log("WhatsApp Status:", authRes.data);
      setWhatsappStatus(authRes.data.status);
      
      if (authRes.data.status !== "authenticated") {
        console.warn("WhatsApp not authenticated, status:", authRes.data.status);
        setGroups([]);
        setLoading(false);
        return;
      }

      const res = await axios.get(`${API_BASE_URL}/api/groups/all`);
      console.log("Groups API Response:", res.data);
      
      if (res.data && Array.isArray(res.data)) {
        setGroups(res.data);
        
        // Calculate comprehensive stats
        const totalGroups = res.data.length;
        const totalMembers = res.data.reduce((sum, group) => sum + (group.participants || 0), 0);
        const largestGroup = Math.max(...res.data.map(group => group.participants || 0), 0);
        const avgGroupSize = totalGroups > 0 ? Math.round(totalMembers / totalGroups) : 0;
        
        setGroupStats({
          totalGroups,
          totalMembers,
          largestGroup,
          avgGroupSize
        });
      } else {
        setGroups([]);
      }

    } catch (error) {
      console.error("❌ Error fetching groups:", error);
      setWhatsappStatus("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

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
      setShowModal(true);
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

  const saveAsCustomers = async () => {
    if (selectedMembers.size === 0) {
      alert("Please select members to save as customers.");
      return;
    }

    setSavingCustomers(true);
    try {
      const membersToSave = Array.from(selectedMembers).map(phone => {
        const member = members.find(m => m.id === phone);
        return {
          phone: phone,
          name: member?.name || "Unknown",
          group_name: selectedGroup,
          source: "whatsapp_group"
        };
      });

      console.log('Sending customer data:', membersToSave);
      const response = await axios.post(`${API_BASE_URL}/api/customers/bulk`, {
        customers: membersToSave
      });

      console.log('Server response:', response.data);

      if (response.data.success) {
        const { results } = response.data;
        let message = `Processing complete!\n`;
        message += `• Created: ${results.created} customers\n`;
        message += `• Skipped: ${results.skipped} customers\n`;
        if (results.errors.length > 0) {
          message += `• Errors: ${results.errors.length}\n`;
          console.log('Errors:', results.errors);
        }
        alert(message);
        setShowModal(false);
      } else {
        throw new Error(response.data.message || "Failed to save customers");
      }
    } catch (error) {
      console.error("❌ Failed to save customers:", error);
      let errorMessage = "Failed to save customers: ";
      if (error.response?.data?.message) {
        errorMessage += error.response.data.message;
      } else if (error.message) {
        errorMessage += error.message;
      } else {
        errorMessage += "Unknown error occurred";
      }
      alert(errorMessage);
    } finally {
      setSavingCustomers(false);
    }
  };

  const downloadCSV = () => {
    const csvContent = "data:text/csv;charset=utf-8,Phone,Name,Group\n" +
      Array.from(selectedMembers)
        .map((phone) => {
          const member = members.find(m => m.id === phone);
          return `"${phone}","${member?.name || 'Unknown'}","${selectedGroup}"`;
        })
        .join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `WhatsAppGroupMembers_${selectedGroup}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const closeModal = () => {
    setShowModal(false);
  };

  return (
    <div className="min-vh-100 p-4" style={{backgroundColor: '#ECE5DD'}}>
      <div className="container-fluid">
        {/* Header */}
        <div className="mb-4">
          <h1 className="h2 fw-bold mb-2" style={{color: '#111B21'}}>
            <i className="fa fa-user-friends me-3" style={{color: '#25D366'}}></i>
            WhatsApp Groups
          </h1>
          <p style={{color: '#667781'}}>Manage and extract members from your WhatsApp groups</p>
        </div>

        {/* Analytics Cards Section */}
        <div className="row g-3 mb-4">
          {/* Total Groups Card */}
          <div className="col-12 col-md-3">
            <div className="bg-white border rounded-1 shadow-sm p-3 d-flex align-items-center analytics-card-hover" style={{height: '130px'}}>
              <div className="d-flex align-items-center w-100">
                <div className="text-white p-3 rounded-1 me-3 flex-shrink-0" style={{backgroundColor: '#25D366'}}>
                  <i className="fa fa-users fs-5"></i>
                </div>
                <div className="min-w-0">
                  <div className="h3 fw-bold mb-1" style={{color: '#111B21'}}>{groupStats.totalGroups}</div>
                  <div className="small" style={{color: '#667781'}}>Total Groups</div>
                </div>
              </div>
            </div>
          </div>

          {/* Total Members Card */}
          <div className="col-12 col-md-3">
            <div className="bg-white border rounded-1 shadow-sm p-3 d-flex align-items-center analytics-card-hover" style={{height: '130px'}}>
              <div className="d-flex align-items-center w-100">
                <div className="text-white p-3 rounded-1 me-3 flex-shrink-0" style={{backgroundColor: '#128C7E'}}>
                  <i className="fa fa-user-friends fs-5"></i>
                </div>
                <div className="min-w-0">
                  <div className="h3 fw-bold mb-1" style={{color: '#111B21'}}>{groupStats.totalMembers}</div>
                  <div className="small" style={{color: '#667781'}}>Total Members</div>
                </div>
              </div>
            </div>
          </div>

          {/* Largest Group Card */}
          <div className="col-12 col-md-3">
            <div className="bg-white border rounded-1 shadow-sm p-3 d-flex align-items-center analytics-card-hover" style={{height: '130px'}}>
              <div className="d-flex align-items-center w-100">
                <div className="text-white p-3 rounded-1 me-3 flex-shrink-0" style={{backgroundColor: '#25D366'}}>
                  <i className="fa fa-trophy fs-5"></i>
                </div>
                <div className="min-w-0">
                  <div className="h3 fw-bold mb-1" style={{color: '#111B21'}}>{groupStats.largestGroup}</div>
                  <div className="small" style={{color: '#667781'}}>Largest Group</div>
                </div>
              </div>
            </div>
          </div>

          {/* Average Group Size Card */}
          <div className="col-12 col-md-3">
            <div className="bg-white border rounded-1 shadow-sm p-3 d-flex align-items-center analytics-card-hover" style={{height: '130px'}}>
              <div className="d-flex align-items-center w-100">
                <div className="text-white p-3 rounded-1 me-3 flex-shrink-0" style={{backgroundColor: '#128C7E'}}>
                  <i className="fa fa-chart-bar fs-5"></i>
                </div>
                <div className="min-w-0">
                  <div className="h3 fw-bold mb-1" style={{color: '#111B21'}}>{groupStats.avgGroupSize}</div>
                  <div className="small" style={{color: '#667781'}}>Avg Group Size</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Groups List Section */}
        <div className="bg-white border rounded-1 shadow-sm overflow-hidden">
          <div className="text-white p-3" style={{backgroundColor: '#128C7E'}}>
            <h2 className="h5 fw-semibold d-flex align-items-center mb-0">
              <i className="fa fa-list-alt me-2"></i>
              WhatsApp Groups ({groups.length})
            </h2>
          </div>

          {whatsappStatus !== "authenticated" ? (
            <div className="p-5 text-center">
              <i className="fa fa-exclamation-triangle display-4 text-warning mb-3"></i>
              <h3 className="h5 fw-medium mb-2" style={{color: '#111B21'}}>WhatsApp Not Connected</h3>
              <p className="mb-2" style={{color: '#667781'}}>Please authenticate WhatsApp Web to view groups.</p>
              <p className="small" style={{color: '#667781'}}>Status: <span className="fw-medium">{whatsappStatus}</span></p>
            </div>
          ) : loading ? (
            <div className="p-5 text-center">
              <div className="spinner-border mb-3" style={{color: '#25D366'}} role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="fw-medium" style={{color: '#667781'}}>Loading WhatsApp groups...</p>
            </div>
          ) : groups.length === 0 ? (
            <div className="p-5 text-center">
              <i className="fa fa-inbox display-4 mb-3" style={{color: '#667781'}}></i>
              <h3 className="h5 fw-medium mb-2" style={{color: '#111B21'}}>No Groups Found</h3>
              <p style={{color: '#667781'}}>No WhatsApp groups available at the moment.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead style={{backgroundColor: '#F0F0F0'}}>
                  <tr>
                    <th className="px-3 py-3 text-start text-uppercase fw-bold small" style={{color: '#667781'}}>
                      <i className="fa fa-users me-2"></i>Group Details
                    </th>
                    <th className="px-3 py-3 text-center text-uppercase fw-bold small" style={{color: '#667781'}}>
                      <i className="fa fa-user-friends me-2"></i>Members
                    </th>
                    <th className="px-3 py-3 text-center text-uppercase fw-bold small" style={{color: '#667781'}}>
                      <i className="fa fa-cogs me-2"></i>Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((group, index) => (
                    <tr key={group.id || index} className="border-bottom table-row-hover">
                      <td className="px-3 py-3">
                        <div className="d-flex align-items-center">
                          <div className="text-white p-2 rounded-1 me-3 flex-shrink-0" style={{backgroundColor: '#25D366'}}>
                            <i className="fa fa-users"></i>
                          </div>
                          <div className="min-w-0">
                            <div className="small fw-bold mb-1" style={{color: '#111B21'}}>
                              {group.name || `Group ${index + 1}`}
                            </div>
                            <div className="text-muted" style={{fontSize: '0.75rem', color: '#667781'}}>
                              <i className="fa fa-user-friends me-1"></i>
                              WhatsApp Group
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span className="badge rounded-pill d-inline-flex align-items-center p-2 small fw-medium text-white" style={{backgroundColor: '#25D366'}}>
                          <i className="fa fa-user me-1"></i>
                          {group.participants} {group.participants !== 1 ? 'members' : 'member'}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <button
                          onClick={() => extractMembers(group.id || `group_${index}`, group.name || `Group ${index + 1}`)}
                          disabled={extractingId === (group.id || `group_${index}`)}
                          className="btn btn-sm text-white d-inline-flex align-items-center extract-btn"
                          style={{backgroundColor: '#25D366'}}
                        >
                          {extractingId === (group.id || `group_${index}`) ? (
                            <>
                              <div className="spinner-border spinner-border-sm me-2" role="status">
                                <span className="visually-hidden">Loading...</span>
                              </div>
                              Extracting...
                            </>
                          ) : (
                            <>
                              <i className="fa fa-download me-2"></i>
                              Extract Members
                            </>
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

        {/* Group Member Extraction Modal */}
        {showModal && (
          <div className="modal-backdrop position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3" style={{backgroundColor: 'rgba(0,0,0,0.4)', zIndex: 1050}}>
            <div className="bg-white rounded-1 shadow border w-100 d-flex flex-column" style={{maxWidth: '900px', maxHeight: '95vh'}}>
              {/* Modal Header */}
              <div className="text-white p-3 rounded-top-1" style={{backgroundColor: '#128C7E'}}>
                <div className="d-flex align-items-center justify-content-between">
                  <div className="d-flex align-items-center">
                    <i className="fa fa-list-alt me-3"></i>
                    <h3 className="h5 fw-bold mb-0">Group Members: {selectedGroup}</h3>
                  </div>
                  <button
                    onClick={closeModal}
                    className="btn btn-link text-white p-1 modal-close-btn"
                    style={{textDecoration: 'none'}}
                  >
                    <i className="fa fa-times fs-5"></i>
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-3 flex-fill overflow-hidden">
                {/* Search and Controls Bar */}
                <div className="row g-3 mb-3">
                  <div className="col-12 col-lg-8">
                    <div className="position-relative">
                      <i className="fa fa-search position-absolute start-0 top-50 translate-middle-y ms-3" style={{color: '#667781'}}></i>
                      <input
                        type="text"
                        placeholder="Search by phone number or name..."
                        value={searchTerm}
                        onChange={handleSearch}
                        className="form-control ps-5 search-input"
                        style={{borderColor: '#ddd'}}
                      />
                    </div>
                  </div>
                  <div className="col-12 col-lg-4">
                    <div className="p-2 rounded-1" style={{backgroundColor: '#f8f9fa'}}>
                      <div className="form-check">
                        <input
                          type="checkbox"
                          checked={selectAll}
                          onChange={toggleSelectAll}
                          className="form-check-input me-2"
                          id="selectAllCheck"
                        />
                        <label className="form-check-label small fw-medium" htmlFor="selectAllCheck" style={{color: '#111B21'}}>
                          <i className="fa fa-check-square me-1"></i>
                          Select All ({filteredMembers.length})
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Members Tabular List */}
                <div className="bg-white border rounded-1 overflow-hidden">
                  <div className="px-3 py-2 border-bottom" style={{backgroundColor: '#F0F0F0'}}>
                    <h4 className="small fw-bold text-uppercase mb-0" style={{color: '#667781'}}>
                      <i className="fa fa-users me-2"></i>
                      Group Members ({filteredMembers.length} total)
                    </h4>
                  </div>
                  
                  <div className="overflow-auto" style={{maxHeight: '320px'}}>
                    <table className="table table-hover mb-0">
                      <thead className="sticky-top" style={{backgroundColor: '#f8f9fa'}}>
                        <tr>
                          <th className="px-3 py-2 text-start text-uppercase fw-bold small" style={{color: '#667781'}}>
                            <i className="fa fa-check me-1"></i>Select
                          </th>
                          <th className="px-3 py-2 text-start text-uppercase fw-bold small" style={{color: '#667781'}}>
                            <i className="fa fa-user me-1"></i>Member Name
                          </th>
                          <th className="px-3 py-2 text-start text-uppercase fw-bold small" style={{color: '#667781'}}>
                            <i className="fa fa-phone me-1"></i>Phone Number
                          </th>
                          <th className="px-3 py-2 text-center text-uppercase fw-bold small" style={{color: '#667781'}}>
                            <i className="fa fa-info-circle me-1"></i>Status
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredMembers.map((member, idx) => (
                          <tr key={member.id} className="border-bottom member-row-hover">
                            <td className="px-3 py-2">
                              <input
                                type="checkbox"
                                checked={selectedMembers.has(member.id)}
                                onChange={() => toggleMember(member.id)}
                                className="form-check-input"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <div className="d-flex align-items-center">
                                <div className="text-white p-2 rounded-1 me-2 flex-shrink-0" style={{backgroundColor: '#25D366'}}>
                                  <i className="fa fa-user" style={{fontSize: '0.7rem'}}></i>
                                </div>
                                <div className="min-w-0">
                                  <div className="small fw-medium" style={{color: '#111B21'}}>
                                    {member.name !== "Unknown" ? member.name : "Unknown Contact"}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-2">
                              <div className="small font-monospace" style={{color: '#111B21'}}>
                                <i className="fa fa-phone-alt me-2" style={{color: '#25D366'}}></i>
                                +{member.id}
                              </div>
                            </td>
                            <td className="px-3 py-2 text-center">
                              <span className="badge rounded-pill d-inline-flex align-items-center px-2 py-1 text-success" style={{backgroundColor: '#d4edda', fontSize: '0.7rem'}}>
                                <i className="fa fa-check-circle me-1"></i>
                                Active #{idx + 1}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-3 rounded-bottom-1 border-top" style={{backgroundColor: '#F0F0F0'}}>
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <div className="small fw-medium" style={{color: '#667781'}}>
                    <i className="fa fa-info-circle me-2" style={{color: '#25D366'}}></i>
                    <span className="fw-bold" style={{color: '#111B21'}}>{selectedMembers.size}</span> of {filteredMembers.length} members selected
                  </div>
                  <div className="text-muted small">
                    Group: <span className="fw-medium">{selectedGroup}</span>
                  </div>
                </div>
                <div className="d-flex flex-column flex-lg-row gap-2 justify-content-end">
                  <button
                    onClick={closeModal}
                    className="btn btn-outline-secondary d-flex align-items-center justify-content-center small"
                  >
                    <i className="fa fa-times me-2"></i>
                    Cancel
                  </button>
                  <button
                    onClick={downloadCSV}
                    disabled={selectedMembers.size === 0}
                    className="btn text-white d-flex align-items-center justify-content-center small"
                    style={{backgroundColor: '#128C7E'}}
                  >
                    <i className="fa fa-download me-2"></i>
                    Export CSV ({selectedMembers.size})
                  </button>
                  <button
                    onClick={saveAsCustomers}
                    disabled={selectedMembers.size === 0 || savingCustomers}
                    className="btn text-white d-flex align-items-center justify-content-center small"
                    style={{backgroundColor: '#25D366'}}
                  >
                    {savingCustomers ? (
                      <>
                        <div className="spinner-border spinner-border-sm me-2" role="status">
                          <span className="visually-hidden">Loading...</span>
                        </div>
                        Processing...
                      </>
                    ) : (
                      <>
                        <i className="fa fa-user-plus me-2"></i>
                        Save as Customers ({selectedMembers.size})
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Groups;