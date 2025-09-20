const database = require('../database/connection');

class MessageLogger {
  /**
   * Log a message to the database
   * @param {Object} messageData - Message data to log
   * @param {number} messageData.customer_id - Customer ID (optional)
   * @param {string} messageData.phone - Phone number
   * @param {string} messageData.message_content - Message content
   * @param {string} messageData.message_type - Message type (default: 'whatsapp')
   * @param {number} messageData.template_id - Template ID (optional)
   * @param {string} messageData.campaign_id - Campaign ID (optional)
   * @param {string} messageData.status - Message status (default: 'sent')
   * @param {string} messageData.error_message - Error message (optional)
   */
  static async logMessage(messageData) {
    try {
      const {
        customer_id = null,
        phone,
        message_content,
        message_type = 'whatsapp',
        template_id = null,
        campaign_id = null,
        status = 'sent',
        error_message = null
      } = messageData;

      const query = `
        INSERT INTO message_history (
          customer_id, phone, message_content, message_type, 
          template_id, campaign_id, status, error_message, sent_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `;

      const result = await database.run(query, [
        customer_id, phone, message_content, message_type,
        template_id, campaign_id, status, error_message
      ]);

      return result.lastID;
    } catch (error) {
      console.error('Error logging message:', error);
      throw error;
    }
  }

  /**
   * Update message status
   * @param {number} messageId - Message ID
   * @param {string} status - New status
   * @param {string} error_message - Error message (optional)
   */
  static async updateMessageStatus(messageId, status, error_message = null) {
    try {
      const query = `
        UPDATE message_history 
        SET status = ?, error_message = ?, 
            delivered_at = CASE WHEN ? = 'delivered' THEN CURRENT_TIMESTAMP ELSE delivered_at END
        WHERE id = ?
      `;

      await database.run(query, [status, error_message, status, messageId]);
    } catch (error) {
      console.error('Error updating message status:', error);
      throw error;
    }
  }

  /**
   * Get customer ID by phone number
   * @param {string} phone - Phone number
   * @returns {number|null} Customer ID or null if not found
   */
  static async getCustomerIdByPhone(phone) {
    try {
      // Clean phone number (remove any formatting)
      const cleanPhone = phone.replace(/\D/g, '');
      
      const query = `
        SELECT id FROM customers 
        WHERE REPLACE(phone, ' ', '') LIKE '%${cleanPhone.slice(-10)}%' 
           OR REPLACE(phone, ' ', '') LIKE '%${cleanPhone}%'
        LIMIT 1
      `;

      const result = await database.get(query);
      return result?.id || null;
    } catch (error) {
      console.error('Error getting customer ID by phone:', error);
      return null;
    }
  }

  /**
   * Log bulk message campaign
   * @param {Array} messages - Array of message results
   * @param {string} campaign_id - Campaign ID
   * @param {number} template_id - Template ID (optional)
   */
  static async logBulkMessages(messages, campaign_id, template_id = null) {
    const logPromises = messages.map(async (msg) => {
      const customer_id = await this.getCustomerIdByPhone(msg.phone);
      
      return this.logMessage({
        customer_id,
        phone: msg.phone,
        message_content: msg.message,
        template_id,
        campaign_id,
        status: msg.success ? 'sent' : 'failed',
        error_message: msg.success ? null : msg.error
      });
    });

    try {
      await Promise.all(logPromises);
    } catch (error) {
      console.error('Error logging bulk messages:', error);
    }
  }
}

module.exports = MessageLogger;