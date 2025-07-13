// server/routes/auth.js
const express = require("express");
const fs = require("fs-extra");
const path = require("path");
const router = express.Router();

const SESSION_ID = "whatsapp-crm-session";
const SESSION_PATH = path.join(__dirname, "..", ".wwebjs_auth", SESSION_ID);

router.get("/logout", async (req, res) => {
  try {
    if (await fs.pathExists(SESSION_PATH)) {
      await fs.remove(SESSION_PATH);
      console.log("🗑️ Session deleted successfully.");

      res.json({ success: true, message: "Logged out. Please restart the app." });

      // Gracefully exit after response is sent
      setTimeout(() => {
        console.log("🛑 Exiting server...");
        process.exit(0); // Use PM2 or nodemon to auto-restart
      }, 1000);
    } else {
      console.log("⚠️ No session found to delete.");
      res.json({ success: false, message: "No session found to delete." });
    }
  } catch (error) {
    console.error("❌ Logout failed:", error);
    res.status(500).json({ success: false, message: "Logout failed", error: error.message });
  }
});

module.exports = router;
