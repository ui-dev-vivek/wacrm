const express = require("express");
const router = express.Router();
const multer = require("multer");
const fs = require("fs/promises"); // Using promises API
const path = require("path");
const { MessageMedia } = require("whatsapp-web.js");
const { client } = require("../services/whatsapp");
const { v4: uuidv4 } = require("uuid");

// Enhanced Anti-ban configuration
const BULK_SEND_CONFIG = {
  MIN_DELAY: 4000, // 4 seconds
  MAX_DELAY: 8000, // 12 seconds
  MESSAGES_PER_HOUR: 60, // Reduced from 30 for safety
  TYPING_INDICATOR: true,
  MAX_RETRIES: 1,
  TYPING_DURATION: {
    min: 1000, // 1 second
    max: 3000, // 3 seconds
  },
};

// Enhanced file upload configuration
const upload = multer({
  storage: multer.diskStorage({
    destination: async (req, file, cb) => {
      const uploadDir = path.join(__dirname, "uploads");
      try {
        await fs.mkdir(uploadDir, { recursive: true });
        cb(null, uploadDir);
      } catch (err) {
        cb(err);
      }
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname) || ".tmp";
      cb(null, `${uuidv4()}${ext}`);
    },
  }),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("❌ Invalid file type. Only images are allowed"));
    }
  },
});

// Generate random delay with more human-like distribution
const getRandomDelay = () => {
  const baseDelay =
    Math.floor(
      Math.random() *
        (BULK_SEND_CONFIG.MAX_DELAY - BULK_SEND_CONFIG.MIN_DELAY + 1)
    ) + BULK_SEND_CONFIG.MIN_DELAY;
  // Add occasional longer delays (human-like behavior)
  return Math.random() > 0.9 ? baseDelay * 2 : baseDelay;
};

// Persistent message queue
const MESSAGE_QUEUE_FILE = path.join(__dirname, "message-queue.json");
let messageQueue = [];

// Load queue from file
const loadQueue = async () => {
  try {
    const data = await fs.readFile(MESSAGE_QUEUE_FILE, "utf8");
    messageQueue = JSON.parse(data);
  } catch (err) {
    if (err.code !== "ENOENT") {
      console.error("Error loading queue:", err);
    }
    messageQueue = [];
  }
};

// Save queue to file
const saveQueue = async () => {
  try {
    await fs.writeFile(MESSAGE_QUEUE_FILE, JSON.stringify(messageQueue));
  } catch (err) {
    console.error("Error saving queue:", err);
  }
};

// Initialize queue
loadQueue();

let isProcessingQueue = false;

const processQueue = async () => {
  if (isProcessingQueue || messageQueue.length === 0) return;

  isProcessingQueue = true;
  const messageTask = messageQueue.shift();
  await saveQueue();

  try {
    const {
      number,
      message,
      media,
      resolve,
      taskId,
      delay,
      retries = 0,
    } = messageTask;
    const chatId = `${number}@c.us`;

    console.log(`[${taskId}] Waiting ${delay}ms before sending to ${number}`);
    await new Promise((res) => setTimeout(res, delay));

    // Enhanced typing simulation
    if (BULK_SEND_CONFIG.TYPING_INDICATOR) {
      const typingDuration =
        BULK_SEND_CONFIG.TYPING_DURATION.min +
        Math.random() *
          (BULK_SEND_CONFIG.TYPING_DURATION.max -
            BULK_SEND_CONFIG.TYPING_DURATION.min);

      const chat = await client.getChatById(chatId);
      await chat.sendStateTyping();
      await new Promise((res) => setTimeout(res, typingDuration));
      await chat.clearState();
    }

    const isRegistered = await client.isRegisteredUser(chatId);
    if (!isRegistered) throw new Error("Number not registered");

    // Send message with or without media
    if (media) {
      await client.sendMessage(chatId, media, { caption: message });
    } else {
      await client.sendMessage(chatId, message);
    }

    console.log(`[${taskId}] ✅ Sent to: ${number}`);
    resolve({ success: true, number, taskId });
  } catch (error) {
    console.error(
      `[${messageTask.taskId}] ❌ Failed for ${messageTask.number}: ${error.message}`
    );

    // Retry logic
    if (messageTask.retries < BULK_SEND_CONFIG.MAX_RETRIES) {
      console.log(
        `[${messageTask.taskId}] Retrying (${messageTask.retries + 1}/${
          BULK_SEND_CONFIG.MAX_RETRIES
        })`
      );
      messageQueue.unshift({
        ...messageTask,
        retries: messageTask.retries + 1,
        delay: getRandomDelay(),
      });
    } else {
      messageTask.reject({
        success: false,
        number: messageTask.number,
        error: error.message,
        taskId: messageTask.taskId,
      });
    }
  } finally {
    await saveQueue();
    isProcessingQueue = false;
    process.nextTick(processQueue);
  }
};

