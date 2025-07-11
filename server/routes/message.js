const express = require("express");
const router = express.Router();
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const mime = require("mime-types");
const { MessageMedia } = require("whatsapp-web.js");
const { client } = require("../services/whatsapp");

// Setup multer for image upload with file size limit
const upload = multer({
  dest: "uploads/",
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB file size limit
    files: 1 // Allow only 1 file
  },
  fileFilter: (req, file, cb) => {
    // Validate file types
    const allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('❌ Invalid file type. Only images are allowed'));
    }
  }
});

router.post("/send", upload.single("image"), async (req, res) => {
  const { number, message } = req.body;

  // Validate phone number format
  if (!number || !/^91\d{10}$/.test(number)) {
    return res.status(400).json({ 
      success: false, 
      message: "❌ Invalid Indian number. Must start with 91 and be 12 digits total." 
    });
  }

  const chatId = `${number}@c.us`;
  let filePath = null;

  try {
    // Validate WhatsApp registration
    const isRegistered = await client.isRegisteredUser(chatId);
    if (!isRegistered) {
      return res.status(404).json({ 
        success: false, 
        message: "❌ This number is not on WhatsApp." 
      });
    }

    // Handle file upload if exists
    if (req.file) {
      filePath = path.resolve(req.file.path);
      const media = MessageMedia.fromFilePath(filePath);
      
      // Send message with media
      await client.sendMessage(chatId, media, {
        caption: message || ""
      });
    } else {
      // Validate text message exists
      if (!message || typeof message !== 'string' || message.trim() === '') {
        return res.status(400).json({
          success: false,
          message: "❌ Text message is required when no image is attached"
        });
      }
      
      // Send plain text message
      await client.sendMessage(chatId, message);
    }

    return res.json({ 
      success: true, 
      message: "✅ Message sent successfully!" 
    });
  } catch (err) {
    console.error("❌ Error sending message:", err);
    return res.status(500).json({ 
      success: false, 
      message: "🚫 Failed to send message: " + err.message 
    });
  } finally {
    // Cleanup uploaded files in all cases
    if (filePath && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (unlinkErr) {
        console.error("❌ Failed to delete temp file:", unlinkErr.message);
      }
    }
  }
});

module.exports = router;