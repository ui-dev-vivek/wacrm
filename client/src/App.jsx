import { Route, BrowserRouter as Router, Routes } from "react-router-dom";
import DashboardLayout from "./components/DashboardLayout";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";

import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import BulkMessage from "./pages/BulkMessage"; // <- real component
import ExtractMembers from "./pages/ExtractMembers"; // <- real component
import Groups from "./pages/Groups"; // <- real component
import SendMessage from "./pages/SendMessage"; // <- real component
import Templates from "./pages/Templates"; // <- templates component

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/*" element={
          <DashboardLayout>
            <Routes>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/bulk-message" element={<BulkMessage />} />
              <Route path="/send-message" element={<SendMessage />} />
              <Route path="/groups" element={<Groups />} />
              <Route path="/extract-members" element={<ExtractMembers />} />
              <Route path="/templates" element={<Templates />} />
            </Routes>
          </DashboardLayout>
        } />
      </Routes>
      <ToastContainer 
        position="top-right" 
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
    </Router>
  );
}

export default App;