// POST /api/messages/send-bulk
router.post("/send-bulk", upload.single("file"), async (req, res) => {
  try {
    let { numbers, message } = req.body;
    const file = req.file;

    // Parse numbers if it's a JSON string (from FormData)
    if (typeof numbers === "string") {
      try {
        numbers = JSON.parse(numbers);
      } catch (e) {
        return res.status(400).json({
          success: false,
          message: "Invalid numbers format.",
        });
      }
    }

    if (!Array.isArray(numbers) || numbers.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid array of numbers.",
      });
    }

    // Require either message or file
    if ((!message || message.trim() === "") && !file) {
      return res.status(400).json({
        success: false,
        message: "Either message or file is required.",
      });
    }

    // Enhanced number validation
    const validNumbers = numbers
      .map((n) => n.toString().trim().replace(/^\+/, ""))
      .filter((n) => /^91\d{10}$/.test(n));

    if (validNumbers.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid Indian WhatsApp numbers found.",
      });
    }

    // Prepare media if file is provided
    let media = null;
    if (file) {
      try {
        media = MessageMedia.fromFilePath(file.path);
      } catch (error) {
        console.error("Error creating media:", error);
        return res.status(400).json({
          success: false,
          message: "Invalid file format or corrupted file.",
        });
      }
    }

    // Create send tasks with enhanced tracking
    const tasks = validNumbers.map((number) => {
      const taskId = uuidv4().substring(0, 8);
      const delay = getRandomDelay();

      return new Promise((resolve, reject) => {
        messageQueue.push({
          number,
          message: message ? message.trim() : "",
          media: media,
          resolve,
          reject,
          taskId,
          delay,
          timestamp: new Date().toISOString(),
        });
      });
    });

    await saveQueue();
    processQueue();

    const results = await Promise.allSettled(tasks);

    const successful = results.filter((r) => r.status === "fulfilled");
    const failed = results.filter((r) => r.status === "rejected");

    // Clean up uploaded file
    if (file) {
      try {
        await fs.unlink(file.path);
      } catch (cleanupError) {
        console.warn("Failed to clean up uploaded file:", cleanupError);
      }
    }

    return res.json({
      success: true,
      sentCount: successful.length,
      failedCount: failed.length,
      failedNumbers: failed.map((r) => r.reason?.number || r.value?.number),
      message: `✅ ${successful.length} sent, ❌ ${failed.length} failed.`,
    });
  } catch (err) {
    console.error("❌ Error sending bulk messages:", err);

    // Clean up file on error
    if (req.file) {
      try {
        await fs.unlink(req.file.path);
      } catch (cleanupError) {
        console.warn(
          "Failed to clean up uploaded file on error:",
          cleanupError
        );
      }
    }

    return res.status(500).json({
      success: false,
      message: "Server error while sending messages.",
      error: err.message,
    });
  }
});

// POST /api/messages/send
router.post("/send", upload.single("image"), async (req, res) => {
  const { number, message } = req.body;

  if (!number || !/^91\d{10}$/.test(number)) {
    return res.status(400).json({
      success: false,
      message:
        "❌ Invalid Indian number. Must start with 91 and be 12 digits total.",
    });
  }

  const chatId = `${number}@c.us`;
  let filePath = null;

  try {
    const isRegistered = await client.isRegisteredUser(chatId);
    if (!isRegistered) {
      return res.status(404).json({
        success: false,
        message: "❌ This number is not on WhatsApp.",
      });
    }

    if (req.file) {
      filePath = path.resolve(req.file.path);
      const media = await MessageMedia.fromFilePath(filePath);

      // Simulate typing for media messages
      if (BULK_SEND_CONFIG.TYPING_INDICATOR) {
        const chat = await client.getChatById(chatId);
        await chat.sendStateTyping();
        await new Promise((res) => setTimeout(res, 2000));
        await chat.clearState();
      }

      await client.sendMessage(chatId, media, {
        caption: message || "",
      });
    } else {
      if (!message || typeof message !== "string" || message.trim() === "") {
        return res.status(400).json({
          success: false,
          message: "❌ Text message is required when no image is attached",
        });
      }

      // Simulate typing for text messages
      if (BULK_SEND_CONFIG.TYPING_INDICATOR) {
        const chat = await client.getChatById(chatId);
        await chat.sendStateTyping();
        await new Promise((res) =>
          setTimeout(res, 1000 + Math.random() * 2000)
        );
        await chat.clearState();
      }

      await client.sendMessage(chatId, message);
    }

    return res.json({
      success: true,
      message: "✅ Message sent successfully!",
    });
  } catch (err) {
    console.error("❌ Error sending message:", err);
    return res.status(500).json({
      success: false,
      message: "🚫 Failed to send message: " + err.message,
    });
  } finally {
    if (filePath) {
      try {
        await fs.unlink(filePath).catch(() => {});
      } catch (unlinkErr) {
        console.error("❌ Failed to delete temp file:", unlinkErr.message);
      }
    }
  }
});

module.exports = router;
