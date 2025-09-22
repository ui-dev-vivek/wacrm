import axios from "axios";
import { useCallback, useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const CustomerGroups = () => {
  const [groups, setGroups] = useState([]);
 
  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

  const CustomerGroups = () => {
    const [groups, setGroups] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);

    const [showModal, setShowModal] = useState(false);
    const [modalType, setModalType] = useState("add"); // add | edit | members
    const [currentGroup, setCurrentGroup] = useState(null);

    const [formData, setFormData] = useState({ name: "", description: "", group_type: "custom" });

    const [groupMembers, setGroupMembers] = useState([]);
    const [availableCustomers, setAvailableCustomers] = useState([]);
    const [selectedCustomers, setSelectedCustomers] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");

    const fetchGroups = useCallback(async () => {
      try {
        setLoading(true);
        const res = await axios.get(`${API_BASE_URL}/api/customer-groups`);
        setGroups(res.data || []);
      } catch (err) {
        console.error("Error fetching groups:", err);
      } finally {
        setLoading(false);
      }
    }, []);

    const fetchCustomers = useCallback(async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/api/customers`);
        setCustomers(res.data.customers || []);
      } catch (err) {
        console.error("Error fetching customers:", err);
      }
    }, []);

    useEffect(() => {
      fetchGroups();
      fetchCustomers();
    }, [fetchGroups, fetchCustomers]);

    const handleAddGroup = () => {
      setFormData({ name: "", description: "", group_type: "custom" });
      setCurrentGroup(null);
      setModalType("add");
      setShowModal(true);
    };

    const handleEditGroup = (group) => {
      setFormData({ name: group.name, description: group.description || "", group_type: group.group_type });
      setCurrentGroup(group);
      setModalType("edit");
      setShowModal(true);
    };

    const handleManageMembers = async (group) => {
      setCurrentGroup(group);
      setModalType("members");
      try {
        const res = await axios.get(`${API_BASE_URL}/api/customer-groups/${group.id}`);
        const g = res.data;
        setGroupMembers(g.members || []);
        const memberIds = (g.members || []).map((m) => m.id);
        setAvailableCustomers(customers.filter((c) => !memberIds.includes(c.id)));
        setSelectedCustomers([]);
        setSearchTerm("");
        setShowModal(true);
      } catch (err) {
        console.error("Error fetching group members:", err);
      }
    };

    const handleSubmit = async (e) => {
      e.preventDefault();
      try {
        if (modalType === "add") await axios.post(`${API_BASE_URL}/api/customer-groups`, formData);
        else if (modalType === "edit" && currentGroup) await axios.put(`${API_BASE_URL}/api/customer-groups/${currentGroup.id}`, formData);
        setShowModal(false);
        fetchGroups();
      } catch (err) {
        console.error("Error saving group:", err);
        alert("Error saving group: " + (err.response?.data?.error || err.message));
      }
    };

    const handleDeleteGroup = async (groupId) => {
      if (!window.confirm("Are you sure you want to delete this group? This will remove all members.")) return;
      try {
        await axios.delete(`${API_BASE_URL}/api/customer-groups/${groupId}`);
        fetchGroups();
      } catch (err) {
        console.error("Error deleting group:", err);
        alert("Error deleting group: " + (err.response?.data?.error || err.message));
      }
    };

    const handleAddMembers = async () => {
      if (!currentGroup || selectedCustomers.length === 0) return;
      try {
        await axios.post(`${API_BASE_URL}/api/customer-groups/${currentGroup.id}/members`, { customerIds: selectedCustomers });
        await handleManageMembers(currentGroup);
        fetchGroups();
      } catch (err) {
        console.error("Error adding members:", err);
        alert("Error adding members: " + (err.response?.data?.error || err.message));
      }
    };

    const handleRemoveMember = async (customerId) => {
      if (!currentGroup) return;
      if (!window.confirm("Remove this customer from the group?")) return;
      try {
        await axios.delete(`${API_BASE_URL}/api/customer-groups/${currentGroup.id}/members`, { data: { customerIds: [customerId] } });
        await handleManageMembers(currentGroup);
        fetchGroups();
      } catch (err) {
        console.error("Error removing member:", err);
        alert("Error removing member: " + (err.response?.data?.error || err.message));
      }
    };

    const handleSearch = (e) => setSearchTerm(e.target.value.toLowerCase());

    const filteredAvailableCustomers = availableCustomers.filter((customer) => {
      const q = searchTerm.trim();
      if (!q) return true;
      return ((customer.name || "").toLowerCase().includes(q) || (customer.phone || "").toLowerCase().includes(q) || (customer.email || "").toLowerCase().includes(q));
    });

    const getGroupTypeIcon = (type) => (type === 'system' ? '⚙️' : type === 'automatic' ? '🤖' : '👥');
    const getGroupTypeColor = (type) => (type === 'system' ? '#667781' : type === 'automatic' ? '#128C7E' : '#25D366');

    return (
      <div className="customer-groups-page">
        <div className="container-fluid">
          <div className="d-flex justify-content-between align-items-center mb-4">
            <div>
              <h1 className="page-title"><i className="fa fa-users me-2"></i>Customer Groups</h1>
              <p className="text-muted">Organize customers into groups for bulk operations</p>
            </div>
            <div>
              <button className="btn btn-success" onClick={handleAddGroup}><i className="fa fa-plus me-2"></i>Create Group</button>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-success" role="status"><span className="visually-hidden">Loading...</span></div>
              <p className="text-muted mt-3">Loading groups...</p>
            </div>
          ) : (
            <div className="row">
              <div className="col-md-6 col-lg-4 mb-4">
                <div className="card add-group-card h-100" onClick={handleAddGroup} style={{ cursor: 'pointer' }}>
                  <div className="card-body d-flex flex-column justify-content-center align-items-center text-center">
                    <i className="fa fa-plus fa-3x text-white mb-3"></i>
                    <h5 className="text-white">Create New Group</h5>
                    <p className="text-white-50 mb-0">Add a new customer group</p>
                  </div>
                </div>
              </div>

              {groups.map((group) => (
                <div key={group.id} className="col-md-6 col-lg-4 mb-4">
                  <div className="card group-card h-100">
                    <div className="card-body">
                      <div className="d-flex align-items-center mb-3">
                        <div className="group-icon me-3" style={{ color: getGroupTypeColor(group.group_type) }}>{getGroupTypeIcon(group.group_type)}</div>
                        <div className="flex-grow-1">
                          <h6 className="card-title mb-1">{group.name}</h6>
                          <small className="badge rounded-pill text-white" style={{ backgroundColor: getGroupTypeColor(group.group_type) }}>{group.group_type}</small>
                        </div>
                        <span className="badge bg-light text-dark">{group.member_count} member{group.member_count !== 1 ? 's' : ''}</span>
                      </div>
                      {group.description && <p className="card-text text-muted small mb-3">{group.description}</p>}
                      <div className="d-flex flex-wrap gap-2">
                        <button className="btn btn-sm btn-primary" onClick={() => handleManageMembers(group)}><i className="fa fa-users me-1"></i>Members</button>
                        {group.group_type !== 'system' && (
                          <>
                            <button className="btn btn-sm btn-warning" onClick={() => handleEditGroup(group)}><i className="fa fa-edit me-1"></i>Edit</button>
                            <button className="btn btn-sm btn-danger" onClick={() => handleDeleteGroup(group.id)}><i className="fa fa-trash me-1"></i>Delete</button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {groups.length === 0 && (
                <div className="col-12 text-center py-5">
                  <i className="fa fa-inbox fa-4x text-muted mb-3"></i>
                  <h4 className="text-muted">No groups created yet</h4>
                  <p className="text-muted">Create your first group to organize customers</p>
                </div>
              )}
            </div>
          )}

          {showModal && (
            <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} onClick={(e) => e.target === e.currentTarget && setShowModal(false)}>
              <div className="modal-dialog modal-lg">
                <div className="modal-content">
                  <div className="modal-header bg-success text-white">
                    <h5 className="modal-title">
                      {modalType === 'add' && (<><i className="fa fa-plus me-2"></i>Create Group</>)}
                      {modalType === 'edit' && (<><i className="fa fa-edit me-2"></i>Edit Group</>)}
                      {modalType === 'members' && (<><i className="fa fa-users me-2"></i>Manage Members - {currentGroup?.name}</>)}
                    </h5>
                    <button type="button" className="btn-close btn-close-white" onClick={() => setShowModal(false)}></button>
                  </div>
                  <div className="modal-body">
                    {modalType === 'members' ? (
                      <div>
                        <div className="card mb-4">
                          <div className="card-header bg-light"><h6 className="mb-0"><i className="fa fa-users me-2"></i>Current Members ({groupMembers.length})</h6></div>
                          <div className="card-body">
                            {groupMembers.length === 0 ? (
                              <p className="text-muted mb-0">No members in this group</p>
                            ) : (
                              <div className="member-list" style={{ maxHeight: '250px', overflowY: 'auto' }}>
                                {groupMembers.map((member) => (
                                  <div key={member.id} className="d-flex justify-content-between align-items-center py-2 border-bottom">
                                    <div>
                                      <div className="fw-semibold">{member.name}</div>
                                      <small className="text-muted">{member.phone}</small>
                                    </div>
                                    {currentGroup?.group_type !== 'system' && (
                                      <button className="btn btn-sm btn-outline-danger" onClick={() => handleRemoveMember(member.id)}><i className="fa fa-times"></i> Remove</button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {currentGroup?.group_type !== 'system' && (
                          <div className="card">
                            <div className="card-header bg-light d-flex justify-content-between align-items-center">
                              <h6 className="mb-0"><i className="fa fa-plus me-2"></i>Add Members ({availableCustomers.length} available)</h6>
                              <div style={{ width: 250 }}>
                                <div className="input-group">
                                  <span className="input-group-text"><i className="fa fa-search"></i></span>
                                  <input type="text" className="form-control form-control-sm" placeholder="Search customers..." value={searchTerm} onChange={handleSearch} />
                                </div>
                              </div>
                            </div>
                            <div className="card-body">
                              <div className="member-list" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                                {filteredAvailableCustomers.map((customer) => (
                                  <div key={customer.id} className="d-flex align-items-center py-2 border-bottom">
                                    <div className="form-check me-3">
                                      <input
                                        type="checkbox"
                                        className="form-check-input"
                                        checked={selectedCustomers.includes(customer.id)}
                                        onChange={(e) => {
                                          if (e.target.checked) setSelectedCustomers([...selectedCustomers, customer.id]);
                                          else setSelectedCustomers(selectedCustomers.filter((id) => id !== customer.id));
                                        }}
                                      />
                                    </div>
                                    <div className="flex-grow-1">
                                      <div className="fw-semibold">{customer.name}</div>
                                      <small className="text-muted">{customer.phone}</small>
                                    </div>
                                  </div>
                                ))}
                              </div>
                              {selectedCustomers.length > 0 && (
                                <div className="mt-3">
                                  <button className="btn btn-success" onClick={handleAddMembers}><i className="fa fa-plus me-2"></i>Add {selectedCustomers.length} Member{selectedCustomers.length !== 1 ? 's' : ''}</button>
                                </div>
                              )}
                              {availableCustomers.length === 0 && (
                                <div className="alert alert-info mt-3"><i className="fa fa-info-circle me-2"></i>All customers are already in this group</div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <form onSubmit={handleSubmit}>
                        <div className="mb-3">
                          <label className="form-label"><i className="fa fa-tag me-2"></i>Group Name *</label>
                          <input type="text" className="form-control" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required placeholder="e.g. Premium Customers" />
                        </div>

                        <div className="mb-3">
                          <label className="form-label"><i className="fa fa-list me-2"></i>Group Type</label>
                          <select className="form-select" value={formData.group_type} onChange={(e) => setFormData({ ...formData, group_type: e.target.value })} disabled={modalType === 'edit' && currentGroup?.group_type === 'system'}>
                            <option value="custom">Custom - Manually managed</option>
                            <option value="region">Region - Based on location</option>
                            <option value="type">Type - Based on customer type</option>
                            <option value="interest">Interest - Based on interests</option>
                            <option value="status">Status - Based on status</option>
                          </select>
                        </div>

                        <div className="mb-3">
                          <label className="form-label"><i className="fa fa-file-text me-2"></i>Description</label>
                          <textarea className="form-control" rows="3" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Optional description for this group" />
                        </div>

                        <div className="d-flex justify-content-end gap-2">
                          <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                          <button type="submit" className="btn btn-success"><i className="fa fa-save me-2"></i>{modalType === 'add' ? 'Create Group' : 'Update Group'}</button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  export default CustomerGroups;
                    </>                <h5 className="modal-title">

                  )}                  {modalType === 'add' && (

                  {modalType === 'edit' && (                    <>

                    <>                      <i className="fa fa-plus me-2"></i>

                      <i className="fa fa-edit me-2"></i>                      Create Group

                      Edit Group                    </>

                    </>                  )}

                  )}                  {modalType === 'edit' && (

                  {modalType === 'members' && (                    <>

                    <>                      <i className="fa fa-edit me-2"></i>

                      <i className="fa fa-users me-2"></i>                      Edit Group

                      Manage Members - {currentGroup?.name}                    </>

                    </>                  )}

                  )}                  {modalType === 'members' && (

                </h5>                    <>

                <button                       <i className="fa fa-users me-2"></i>

                  type="button"                      Manage Members - {currentGroup?.name}

                  className="btn-close btn-close-white"                    </>

                  onClick={() => setShowModal(false)}                  )}

                ></button>                </h5>

              </div>                <button 

                                type="button"

              <div className="modal-body">                  className="btn-close btn-close-white"

                {modalType === 'members' ? (                  onClick={() => setShowModal(false)}

                  <div>                ></button>

                    {/* Current Members */}              </div>

                    <div className="card mb-4">              

                      <div className="card-header bg-light">              <div className="modal-body">

                        <h6 className="mb-0">                {modalType === 'members' ? (

                          <i className="fa fa-users me-2"></i>                  <div>

                          Current Members ({groupMembers.length})                    {/* Current Members */}

                        </h6>                    <div className="card mb-4">

                      </div>                      <div className="card-header bg-light">

                      <div className="card-body">                        <h6 className="mb-0">

                        {groupMembers.length === 0 ? (                          <i className="fa fa-users me-2"></i>

                          <p className="text-muted mb-0">No members in this group</p>                          Current Members ({groupMembers.length})

                        ) : (                        </h6>

                          <div className="member-list" style={{ maxHeight: '250px', overflowY: 'auto' }}>                      </div>

                            {groupMembers.map(member => (                      <div className="card-body">

                              <div key={member.id} className="d-flex justify-content-between align-items-center py-2 border-bottom">                        {groupMembers.length === 0 ? (

                                <div>                          <p className="text-muted mb-0">No members in this group</p>

                                  <div className="fw-semibold">{member.name}</div>                        ) : (

                                  <small className="text-muted">{member.phone}</small>                          <div className="member-list" style={{ maxHeight: '250px', overflowY: 'auto' }}>

                                </div>                            {groupMembers.map(member => (

                                {currentGroup?.group_type !== 'system' && (                              <div key={member.id} className="d-flex justify-content-between align-items-center py-2 border-bottom">

                                  <button                                <div>

                                    className="btn btn-sm btn-outline-danger"                                  <div className="fw-semibold">{member.name}</div>

                                    onClick={() => handleRemoveMember(member.id)}                                  <small className="text-muted">{member.phone}</small>

                                  >                                </div>

                                    <i className="fa fa-times"></i>                                {currentGroup?.group_type !== 'system' && (

                                    Remove                                  <button

                                  </button>                                    className="btn btn-sm btn-outline-danger"

                                )}                                    onClick={() => handleRemoveMember(member.id)}

                              </div>                                  >

                            ))}                                    <i className="fa fa-times"></i>

                          </div>                                    Remove

                        )}                                  </button>

                      </div>                                )}

                    </div>                              </div>

                            ))}

                    {/* Add Members */}                          </div>

                    {currentGroup?.group_type !== 'system' && availableCustomers.length > 0 && (                        )}

                      <div className="card">                      </div>

                        <div className="card-header bg-light">                    </div>

                          <div className="d-flex justify-content-between align-items-center">

                            <h6 className="mb-0">                    {/* Add Members */}

                              <i className="fa fa-plus me-2"></i>                    {currentGroup?.group_type !== 'system' && availableCustomers.length > 0 && (

                              Add Members ({availableCustomers.length} available)                      <div className="card">

                            </h6>                        <div className="card-header bg-light">

                            <div className="input-group" style={{ width: '250px' }}>                          <div className="d-flex justify-content-between align-items-center">

                              <span className="input-group-text">                            <h6 className="mb-0">

                                <i className="fa fa-search"></i>                              <i className="fa fa-plus me-2"></i>

                              </span>                              Add Members ({availableCustomers.length} available)

                              <input                            </h6>

                                type="text"                            <div className="input-group" style={{ width: '250px' }}>

                                className="form-control form-control-sm"                              <span className="input-group-text">

                                placeholder="Search customers..."                                <i className="fa fa-search"></i>

                                value={searchTerm}                              </span>

                                onChange={handleSearch}                              <input

                              />                                type="text"

                            </div>                                className="form-control form-control-sm"

                          </div>                                placeholder="Search customers..."

                        </div>                                value={searchTerm}

                        <div className="card-body">                                onChange={handleSearch}

                          <div className="member-list" style={{ maxHeight: '300px', overflowY: 'auto' }}>                              />

                            {filteredAvailableCustomers.map(customer => (                            </div>

                              <div key={customer.id} className="d-flex align-items-center py-2 border-bottom">                          </div>

                                <div className="form-check me-3">                        </div>

                                  <input                        <div className="card-body">

                                    type="checkbox"                          <div className="member-list" style={{ maxHeight: '300px', overflowY: 'auto' }}>

                                    className="form-check-input"                            {filteredAvailableCustomers.map(customer => (

                                    checked={selectedCustomers.includes(customer.id)}                              <div key={customer.id} className="d-flex align-items-center py-2 border-bottom">

                                    onChange={(e) => {                                <div className="form-check me-3">

                                      if (e.target.checked) {                                  <input

                                        setSelectedCustomers([...selectedCustomers, customer.id]);                                    type="checkbox"

                                      } else {                                    className="form-check-input"

                                        setSelectedCustomers(selectedCustomers.filter(id => id !== customer.id));                                    checked={selectedCustomers.includes(customer.id)}

                                      }                                    onChange={(e) => {

                                    }}                                      if (e.target.checked) {

                                  />                                        setSelectedCustomers([...selectedCustomers, customer.id]);

                                </div>                                      } else {

                                <div className="flex-grow-1">                                        setSelectedCustomers(selectedCustomers.filter(id => id !== customer.id));

                                  <div className="fw-semibold">{customer.name}</div>                                      }

                                  <small className="text-muted">{customer.phone}</small>                                    }}

                                </div>                                  />

                              </div>                                </div>

                            ))}                                <div className="flex-grow-1">

                          </div>                                  <div className="fw-semibold">{customer.name}</div>

                                  <small className="text-muted">{customer.phone}</small>

                          {selectedCustomers.length > 0 && (                                </div>

                            <div className="mt-3">                              </div>

                              <button                            ))}

                                className="btn btn-success"                          </div>

                                onClick={handleAddMembers}

                              >                          {selectedCustomers.length > 0 && (

                                <i className="fa fa-plus me-2"></i>                            <div className="mt-3">

                                Add {selectedCustomers.length} Member{selectedCustomers.length !== 1 ? 's' : ''}                              <button

                              </button>                                className="btn btn-success"

                            </div>                                onClick={handleAddMembers}

                          )}                              >

                        </div>                                <i className="fa fa-plus me-2"></i>

                      </div>                                Add {selectedCustomers.length} Member{selectedCustomers.length !== 1 ? 's' : ''}

                    )}                              </button>

                            </div>

                    {availableCustomers.length === 0 && currentGroup?.group_type !== 'system' && (                          )}

                      <div className="alert alert-info">                        </div>

                        <i className="fa fa-info-circle me-2"></i>                      </div>

                        All customers are already in this group                    )}

                      </div>

                    )}                    {availableCustomers.length === 0 && currentGroup?.group_type !== 'system' && (

                  </div>                      <div className="alert alert-info">

                ) : (                        <i className="fa fa-info-circle me-2"></i>

                  <form onSubmit={handleSubmit}>                        All customers are already in this group

                    <div className="mb-3">                      </div>

                      <label className="form-label">                    )}

                        <i className="fa fa-tag me-2"></i>                  </div>

                        Group Name *                ) : (

                      </label>                  <form onSubmit={handleSubmit}>

                      <input                    <div className="mb-3">

                        type="text"                      <label className="form-label">

                        className="form-control"                        <i className="fa fa-tag me-2"></i>

                        value={formData.name}                        Group Name *

                        onChange={(e) => setFormData({...formData, name: e.target.value})}                      </label>

                        required                      <input

                        placeholder="e.g. Premium Customers"                        type="text"

                      />                        className="form-control"

                    </div>                        value={formData.name}

                        onChange={(e) => setFormData({...formData, name: e.target.value})}

                    <div className="mb-3">                        required

                      <label className="form-label">                        placeholder="e.g. Premium Customers"

                        <i className="fa fa-list me-2"></i>                      />

                        Group Type                    </div>

                      </label>

                      <select                    <div className="mb-3">

                        className="form-select"                      <label className="form-label">

                        value={formData.group_type}                        <i className="fa fa-list me-2"></i>

                        onChange={(e) => setFormData({...formData, group_type: e.target.value})}                        Group Type

                        disabled={modalType === 'edit' && currentGroup?.group_type === 'system'}                      </label>

                      >                      <select

                        <option value="custom">Custom - Manually managed</option>                        className="form-select"

                        <option value="region">Region - Based on location</option>                        value={formData.group_type}

                        <option value="type">Type - Based on customer type</option>                        onChange={(e) => setFormData({...formData, group_type: e.target.value})}

                        <option value="interest">Interest - Based on interests</option>                        disabled={modalType === 'edit' && currentGroup?.group_type === 'system'}

                        <option value="status">Status - Based on status</option>                      >

                      </select>                        <option value="custom">Custom - Manually managed</option>

                    </div>                        <option value="region">Region - Based on location</option>

                        <option value="type">Type - Based on customer type</option>

                    <div className="mb-3">                        <option value="interest">Interest - Based on interests</option>

                      <label className="form-label">                        <option value="status">Status - Based on status</option>

                        <i className="fa fa-file-text me-2"></i>                      </select>

                        Description                    </div>

                      </label>

                      <textarea                    <div className="mb-3">

                        className="form-control"                      <label className="form-label">

                        rows="3"                        <i className="fa fa-file-text me-2"></i>

                        value={formData.description}                        Description

                        onChange={(e) => setFormData({...formData, description: e.target.value})}                      </label>

                        placeholder="Optional description for this group"                      <textarea

                      />                        className="form-control"

                    </div>                        rows="3"

                        value={formData.description}

                    <div className="d-flex justify-content-end gap-2">                        onChange={(e) => setFormData({...formData, description: e.target.value})}

                      <button                         placeholder="Optional description for this group"

                        type="button"                       />

                        className="btn btn-secondary"                    </div>

                        onClick={() => setShowModal(false)}

                      >                                          </textarea>

                        Cancel                    </div>

                      </button>

                      <button type="submit" className="btn btn-success">                    <div className="d-flex justify-content-end gap-2">

                        <i className="fa fa-save me-2"></i>                      <button 

                        {modalType === 'add' ? 'Create Group' : 'Update Group'}                        type="button" 

                      </button>                        className="btn btn-secondary"

                    </div>                        onClick={() => setShowModal(false)}

                  </form>                      >

                )}                        Cancel

              </div>                      </button>

            </div>                      <button type="submit" className="btn btn-success">

          </div>                        <i className="fa fa-save me-2"></i>

        </div>                        {modalType === 'add' ? 'Create Group' : 'Update Group'}

      )}                      </button>

    </div>                    </div>

  );                  </form>

};                )}

              </div>


      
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

export default CustomerGroups;