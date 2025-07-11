import React from "react";
import { Link } from "react-router-dom";

const Dashboard = () => {
  return (
    <div className="container py-5">
      <h2 className="mb-4">📊 WhatsApp CRM Dashboard</h2>
      <div className="row g-3">
        <div className="col-md-6">
          <Link to="/bulk-message" className="btn btn-primary w-100">📤 Send Bulk Message</Link>
        </div>
        <div className="col-md-6">
          <Link to="/send-message" className="btn btn-secondary w-100">📨 Send to Number</Link>
        </div>
        <div className="col-md-6">
          <Link to="/groups" className="btn btn-success w-100">👥 Show Groups</Link>
        </div>
        <div className="col-md-6">
          <Link to="/extract-members" className="btn btn-warning w-100">📋 Extract Group Members</Link>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
