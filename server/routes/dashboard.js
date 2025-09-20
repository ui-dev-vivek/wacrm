const express = require('express');
const database = require('../database/connection');
const { client, isReady } = require('../services/whatsapp');
const router = express.Router();

// Get comprehensive dashboard statistics
router.get('/stats', async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const thisWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    
    // Get customer statistics
    const totalCustomersQuery = `SELECT COUNT(*) as total FROM customers`;
    const activeCustomersQuery = `SELECT COUNT(*) as active FROM customers WHERE status = 'active'`;
    
    // Get message statistics
    const totalMessagesQuery = `SELECT COUNT(*) as total FROM message_history`;
    const todayMessagesQuery = `
      SELECT COUNT(*) as today 
      FROM message_history 
      WHERE DATE(sent_at) = ?
    `;
    const weekMessagesQuery = `
      SELECT COUNT(*) as week 
      FROM message_history 
      WHERE DATE(sent_at) >= ?
    `;
    const pendingMessagesQuery = `
      SELECT COUNT(*) as pending 
      FROM message_history 
      WHERE status = 'pending'
    `;
    const successfulMessagesQuery = `
      SELECT COUNT(*) as successful 
      FROM message_history 
      WHERE status IN ('sent', 'delivered')
    `;
    const failedMessagesQuery = `
      SELECT COUNT(*) as failed 
      FROM message_history 
      WHERE status = 'failed'
    `;
    
    // Get group statistics
    const totalGroupsQuery = `SELECT COUNT(*) as total FROM customer_groups WHERE group_type != 'system'`;
    
    // Execute all queries
    const [
      totalCustomers,
      activeCustomers,
      totalMessages,
      todayMessages,
      weekMessages,
      pendingMessages,
      successfulMessages,
      failedMessages,
      totalGroups
    ] = await Promise.all([
      database.get(totalCustomersQuery),
      database.get(activeCustomersQuery),
      database.get(totalMessagesQuery),
      database.get(todayMessagesQuery, [today]),
      database.get(weekMessagesQuery, [thisWeek]),
      database.get(pendingMessagesQuery),
      database.get(successfulMessagesQuery),
      database.get(failedMessagesQuery),
      database.get(totalGroupsQuery)
    ]);

    // Calculate success rate
    const totalSentMessages = (successfulMessages?.successful || 0) + (failedMessages?.failed || 0);
    const successRate = totalSentMessages > 0 
      ? Math.round(((successfulMessages?.successful || 0) / totalSentMessages) * 100 * 100) / 100
      : 100;

    // WhatsApp connection status
    const connectionStatus = isReady() ? 'connected' : 'disconnected';

    res.json({
      totalMessages: totalMessages?.total || 0,
      totalGroups: totalGroups?.total || 0,
      activeUsers: activeCustomers?.active || 0,
      successRate: successRate,
      todayMessages: todayMessages?.today || 0,
      thisWeekMessages: weekMessages?.week || 0,
      pendingMessages: pendingMessages?.pending || 0,
      connectionStatus: connectionStatus,
      totalCustomers: totalCustomers?.total || 0,
      failedMessages: failedMessages?.failed || 0
    });

  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard statistics' });
  }
});

