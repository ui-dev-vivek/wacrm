// server/index.js

const express = require("express");
const cors = require("cors");
const { getQRCode, isReady } = require("./services/whatsapp");
const database = require("./database/connection");

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

// Root route
app.get("/", (req, res) => {
  if (isReady()) {
    res.json({ status: "authenticated" });
  } else if (getQRCode()) {
    res.json({ status: "qr", qr: getQRCode() });
  } else {
    res.json({ status: "initializing" });
  }
});

// Load routes
const groupRoutes = require("./routes/groups");
app.use("/api/groups", groupRoutes);
const authRoutes = require("./routes/auth");
app.use("/api/auth", authRoutes);
const messageRoutes = require("./routes/message");
app.use("/api/message", messageRoutes);
const templateRoutes = require("./routes/templates");
app.use("/api/templates", templateRoutes);

// CMS Routes
const customerRoutes = require("./routes/customers");
app.use("/api/customers", customerRoutes);
const labelRoutes = require("./routes/labels");
app.use("/api/labels", labelRoutes);
const customerGroupRoutes = require("./routes/customer-groups");
app.use("/api/customer-groups", customerGroupRoutes);
const reminderRoutes = require("./routes/reminders");
app.use("/api/reminders", reminderRoutes);
const importExportRoutes = require("./routes/import-export");
app.use("/api/import-export", importExportRoutes);

// Enhanced Bulk Messaging Routes
const enhancedBulkRoutes = require("./routes/enhanced-bulk");
app.use("/api/bulk", enhancedBulkRoutes);

// Analytics Routes
const analyticsRoutes = require("./routes/analytics");
app.use("/api/analytics", analyticsRoutes);

// Dashboard Routes
const dashboardRoutes = require("./routes/dashboard");
app.use("/api/dashboard", dashboardRoutes);

// Initialize CMS database
async function initializeDatabase() {
  try {
    await database.connect();
    console.log("✅ CMS Database initialized successfully");
  } catch (error) {
    console.error("❌ Failed to initialize CMS database:", error);
  }
}

// Start server
async function startServer() {
  await initializeDatabase();
  
  app.listen(PORT, () => {
    console.log(`🚀 Server is running at http://localhost:${PORT}`);
  });
}

startServer();
