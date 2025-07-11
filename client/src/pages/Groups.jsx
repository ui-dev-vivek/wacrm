import React, { useEffect, useState } from "react";
import axios from "axios";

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

  useEffect(() => {
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    try {
      const res = await axios.get("http://localhost:5000/api/groups/all");
      setGroups(res.data);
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

      const modal = new bootstrap.Modal(document.getElementById("membersModal"));
      modal.show();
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

  return (
    <div className="container py-5">
      <h2 className="mb-4">👥 WhatsApp Groups</h2>

      {loading ? (
        <div className="text-center">
          <div className="spinner-border text-primary" role="status"></div>
          <p className="mt-2">Fetching groups...</p>
        </div>
      ) : groups.length === 0 ? (
        <div className="alert alert-warning">No groups found.</div>
      ) : (
        <div className="table-responsive">
          <table className="table table-striped align-middle">
            <thead className="table-dark">
              <tr>
                <th>#</th>
                <th>Group Name</th>
                <th>Total Members</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group, index) => (
                <tr key={group.id}>
                  <td>{index + 1}</td>
                  <td>{group.name}</td>
                  <td>{group.participants}</td>
                  <td>
                    <button
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => extractMembers(group.id, group.name)}
                      disabled={extractingId === group.id}
                    >
                      {extractingId === group.id ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-1"></span>
                          Extracting...
                        </>
                      ) : (
                        "Extract Members"
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      <div
        className="modal fade"
        id="membersModal"
        tabIndex="-1"
        aria-labelledby="membersModalLabel"
        aria-hidden="true"
      >
        <div className="modal-dialog modal-lg modal-dialog-scrollable">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title" id="membersModalLabel">
                📄 Members of Group: {selectedGroup}
              </h5>
              <button type="button" className="btn-close" data-bs-dismiss="modal"></button>
            </div>

            <div className="modal-body">
              <div className="d-flex justify-content-between mb-3">
                <input
                  type="text"
                  className="form-control w-50"
                  placeholder="🔍 Search by phone or name"
                  value={searchTerm}
                  onChange={handleSearch}
                />
                <div>
                  <input
                    type="checkbox"
                    className="form-check-input me-2"
                    checked={selectAll}
                    onChange={toggleSelectAll}
                    id="selectAll"
                  />
                  <label for="selectAll" className="form-check-label">Select All</label>
                </div>
              </div>

              <ul className="list-group">
                {filteredMembers.map((member, idx) => (
                  <li key={member.id} className="list-group-item d-flex align-items-center">
                    <input
                      type="checkbox"
                      className="form-check-input me-2"
                      checked={selectedMembers.has(member.id)}
                      onChange={() => toggleMember(member.id)}
                    />
                    <span>{idx + 1}. {member.id}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="modal-footer">
              <button className="btn btn-secondary" data-bs-dismiss="modal">
                Close
              </button>
              <button
                className="btn btn-success"
                onClick={downloadCSV}
                disabled={selectedMembers.size === 0}
              >
                📥 Download CSV
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Groups;
