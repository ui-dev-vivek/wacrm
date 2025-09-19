// server/index.js

const express = require("express");
const cors = require("cors");
const { getQRCode, isReady } = require("./services/whatsapp");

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

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server is running at http://localhost:${PORT}`);
});
