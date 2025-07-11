// src/components/Navbar.jsx
import React from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

const Navbar = () => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await axios.get("http://localhost:5000/api/auth/logout");
      navigate("/");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <nav className="navbar navbar-dark bg-dark px-4 d-flex justify-content-between">
      <span className="navbar-brand mb-0 h1 text-white">📱 WhatsApp CRM</span>
      <button className="btn btn-outline-light btn-sm" onClick={handleLogout}>
        🔒 Logout
      </button>
    </nav>
  );
};

export default Navbar;
