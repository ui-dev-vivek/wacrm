import { Route, BrowserRouter as Router, Routes } from "react-router-dom";
import DashboardLayout from "./components/DashboardLayout";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import './App.css';

import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import EnhancedBulkMessage from "./pages/EnhancedBulkMessage"; // <- enhanced CMS integrated component
import Customers from "./pages/Customers"; // <- customers component
import Labels from "./pages/Labels"; // <- labels component
import CustomerGroups from "./pages/CustomerGroups"; // <- customer groups component
import Reminders from "./pages/Reminders"; // <- reminders component
import ImportExport from "./pages/ImportExport"; // <- import/export component
import Analytics from "./pages/Analytics"; // <- analytics dashboard component
import ExtractMembers from "./pages/ExtractMembers"; // <- real component
import WhatsAppGroups from "./pages/WhatsAppGroups"; // <- whatsapp groups component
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
              <Route path="/customers" element={<Customers />} />
              <Route path="/labels" element={<Labels />} />
              <Route path="/customer-groups" element={<CustomerGroups />} />
              <Route path="/reminders" element={<Reminders />} />
              <Route path="/import-export" element={<ImportExport />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/bulk-message" element={<EnhancedBulkMessage />} />
              <Route path="/send-message" element={<SendMessage />} />
              <Route path="/groups" element={<WhatsAppGroups />} />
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
