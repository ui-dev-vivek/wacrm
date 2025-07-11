import React from "react";
import { BrowserRouter as Router, Routes, Route, useNavigate } from "react-router-dom";
import axios from "axios";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import BulkMessage from "./pages/BulkMessage";
import SendMessage from "./pages/SendMessage";
import Groups from "./pages/Groups";
import ExtractMembers from "./pages/ExtractMembers";

const Navbar = () => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await axios.get("http://localhost:5000/api/auth/logout");
      navigate("/");
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  return (
    <nav className="navbar navbar-dark bg-dark px-4 d-flex justify-content-between">
      <span className="navbar-brand mb-0 h1 text-white">📱 WhatsApp CRM</span>
      <button onClick={handleLogout} className="btn btn-outline-light btn-sm">
        🔒 Logout
      </button>
    </nav>
  );
};

function App() {
  return (
    <Router>
      <Navbar />
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/bulk-message" element={<BulkMessage />} />
        <Route path="/send-message" element={<SendMessage />} />
        <Route path="/groups" element={<Groups />} />
        <Route path="/extract-members" element={<ExtractMembers />} />
      </Routes>
    </Router>
  );
}

export default App;