// Get recent activity
router.get('/activity', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    
    // Get recent message activity
    const messageActivityQuery = `
      SELECT 
        'message' as type,
        CASE 
          WHEN status = 'failed' THEN 'Message failed to ' || substr(phone, 1, 2) || 'XXXXXXXXX'
          WHEN template_id IS NOT NULL THEN 'Template message sent to ' || substr(phone, 1, 2) || 'XXXXXXXXX'
          ELSE 'Message sent to ' || substr(phone, 1, 2) || 'XXXXXXXXX'
        END as action,
        datetime(sent_at, 'localtime') as time,
        CASE 
          WHEN status = 'failed' THEN 'error'
          WHEN status IN ('sent', 'delivered') THEN 'success'
          ELSE 'info'
        END as status
      FROM message_history 
      ORDER BY sent_at DESC 
      LIMIT ?
    `;

    // Get recent customer activity
    const customerActivityQuery = `
      SELECT 
        'customer' as type,
        'New customer "' || name || '" added' as action,
        datetime(created_at, 'localtime') as time,
        'success' as status
      FROM customers 
      WHERE DATE(created_at) >= DATE('now', '-7 days')
      ORDER BY created_at DESC 
      LIMIT 3
    `;

    // Get recent group activity
    const groupActivityQuery = `
      SELECT 
        'group' as type,
        'New group "' || name || '" created' as action,
        datetime(created_at, 'localtime') as time,
        'info' as status
      FROM customer_groups 
      WHERE group_type != 'system' AND DATE(created_at) >= DATE('now', '-7 days')
      ORDER BY created_at DESC 
      LIMIT 2
    `;

    const [messageActivity, customerActivity, groupActivity] = await Promise.all([
      database.all(messageActivityQuery, [Math.floor(limit * 0.6)]),
      database.all(customerActivityQuery),
      database.all(groupActivityQuery)
    ]);

    // Combine and sort all activities
    const allActivities = [
      ...messageActivity,
      ...customerActivity,
      ...groupActivity
    ].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, limit);

    // Format the time to relative format
    const formatRelativeTime = (timeString) => {
      const now = new Date();
      const activityTime = new Date(timeString);
      const diffMs = now - activityTime;
      const diffMinutes = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMinutes / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMinutes < 1) return 'Just now';
      if (diffMinutes < 60) return `${diffMinutes} minute${diffMinutes > 1 ? 's' : ''} ago`;
      if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
      return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    };

    const formattedActivities = allActivities.map(activity => ({
      ...activity,
      time: formatRelativeTime(activity.time)
    }));

    res.json(formattedActivities);

  } catch (error) {
    console.error('Error fetching recent activity:', error);
    res.status(500).json({ error: 'Failed to fetch recent activity' });
  }
});

// Get WhatsApp system status
router.get('/status', async (req, res) => {
  try {
    const connectionStatus = isReady() ? 'connected' : 'disconnected';
    
    // Get message queue statistics
    const queueStats = await database.get(`
      SELECT 
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed,
        COUNT(CASE WHEN DATE(sent_at) = DATE('now') THEN 1 END) as today_sent
      FROM message_history
    `);

    // Check if WhatsApp client is ready and get info
    let whatsappInfo = null;
    if (isReady()) {
      try {
        // Get WhatsApp client info (this might not work in all cases)
        const info = await client.info;
        whatsappInfo = {
          name: info?.pushname || 'WhatsApp User',
          number: info?.wid?._serialized || 'Unknown'
        };
      } catch (error) {
        // Fallback if we can't get client info
        whatsappInfo = {
          name: 'WhatsApp User',
          number: 'Connected'
        };
      }
    }

    res.json({
      connectionStatus,
      whatsappInfo,
      messageQueue: {
        pending: queueStats?.pending || 0,
        failed: queueStats?.failed || 0,
        todaySent: queueStats?.today_sent || 0
      },
      systemHealth: {
        database: 'healthy',
        whatsapp: connectionStatus,
        lastCheck: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error fetching system status:', error);
    res.status(500).json({ error: 'Failed to fetch system status' });
  }
});

// Get message analytics for charts
router.get('/message-analytics', async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 7;
    
    // Get daily message counts for the last N days
    const dailyMessagesQuery = `
      SELECT 
        DATE(sent_at) as date,
        COUNT(*) as total,
        COUNT(CASE WHEN status = 'sent' OR status = 'delivered' THEN 1 END) as successful,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed
      FROM message_history 
      WHERE DATE(sent_at) >= DATE('now', '-${days} days')
      GROUP BY DATE(sent_at)
      ORDER BY date ASC
    `;

    // Get hourly distribution for today
    const hourlyDistributionQuery = `
      SELECT 
        strftime('%H', sent_at) as hour,
        COUNT(*) as count
      FROM message_history 
      WHERE DATE(sent_at) = DATE('now')
      GROUP BY strftime('%H', sent_at)
      ORDER BY hour ASC
    `;

    const [dailyMessages, hourlyDistribution] = await Promise.all([
      database.all(dailyMessagesQuery),
      database.all(hourlyDistributionQuery)
    ]);

    res.json({
      dailyMessages: dailyMessages || [],
      hourlyDistribution: hourlyDistribution || []
    });

  } catch (error) {
    console.error('Error fetching message analytics:', error);
    res.status(500).json({ error: 'Failed to fetch message analytics' });
  }
});

module.exports = router;