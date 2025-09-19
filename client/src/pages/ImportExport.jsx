import axios from "axios";
import { useCallback, useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const ImportExport = () => {
  const [activeTab, setActiveTab] = useState('import');
  const [stats, setStats] = useState({});
  
  // Import state
  const [importFile, setImportFile] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [validationResult, setValidationResult] = useState(null);
  const [isValidating, setIsValidating] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  
  // Export state
  const [exportFilters, setExportFilters] = useState({
    format: 'csv',
    include_labels: false,
    include_groups: false,
    status: 'all',
    label_ids: '',
    group_ids: ''
  });
  const [labels, setLabels] = useState([]);
  const [groups, setGroups] = useState([]);
  const [isExporting, setIsExporting] = useState(false);

  const fetchStats = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/import-export/stats`);
      setStats(response.data);
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  }, []);

  const fetchLabels = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/labels`);
      setLabels(response.data);
    } catch (error) {
      console.error("Error fetching labels:", error);
    }
  }, []);

  const fetchGroups = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/customer-groups`);
      setGroups(response.data);
    } catch (error) {
      console.error("Error fetching groups:", error);
    }
  }, []);

  useEffect(() => {
    fetchStats();
    fetchLabels();
    fetchGroups();
  }, [fetchStats, fetchLabels, fetchGroups]);

  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (file) {
      setImportFile(file);
      setImportResult(null);
      setValidationResult(null);
    }
  };

  const handleValidateFile = async () => {
    if (!importFile) {
      alert('Please select a CSV file first');
      return;
    }

    setIsValidating(true);
    const formData = new FormData();
    formData.append('csvFile', importFile);

    try {
      const response = await axios.post(`${API_BASE_URL}/api/import-export/customers/validate`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      setValidationResult(response.data);
    } catch (error) {
      console.error('Validation error:', error);
      alert('Error validating file: ' + (error.response?.data?.error || error.message));
    } finally {
      setIsValidating(false);
    }
  };

  const handleImportFile = async () => {
    if (!importFile) {
      alert('Please select a CSV file first');
      return;
    }

    if (!validationResult || validationResult.issues_found > 0) {
      if (!window.confirm('There are validation issues. Continue with import anyway?')) {
        return;
      }
    }

    setIsImporting(true);
    const formData = new FormData();
    formData.append('csvFile', importFile);

    try {
      const response = await axios.post(`${API_BASE_URL}/api/import-export/customers`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      setImportResult(response.data);
      fetchStats(); // Refresh stats after import
    } catch (error) {
      console.error('Import error:', error);
      alert('Error importing file: ' + (error.response?.data?.error || error.message));
    } finally {
      setIsImporting(false);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/import-export/template`, {
        responseType: 'blob'
      });
      
      const blob = new Blob([response.data], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'customer_import_template.csv';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading template:', error);
      alert('Error downloading template: ' + error.message);
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    
    try {
      const params = new URLSearchParams();
      
      Object.keys(exportFilters).forEach(key => {
        if (exportFilters[key] && exportFilters[key] !== 'all' && exportFilters[key] !== '') {
          params.append(key, exportFilters[key]);
        }
      });

      const response = await axios.get(`${API_BASE_URL}/api/import-export/customers/export?${params}`, {
        responseType: exportFilters.format === 'json' ? 'json' : 'blob'
      });
      
      if (exportFilters.format === 'json') {
        // Download JSON
        const blob = new Blob([JSON.stringify(response.data, null, 2)], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `customers_export_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      } else {
        // Download CSV
        const blob = new Blob([response.data], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `customers_export_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      }
    } catch (error) {
      console.error('Export error:', error);
      alert('Error exporting data: ' + (error.response?.data?.error || error.message));
    } finally {
      setIsExporting(false);
    }
  };

  const resetImport = () => {
    setImportFile(null);
    setImportResult(null);
    setValidationResult(null);
    // Reset file input
    const fileInput = document.getElementById('csvFileInput');
    if (fileInput) {
      fileInput.value = '';
    }
  };

  return (
    <>
      <style>{`
        .import-export-container {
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

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1rem;
          margin-bottom: 2rem;
        }

        .stat-card {
          background: white;
          padding: 1.5rem;
          border-radius: 12px;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
          text-align: center;
        }

        .stat-number {
          font-size: 2rem;
          font-weight: 700;
          color: #1f2937;
          display: block;
        }

        .stat-label {
          font-size: 0.875rem;
          color: #6b7280;
          margin-top: 0.5rem;
        }

        .tabs-container {
          background: white;
          border-radius: 12px;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
          overflow: hidden;
        }

        .tabs-header {
          display: flex;
          border-bottom: 1px solid #e5e7eb;
        }

        .tab-button {
          flex: 1;
          padding: 1rem 2rem;
          border: none;
          background: #f9fafb;
          color: #6b7280;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
        }

        .tab-button.active {
          background: #16a34a;
          color: white;
        }

        .tab-button:hover:not(.active) {
          background: #f3f4f6;
        }

        .tab-content {
          padding: 2rem;
        }

        .form-group {
          margin-bottom: 1.5rem;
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

        .file-upload-area {
          border: 2px dashed #d1d5db;
          border-radius: 8px;
          padding: 2rem;
          text-align: center;
          margin-bottom: 1rem;
          transition: border-color 0.2s;
        }

        .file-upload-area:hover {
          border-color: #16a34a;
        }

        .file-upload-area.has-file {
          border-color: #16a34a;
          background: #f0fdf4;
        }

        .result-card {
          background: #f8fafc;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 1.5rem;
          margin-top: 1rem;
        }

        .result-card.success {
          background: #f0fdf4;
          border-color: #16a34a;
        }

        .result-card.warning {
          background: #fffbeb;
          border-color: #f59e0b;
        }

        .result-card.error {
          background: #fef2f2;
          border-color: #dc2626;
        }

        .summary-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 1rem;
          margin-bottom: 1rem;
        }

        .summary-item {
          text-align: center;
          padding: 1rem;
          background: rgba(255, 255, 255, 0.5);
          border-radius: 6px;
        }

        .summary-number {
          font-size: 1.5rem;
          font-weight: 700;
          color: #1f2937;
        }

        .summary-label {
          font-size: 0.75rem;
          color: #6b7280;
          margin-top: 0.25rem;
        }

        .issues-list {
          max-height: 200px;
          overflow-y: auto;
          background: white;
          border-radius: 6px;
          padding: 1rem;
        }

        .issue-item {
          padding: 0.5rem;
          border-bottom: 1px solid #f3f4f6;
          font-size: 0.875rem;
        }

        .filters-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1rem;
          margin-bottom: 2rem;
        }

        .checkbox-group {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }

        .checkbox-item {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .action-buttons {
          display: flex;
          gap: 1rem;
          flex-wrap: wrap;
        }

        .loading-spinner {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
        }
      `}</style>

      <div className="import-export-container">
        <div className="container-fluid">
          {/* Page Header */}
          <div className="page-header">
            <div>
              <h1 className="page-title">📊 Import / Export</h1>
              <p className="text-muted">Bulk import customers from CSV or export customer data</p>
            </div>
          </div>

          {/* Statistics */}
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-number">{stats.total_customers || 0}</span>
              <div className="stat-label">Total Customers</div>
            </div>
            <div className="stat-card">
              <span className="stat-number">{stats.imported_today || 0}</span>
              <div className="stat-label">Imported Today</div>
            </div>
            <div className="stat-card">
              <span className="stat-number">{stats.imported_this_week || 0}</span>
              <div className="stat-label">This Week</div>
            </div>
            <div className="stat-card">
              <span className="stat-number">{stats.imported_this_month || 0}</span>
              <div className="stat-label">This Month</div>
            </div>
          </div>

          {/* Tabs */}
          <div className="tabs-container">
            <div className="tabs-header">
              <button
                className={`tab-button ${activeTab === 'import' ? 'active' : ''}`}
                onClick={() => setActiveTab('import')}
              >
                📥 Import Customers
              </button>
              <button
                className={`tab-button ${activeTab === 'export' ? 'active' : ''}`}
                onClick={() => setActiveTab('export')}
              >
                📤 Export Customers
              </button>
            </div>

            <div className="tab-content">
              {activeTab === 'import' && (
                <div>
                  <h4>📥 Import Customers from CSV</h4>
                  <p className="text-muted">
                    Upload a CSV file with customer data. Required columns: name, phone. 
                    Optional: email, address.
                  </p>

                  {/* File Upload */}
                  <div className={`file-upload-area ${importFile ? 'has-file' : ''}`}>
                    <input
                      id="csvFileInput"
                      type="file"
                      accept=".csv"
                      onChange={handleFileSelect}
                      style={{ display: 'none' }}
                    />
                    
                    {importFile ? (
                      <div>
                        <p>✅ <strong>{importFile.name}</strong> selected</p>
                        <p className="text-muted">Size: {(importFile.size / 1024).toFixed(1)} KB</p>
                      </div>
                    ) : (
                      <div>
                        <p>📁 Select CSV file to upload</p>
                        <p className="text-muted">Maximum file size: 10MB</p>
                      </div>
                    )}
                    
                    <div className="action-buttons" style={{ marginTop: '1rem' }}>
                      <button
                        className="btn btn-outline-primary"
                        onClick={() => document.getElementById('csvFileInput').click()}
                      >
                        {importFile ? 'Change File' : 'Select File'}
                      </button>
                      
                      <button
                        className="btn btn-info"
                        onClick={handleDownloadTemplate}
                      >
                        📄 Download Template
                      </button>

                      {importFile && (
                        <button
                          className="btn btn-secondary"
                          onClick={resetImport}
                        >
                          ❌ Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Validation and Import Buttons */}
                  {importFile && (
                    <div className="action-buttons">
                      <button
                        className="btn btn-warning"
                        onClick={handleValidateFile}
                        disabled={isValidating}
                      >
                        {isValidating ? (
                          <div className="loading-spinner">
                            <div className="spinner-border spinner-border-sm" />
                            Validating...
                          </div>
                        ) : (
                          '🔍 Validate File'
                        )}
                      </button>

                      <button
                        className="btn btn-success"
                        onClick={handleImportFile}
                        disabled={isImporting}
                      >
                        {isImporting ? (
                          <div className="loading-spinner">
                            <div className="spinner-border spinner-border-sm" />
                            Importing...
                          </div>
                        ) : (
                          '📥 Import Customers'
                        )}
                      </button>
                    </div>
                  )}

                  {/* Validation Results */}
                  {validationResult && (
                    <div className={`result-card ${
                      validationResult.issues_found === 0 ? 'success' : 'warning'
                    }`}>
                      <h5>🔍 Validation Results</h5>
                      
                      <div className="summary-grid">
                        <div className="summary-item">
                          <div className="summary-number">{validationResult.total_rows}</div>
                          <div className="summary-label">Total Rows</div>
                        </div>
                        <div className="summary-item">
                          <div className="summary-number">{validationResult.valid_rows}</div>
                          <div className="summary-label">Valid Rows</div>
                        </div>
                        <div className="summary-item">
                          <div className="summary-number">{validationResult.issues_found}</div>
                          <div className="summary-label">Issues Found</div>
                        </div>
                        <div className="summary-item">
                          <div className="summary-number">{validationResult.duplicates_found}</div>
                          <div className="summary-label">Duplicates</div>
                        </div>
                      </div>

                      {validationResult.issues_found > 0 && (
                        <div>
                          <h6>⚠️ Issues Found:</h6>
                          <div className="issues-list">
                            {validationResult.issues.slice(0, 10).map((issue, index) => (
                              <div key={index} className="issue-item">
                                <strong>Row {issue.row}:</strong> {issue.issues.join(', ')}
                              </div>
                            ))}
                            {validationResult.issues.length > 10 && (
                              <div className="issue-item text-muted">
                                ... and {validationResult.issues.length - 10} more issues
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {validationResult.duplicates_found > 0 && (
                        <div style={{ marginTop: '1rem' }}>
                          <h6>🔄 Duplicates Found:</h6>
                          <div className="issues-list">
                            {validationResult.duplicates.slice(0, 10).map((duplicate, index) => (
                              <div key={index} className="issue-item">
                                <strong>Row {duplicate.row}:</strong> Phone {duplicate.phone} 
                                already exists ({duplicate.existing_name})
                              </div>
                            ))}
                            {validationResult.duplicates.length > 10 && (
                              <div className="issue-item text-muted">
                                ... and {validationResult.duplicates.length - 10} more duplicates
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Import Results */}
                  {importResult && (
                    <div className="result-card success">
                      <h5>✅ Import Completed!</h5>
                      
                      <div className="summary-grid">
                        <div className="summary-item">
                          <div className="summary-number">{importResult.summary.total_rows}</div>
                          <div className="summary-label">Total Rows</div>
                        </div>
                        <div className="summary-item">
                          <div className="summary-number">{importResult.summary.successful_imports}</div>
                          <div className="summary-label">Imported</div>
                        </div>
                        <div className="summary-item">
                          <div className="summary-number">{importResult.summary.duplicates_skipped}</div>
                          <div className="summary-label">Duplicates Skipped</div>
                        </div>
                        <div className="summary-item">
                          <div className="summary-number">{importResult.summary.errors}</div>
                          <div className="summary-label">Errors</div>
                        </div>
                      </div>

                      {importResult.errors && importResult.errors.length > 0 && (
                        <div>
                          <h6>❌ Errors:</h6>
                          <div className="issues-list">
                            {importResult.errors.slice(0, 10).map((error, index) => (
                              <div key={index} className="issue-item">
                                <strong>Row {error.row}:</strong> {error.error}
                              </div>
                            ))}
                            {importResult.errors.length > 10 && (
                              <div className="issue-item text-muted">
                                ... and {importResult.errors.length - 10} more errors
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'export' && (
                <div>
                  <h4>📤 Export Customer Data</h4>
                  <p className="text-muted">
                    Export customer data in CSV or JSON format with optional filters.
                  </p>

                  {/* Export Filters */}
                  <div className="filters-grid">
                    <div className="form-group">
                      <label className="form-label">Export Format</label>
                      <select
                        className="form-control"
                        value={exportFilters.format}
                        onChange={(e) => setExportFilters({...exportFilters, format: e.target.value})}
                      >
                        <option value="csv">CSV (Excel Compatible)</option>
                        <option value="json">JSON (with metadata)</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Customer Status</label>
                      <select
                        className="form-control"
                        value={exportFilters.status}
                        onChange={(e) => setExportFilters({...exportFilters, status: e.target.value})}
                      >
                        <option value="all">All Status</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Filter by Labels</label>
                      <select
                        className="form-control"
                        value={exportFilters.label_ids}
                        onChange={(e) => setExportFilters({...exportFilters, label_ids: e.target.value})}
                      >
                        <option value="">All Labels</option>
                        {labels.map(label => (
                          <option key={label.id} value={label.id}>
                            {label.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Filter by Groups</label>
                      <select
                        className="form-control"
                        value={exportFilters.group_ids}
                        onChange={(e) => setExportFilters({...exportFilters, group_ids: e.target.value})}
                      >
                        <option value="">All Groups</option>
                        {groups.map(group => (
                          <option key={group.id} value={group.id}>
                            {group.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Additional Options */}
                  <div className="form-group">
                    <label className="form-label">Additional Data</label>
                    <div className="checkbox-group">
                      <div className="checkbox-item">
                        <input
                          type="checkbox"
                          id="include_labels"
                          checked={exportFilters.include_labels}
                          onChange={(e) => setExportFilters({
                            ...exportFilters, 
                            include_labels: e.target.checked
                          })}
                        />
                        <label htmlFor="include_labels">Include customer labels</label>
                      </div>
                      <div className="checkbox-item">
                        <input
                          type="checkbox"
                          id="include_groups"
                          checked={exportFilters.include_groups}
                          onChange={(e) => setExportFilters({
                            ...exportFilters, 
                            include_groups: e.target.checked
                          })}
                        />
                        <label htmlFor="include_groups">Include customer groups</label>
                      </div>
                    </div>
                  </div>

                  {/* Export Button */}
                  <div className="action-buttons">
                    <button
                      className="btn btn-success btn-lg"
                      onClick={handleExport}
                      disabled={isExporting}
                    >
                      {isExporting ? (
                        <div className="loading-spinner">
                          <div className="spinner-border spinner-border-sm" />
                          Exporting...
                        </div>
                      ) : (
                        `📤 Export as ${exportFilters.format.toUpperCase()}`
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default ImportExport;