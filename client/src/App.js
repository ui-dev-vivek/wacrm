// src/pages/Dashboard.jsx
import React from "react";
import Navbar from "../components/Navbar";
import { Link } from "react-router-dom";

const Dashboard = () => {
  return (
    <>
      <Navbar />
      <div className="container py-5">
        <h2>📊 Dashboard</h2>
        <div className="list-group mt-4">
          <Link to="/bulk-message" className="list-group-item list-group-item-action">
            📤 Send Bulk Message
          </Link>
          <Link to="/send-message" className="list-group-item list-group-item-action">
            📩 Send Message to Number
          </Link>
          <Link to="/groups" className="list-group-item list-group-item-action">
            👥 Show Groups
          </Link>
          <Link to="/extract-members" className="list-group-item list-group-item-action">
            🧲 Extract Group Members
          </Link>
        </div>
      </div>
    </>
  );
};

export default Dashboard;
