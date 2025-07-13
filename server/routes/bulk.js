const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const multer = require('multer');
const path = require('path');
const { MessageMedia } = require('whatsapp-web.js');
const { client } = require('./services/whatsapp');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs/promises');

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*"
  }
});

// Anti-ban configuration
const BULK_SEND_CONFIG = {
  MIN_DELAY: 4000,
  MAX_DELAY: 12000,
  TYPING_INDICATOR: true,
  TYPING_DURATION: { min: 1000, max: 3000 }
};

// Track active sessions
const activeSessions = new Map();

const getRandomDelay = () => {
  return Math.floor(Math.random() * (BULK_SEND_CONFIG.MAX_DELAY - BULK_SEND_CONFIG.MIN_DELAY + 1)) + BULK_SEND_CONFIG.MIN_DELAY;
};

// Socket.io connection
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  socket.on('startBulkSend', (sessionId) => {
    activeSessions.set(sessionId, socket.id);
  });
  
  socket.on('disconnect', () => {
    for (const [sessionId, socketId] of activeSessions.entries()) {
      if (socketId === socket.id) {
        activeSessions.delete(sessionId);
      }
    }
  });
});

// Send progress update
const sendProgressUpdate = (sessionId, data) => {
  const socketId = activeSessions.get(sessionId);
  if (socketId) {
    io.to(socketId).emit('progressUpdate', data);
  }
};

// Bulk send endpoint
app.post("/api/messages/send-bulk", express.json(), async (req, res) => {
  const { numbers, message, sessionId } = req.body;

  if (!Array.isArray(numbers) || numbers.length === 0) {
    return res.status(400).json({ success: false, message: "Please provide a valid array of numbers." });
  }

  if (!message?.trim()) {
    return res.status(400).json({ success: false, message: "Message is required." });
  }

  const validNumbers = numbers.map(n => n.toString().trim().replace(/^\+/, '')).filter(n => /^91\d{10}$/.test(n));

  if (validNumbers.length === 0) {
    return res.status(400).json({ success: false, message: "No valid Indian WhatsApp numbers found." });
  }

  res.json({ success: true, message: "Bulk send started", total: validNumbers.length });

  // Process numbers sequentially with updates
  for (const [index, number] of validNumbers.entries()) {
    const taskId = uuidv4().substring(0, 8);
    const delay = getRandomDelay();
    
    try {
      sendProgressUpdate(sessionId, {
        number,
        status: 'waiting',
        delay,
        taskId,
        progress: index + 1,
        total: validNumbers.length
      });

      await new Promise(res => setTimeout(res, delay));

      const chatId = `${number}@c.us`;
      
      sendProgressUpdate(sessionId, {
        number,
        status: 'checking',
        taskId
      });

      const isRegistered = await client.isRegisteredUser(chatId);
      if (!isRegistered) throw new Error("Number not registered");

      if (BULK_SEND_CONFIG.TYPING_INDICATOR) {
        sendProgressUpdate(sessionId, {
          number,
          status: 'typing',
          taskId
        });

        const typingDuration = BULK_SEND_CONFIG.TYPING_DURATION.min + 
          Math.random() * (BULK_SEND_CONFIG.TYPING_DURATION.max - BULK_SEND_CONFIG.TYPING_DURATION.min);
        
        const chat = await client.getChatById(chatId);
        await chat.sendStateTyping();
        await new Promise(res => setTimeout(res, typingDuration));
        await chat.clearState();
      }

      sendProgressUpdate(sessionId, {
        number,
        status: 'sending',
        taskId
      });

      await client.sendMessage(chatId, message.trim());

      sendProgressUpdate(sessionId, {
        number,
        status: 'sent',
        taskId
      });

    } catch (error) {
      sendProgressUpdate(sessionId, {
        number,
        status: 'failed',
        error: error.message,
        taskId
      });
    }
  }

  sendProgressUpdate(sessionId, { status: 'complete' });
});

// File upload setup
const upload = multer({
  dest: "uploads/",
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    cb(null, allowedMimes.includes(file.mimetype));
  }
});


httpServer.listen(3000, () => console.log('Server running on port 3000'));