const express = require('express');
const multer = require('multer');
const path = require('path');
const { MessageMedia } = require('whatsapp-web.js');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs/promises');

const router = express.Router();

// Anti-ban configuration
const BULK_SEND_CONFIG = {
  MIN_DELAY: 4000,
  MAX_DELAY: 12000,
  TYPING_INDICATOR: true,
  TYPING_DURATION: { min: 1000, max: 3000 }
};

const getRandomDelay = () => {
  return Math.floor(Math.random() * (BULK_SEND_CONFIG.MAX_DELAY - BULK_SEND_CONFIG.MIN_DELAY + 1)) + BULK_SEND_CONFIG.MIN_DELAY;
};

// File upload setup
const upload = multer({
  dest: "uploads/",
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    cb(null, allowedMimes.includes(file.mimetype));
  }
});

// Process message with variables and customer data
const processMessageWithVariables = (message, templateVariables = {}, customer = null) => {
  let processedMessage = message;
  
  // Replace template variables first
  Object.keys(templateVariables).forEach(variable => {
    const value = templateVariables[variable] || '';
    const regex = new RegExp(`\\{\\{${variable}\\}\\}`, 'g');
    processedMessage = processedMessage.replace(regex, value);
  });

  // Replace customer-specific variables if customer data is available
  if (customer) {
    processedMessage = processedMessage
      .replace(/\{\{name\}\}/g, customer.name || '')
      .replace(/\{\{phone\}\}/g, customer.phone || '')
      .replace(/\{\{email\}\}/g, customer.email || '')
      .replace(/\{\{address\}\}/g, customer.address || '');
  }

  return processedMessage;
};

// Enhanced bulk send endpoint with CMS integration
router.post('/send', upload.single('file'), async (req, res) => {
  try {
    const { 
      numbers: numbersStr, 
      message, 
      template_variables: templateVariablesStr = '{}',
      customer_data: customerDataStr = '[]'
    } = req.body;

    console.log('Bulk send request:', { numbersStr, message, templateVariablesStr, customerDataStr });

    if (!numbersStr) {
      return res.status(400).json({ error: "Numbers are required" });
    }

    if (!message?.trim() && !req.file) {
      return res.status(400).json({ error: "Message or file is required" });
    }

    // Parse numbers
    let numbers;
    try {
      numbers = JSON.parse(numbersStr);
    } catch (e) {
      return res.status(400).json({ error: "Invalid numbers format" });
    }

    if (!Array.isArray(numbers) || numbers.length === 0) {
      return res.status(400).json({ error: "Numbers must be a non-empty array" });
    }

    // Parse template variables
    let templateVariables = {};
    try {
      templateVariables = JSON.parse(templateVariablesStr);
    } catch (e) {
      console.log('Invalid template variables, using empty object');
    }

    // Parse customer data
    let customerData = [];
    try {
      customerData = JSON.parse(customerDataStr);
    } catch (e) {
      console.log('Invalid customer data, using empty array');
    }

    // Create customer lookup map for personalization
    const customerMap = {};
    customerData.forEach(customer => {
      if (customer.phone) {
        customerMap[customer.phone] = customer;
      }
    });

    // Validate numbers
    const validNumbers = numbers
      .map(n => n.toString().trim().replace(/^\+/, ''))
      .filter(n => /^91\d{10}$/.test(n));

    if (validNumbers.length === 0) {
      return res.status(400).json({ error: "No valid phone numbers found" });
    }

    console.log(`Starting bulk send to ${validNumbers.length} numbers`);

    // Prepare media if file was uploaded
    let media = null;
    if (req.file) {
      try {
        const mediaPath = path.resolve(req.file.path);
        media = MessageMedia.fromFilePath(mediaPath);
        console.log('Media prepared:', req.file.originalname);
      } catch (error) {
        console.error('Error preparing media:', error);
        return res.status(400).json({ error: "Invalid media file" });
      }
    }

    // Get WhatsApp client - this needs to be imported from your WhatsApp service
    let client;
    try {
      const { client: whatsappClient } = require('../services/whatsapp');
      client = whatsappClient;
      
      if (!client || !client.info) {
        throw new Error('WhatsApp client not connected');
      }
    } catch (error) {
      console.error('WhatsApp client error:', error);
      return res.status(500).json({ error: "WhatsApp client not available" });
    }

    let sentCount = 0;
    let failedCount = 0;
    const failedNumbers = [];
    const sessionId = uuidv4();

    // Process each number
    for (const [index, number] of validNumbers.entries()) {
      const delay = getRandomDelay();
      
      try {
        console.log(`Processing ${index + 1}/${validNumbers.length}: ${number}`);
        
        // Wait for delay
        await new Promise(resolve => setTimeout(resolve, delay));

        const chatId = `${number}@c.us`;
        
        // Check if number is registered
        const isRegistered = await client.isRegisteredUser(chatId);
        if (!isRegistered) {
          throw new Error("Number not registered on WhatsApp");
        }

        // Get customer data for personalization
        const customer = customerMap[number];
        
        // Process message with personalization
        let personalizedMessage = message;
        if (message && message.trim()) {
          personalizedMessage = processMessageWithVariables(message, templateVariables, customer);
        }

        // Simulate typing if enabled
        if (BULK_SEND_CONFIG.TYPING_INDICATOR && personalizedMessage) {
          const typingDuration = BULK_SEND_CONFIG.TYPING_DURATION.min + 
            Math.random() * (BULK_SEND_CONFIG.TYPING_DURATION.max - BULK_SEND_CONFIG.TYPING_DURATION.min);
          
          const chat = await client.getChatById(chatId);
          await chat.sendStateTyping();
          await new Promise(resolve => setTimeout(resolve, typingDuration));
          await chat.clearState();
        }

        // Send message and/or media
        if (media && personalizedMessage) {
          // Send media with caption
          await client.sendMessage(chatId, media, { caption: personalizedMessage });
        } else if (media) {
          // Send media only
          await client.sendMessage(chatId, media);
        } else if (personalizedMessage) {
          // Send text only
          await client.sendMessage(chatId, personalizedMessage);
        }

        sentCount++;
        console.log(`✅ Sent to ${number} (${sentCount}/${validNumbers.length})`);

      } catch (error) {
        failedCount++;
        failedNumbers.push(number);
        console.error(`❌ Failed to send to ${number}:`, error.message);
      }
    }

    // Clean up uploaded file
    if (req.file) {
      try {
        await fs.unlink(req.file.path);
      } catch (error) {
        console.error('Error cleaning up file:', error);
      }
    }

    const result = {
      success: true,
      sentCount,
      failedCount,
      failedNumbers,
      total: validNumbers.length,
      sessionId
    };

    console.log('Bulk send completed:', result);
    res.json(result);

  } catch (error) {
    console.error('Bulk send error:', error);
    
    // Clean up uploaded file on error
    if (req.file) {
      try {
        await fs.unlink(req.file.path);
      } catch (cleanupError) {
        console.error('Error cleaning up file after error:', cleanupError);
      }
    }
    
    res.status(500).json({ 
      error: "Failed to send bulk messages", 
      details: error.message 
    });
  }
});

// Get bulk send status (for future socket.io integration)
router.get('/status/:sessionId', (req, res) => {
  const { sessionId } = req.params;
  
  // This could be enhanced to track session status in a database
  res.json({ 
    sessionId, 
    status: 'completed',
    message: 'Session tracking not fully implemented yet' 
  });
});

module.exports = router;