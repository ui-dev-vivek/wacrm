import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Navbar from "./components/Navbar";

import BulkMessage from "./pages/BulkMessage";        // <- real component
import SendMessage from "./pages/SendMessage";        // <- real component
import Groups from "./pages/Groups";                  // <- real component
import ExtractMembers from "./pages/ExtractMembers";  // <- real component
import 'react-toastify/dist/ReactToastify.css';
import { ToastContainer } from 'react-toastify';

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
      <ToastContainer position="top-right" autoClose={2000} />
    </Router>
  );
}

export default App;
