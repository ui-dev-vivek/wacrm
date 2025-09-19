import axios from "axios";
import { useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const WhatsAppGroups = () => {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [whatsappStatus, setWhatsappStatus] = useState("initializing");

  useEffect(() => {
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    try {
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
      setGroups(res.data);

    } catch (error) {
      console.error("❌ Error fetching groups:", error);
      setWhatsappStatus("error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '2rem', backgroundColor: '#f8fafc', minHeight: '100vh' }}>
      <div className="container-fluid">
        <div className="d-flex justify-content-between align-items-center mb-4">
          <div>
            <h1 style={{ color: '#16a34a', fontSize: '2.25rem', fontWeight: '700' }}>
              📱 WhatsApp Groups
            </h1>
            <p className="text-muted">Manage and extract members from WhatsApp groups</p>
          </div>
        </div>

        {whatsappStatus !== "authenticated" ? (
          <div className="alert alert-warning">
            <h4>WhatsApp Not Connected</h4>
            <p>Please authenticate WhatsApp Web to view groups.</p>
            <p>Status: <strong>{whatsappStatus}</strong></p>
          </div>
        ) : loading ? (
          <div className="text-center">
            <div className="spinner-border text-success" />
            <p>Loading WhatsApp groups...</p>
          </div>
        ) : groups.length === 0 ? (
          <div className="alert alert-info">
            <h4>No Groups Found</h4>
            <p>No WhatsApp groups available at the moment.</p>
          </div>
        ) : (
          <div className="row">
            {groups.map((group, index) => (
              <div key={index} className="col-md-4 mb-3">
                <div className="card">
                  <div className="card-body">
                    <h5 className="card-title">{group.name || `Group ${index + 1}`}</h5>
                    <p className="card-text">
                      <small className="text-muted">
                        {group.participants} participants
                      </small>
                    </p>
                    <button 
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        // This would extract members from the group
                        console.log("Extract members from", group.name);
                      }}
                    >
                      Extract Members
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default WhatsAppGroups;