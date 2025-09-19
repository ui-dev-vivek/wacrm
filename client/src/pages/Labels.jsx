import axios from "axios";
import { useCallback, useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const Labels = () => {
  const [labels, setLabels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('add'); // add, edit
  const [currentLabel, setCurrentLabel] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    color: "#3B82F6",
    description: ""
  });

  const predefinedColors = [
    "#3B82F6", "#10B981", "#F59E0B", "#EF4444", 
    "#8B5CF6", "#F97316", "#06B6D4", "#84CC16",
    "#EC4899", "#6B7280", "#14B8A6", "#A855F7"
  ];

  const fetchLabels = useCallback(async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_BASE_URL}/api/labels`);
      setLabels(response.data);
    } catch (error) {
      console.error("Error fetching labels:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLabels();
  }, [fetchLabels]);

  const handleAddLabel = () => {
    setFormData({
      name: "",
      color: "#3B82F6",
      description: ""
    });
    setCurrentLabel(null);
    setModalType('add');
    setShowModal(true);
  };

  const handleEditLabel = (label) => {
    setFormData({
      name: label.name,
      color: label.color,
      description: label.description || ""
    });
    setCurrentLabel(label);
    setModalType('edit');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      if (modalType === 'add') {
        await axios.post(`${API_BASE_URL}/api/labels`, formData);
      } else {
        await axios.put(`${API_BASE_URL}/api/labels/${currentLabel.id}`, formData);
      }
      
      setShowModal(false);
      fetchLabels();
    } catch (error) {
      console.error("Error saving label:", error);
      alert("Error saving label: " + (error.response?.data?.error || error.message));
    }
  };

  const handleDeleteLabel = async (labelId) => {
    if (window.confirm("Are you sure you want to delete this label?")) {
      try {
        await axios.delete(`${API_BASE_URL}/api/labels/${labelId}`);
        fetchLabels();
      } catch (error) {
        console.error("Error deleting label:", error);
        alert("Error deleting label: " + (error.response?.data?.error || error.message));
      }
    }
  };

  return (
    <>
      <style>{`
        .labels-container {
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

        .labels-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
          gap: 1.5rem;
        }

        .label-card {
          background: white;
          border-radius: 12px;
          padding: 1.5rem;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
          transition: transform 0.2s, box-shadow 0.2s;
        }

        .label-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.12);
        }

        .label-header {
          display: flex;
          align-items: center;
          margin-bottom: 1rem;
        }

        .label-color {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          margin-right: 0.75rem;
          border: 2px solid #e5e7eb;
        }

        .label-name {
          font-size: 1.1rem;
          font-weight: 600;
          color: #1f2937;
          flex: 1;
        }

        .label-count {
          background: #f3f4f6;
          color: #6b7280;
          padding: 0.25rem 0.5rem;
          border-radius: 12px;
          font-size: 0.75rem;
          font-weight: 500;
        }

        .label-description {
          color: #6b7280;
          font-size: 0.875rem;
          margin-bottom: 1rem;
          line-height: 1.4;
        }

        .label-actions {
          display: flex;
          gap: 0.5rem;
        }

        .btn-action {
          padding: 0.25rem 0.5rem;
          border: none;
          border-radius: 4px;
          font-size: 0.75rem;
          cursor: pointer;
          transition: all 0.2s;
        }

        .btn-edit {
          background: #3b82f6;
          color: white;
        }

        .btn-edit:hover {
          background: #2563eb;
        }

        .btn-delete {
          background: #dc2626;
          color: white;
        }

        .btn-delete:hover {
          background: #b91c1c;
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
          max-width: 500px;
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

        .color-picker-grid {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 0.5rem;
          margin-top: 0.5rem;
        }

        .color-option {
          width: 40px;
          height: 40px;
          border-radius: 8px;
          border: 2px solid transparent;
          cursor: pointer;
          transition: all 0.2s;
        }

        .color-option:hover {
          transform: scale(1.1);
        }

        .color-option.selected {
          border-color: #374151;
          transform: scale(1.1);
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

        .add-label-card {
          background: linear-gradient(135deg, #16a34a 0%, #22c55e 100%);
          color: white;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: transform 0.2s;
        }

        .add-label-card:hover {
          transform: translateY(-2px);
        }

        .add-icon {
          font-size: 2rem;
          margin-bottom: 0.5rem;
        }
      `}</style>

      <div className="labels-container">
        <div className="container-fluid">
          {/* Page Header */}
          <div className="page-header">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <h1 className="page-title">🏷️ Labels Management</h1>
                <p className="text-muted">Organize customers with custom labels</p>
              </div>
              <button 
                className="btn btn-success"
                onClick={handleAddLabel}
              >
                ➕ Add Label
              </button>
            </div>
          </div>

          {/* Labels Grid */}
          {loading ? (
            <div className="loading-spinner">
              <div className="spinner-border text-success" />
              <p>Loading labels...</p>
            </div>
          ) : (
            <div className="labels-grid">
              {/* Add Label Card */}
              <div className="label-card add-label-card" onClick={handleAddLabel}>
                <div className="add-icon">➕</div>
                <div>Add New Label</div>
              </div>

              {/* Existing Labels */}
              {labels.map(label => (
                <div key={label.id} className="label-card">
                  <div className="label-header">
                    <div 
                      className="label-color" 
                      style={{ backgroundColor: label.color }}
                    />
                    <div className="label-name">{label.name}</div>
                    <div className="label-count">
                      {label.customer_count} customer{label.customer_count !== 1 ? 's' : ''}
                    </div>
                  </div>
                  
                  {label.description && (
                    <div className="label-description">
                      {label.description}
                    </div>
                  )}
                  
                  <div className="label-actions">
                    <button
                      className="btn-action btn-edit"
                      onClick={() => handleEditLabel(label)}
                    >
                      ✏️ Edit
                    </button>
                    <button
                      className="btn-action btn-delete"
                      onClick={() => handleDeleteLabel(label.id)}
                      disabled={label.customer_count > 0}
                    >
                      🗑️ Delete
                    </button>
                  </div>
                </div>
              ))}

              {labels.length === 0 && (
                <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
                  <h4>No labels created yet</h4>
                  <p>Create your first label to organize customers</p>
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
                  {modalType === 'add' ? '➕ Add Label' : '✏️ Edit Label'}
                </h5>
                <button 
                  className="btn btn-link text-white p-0"
                  onClick={() => setShowModal(false)}
                >
                  ✕
                </button>
              </div>
              
              <div className="modal-body">
                <form onSubmit={handleSubmit}>
                  <div className="form-group">
                    <label className="form-label">Label Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                      required
                      placeholder="e.g. VIP Customer"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Color</label>
                    <input
                      type="color"
                      className="form-control"
                      value={formData.color}
                      onChange={(e) => setFormData({...formData, color: e.target.value})}
                      style={{ height: '50px' }}
                    />
                    
                    <div className="color-picker-grid">
                      {predefinedColors.map(color => (
                        <div
                          key={color}
                          className={`color-option ${formData.color === color ? 'selected' : ''}`}
                          style={{ backgroundColor: color }}
                          onClick={() => setFormData({...formData, color})}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Description</label>
                    <textarea
                      className="form-control"
                      rows="3"
                      value={formData.description}
                      onChange={(e) => setFormData({...formData, description: e.target.value})}
                      placeholder="Optional description for this label"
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
                      {modalType === 'add' ? 'Create Label' : 'Update Label'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default Labels;