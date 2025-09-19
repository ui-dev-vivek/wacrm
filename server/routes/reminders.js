const express = require('express');
const router = express.Router();
const database = require('../database/connection');

// Get all reminders with optional filtering
router.get('/', async (req, res) => {
  try {
    const { 
      customer_id, 
      status = 'all', 
      due_date_from, 
      due_date_to,
      page = 1, 
      limit = 50,
      sort_by = 'due_date',
      sort_order = 'ASC'
    } = req.query;

    let query = `
      SELECT 
        r.*,
        c.name as customer_name,
        c.phone as customer_phone,
        c.email as customer_email,
        CASE 
          WHEN r.due_date < datetime('now') AND r.status = 'pending' THEN 'overdue'
          ELSE r.status
        END as computed_status
      FROM reminders r
      LEFT JOIN customers c ON r.customer_id = c.id
      WHERE 1=1
    `;
    
    const params = [];

    // Apply filters
    if (customer_id) {
      query += ` AND r.customer_id = ?`;
      params.push(customer_id);
    }

    if (status !== 'all') {
      if (status === 'overdue') {
        query += ` AND r.due_date < datetime('now') AND r.status = 'pending'`;
      } else {
        query += ` AND r.status = ?`;
        params.push(status);
      }
    }

    if (due_date_from) {
      query += ` AND date(r.due_date) >= date(?)`;
      params.push(due_date_from);
    }

    if (due_date_to) {
      query += ` AND date(r.due_date) <= date(?)`;
      params.push(due_date_to);
    }

    // Add sorting
    const validSortFields = ['due_date', 'created_at', 'title', 'status'];
    const sortField = validSortFields.includes(sort_by) ? sort_by : 'due_date';
    const sortDirection = sort_order.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
    query += ` ORDER BY r.${sortField} ${sortDirection}`;

    // Add pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    const reminders = await database.all(query, params);

    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(*) as total
      FROM reminders r
      LEFT JOIN customers c ON r.customer_id = c.id
      WHERE 1=1
    `;
    
    const countParams = [];
    
    if (customer_id) {
      countQuery += ` AND r.customer_id = ?`;
      countParams.push(customer_id);
    }

    if (status !== 'all') {
      if (status === 'overdue') {
        countQuery += ` AND r.due_date < datetime('now') AND r.status = 'pending'`;
      } else {
        countQuery += ` AND r.status = ?`;
        countParams.push(status);
      }
    }

    if (due_date_from) {
      countQuery += ` AND date(r.due_date) >= date(?)`;
      countParams.push(due_date_from);
    }

    if (due_date_to) {
      countQuery += ` AND date(r.due_date) <= date(?)`;
      countParams.push(due_date_to);
    }

    const countResult = await database.get(countQuery, countParams);
    const total = countResult.total;

    res.json({
      reminders,
      pagination: {
        current_page: parseInt(page),
        per_page: parseInt(limit),
        total_pages: Math.ceil(total / parseInt(limit)),
        total_reminders: total
      }
    });
  } catch (error) {
    console.error('Error fetching reminders:', error);
    res.status(500).json({ error: 'Failed to fetch reminders' });
  }
});

// Get reminder statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = await database.get(`
      SELECT 
        COUNT(*) as total_reminders,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_reminders,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_reminders,
        COUNT(CASE WHEN due_date < datetime('now') AND status = 'pending' THEN 1 END) as overdue_reminders,
        COUNT(CASE WHEN date(due_date) = date('now') AND status = 'pending' THEN 1 END) as due_today,
        COUNT(CASE WHEN date(due_date) BETWEEN date('now') AND date('now', '+7 days') AND status = 'pending' THEN 1 END) as due_this_week
      FROM reminders
    `);

    res.json(stats);
  } catch (error) {
    console.error('Error fetching reminder statistics:', error);
    res.status(500).json({ error: 'Failed to fetch reminder statistics' });
  }
});

// Get single reminder by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const reminder = await database.get(`
      SELECT 
        r.*,
        c.name as customer_name,
        c.phone as customer_phone,
        c.email as customer_email
      FROM reminders r
      LEFT JOIN customers c ON r.customer_id = c.id
      WHERE r.id = ?
    `, [id]);

    if (!reminder) {
      return res.status(404).json({ error: 'Reminder not found' });
    }

    res.json(reminder);
  } catch (error) {
    console.error('Error fetching reminder:', error);
    res.status(500).json({ error: 'Failed to fetch reminder' });
  }
});

// Create new reminder
router.post('/', async (req, res) => {
  try {
    const {
      customer_id,
      title,
      description,
      due_date,
      type = 'task',
      priority = 'medium',
      status = 'pending'
    } = req.body;

    // Validate required fields
    if (!customer_id || !title || !due_date) {
      return res.status(400).json({ 
        error: 'Missing required fields: customer_id, title, and due_date are required' 
      });
    }

    // Validate customer exists
    const customer = await database.get('SELECT id FROM customers WHERE id = ?', [customer_id]);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Validate due_date format
    if (isNaN(Date.parse(due_date))) {
      return res.status(400).json({ error: 'Invalid due_date format' });
    }

    // Validate enum values
    const validTypes = ['task', 'follow_up', 'renewal', 'meeting', 'call', 'email'];
    const validPriorities = ['low', 'medium', 'high', 'urgent'];
    const validStatuses = ['pending', 'completed', 'cancelled'];

    if (!validTypes.includes(type)) {
      return res.status(400).json({ error: 'Invalid type. Must be one of: ' + validTypes.join(', ') });
    }

    if (!validPriorities.includes(priority)) {
      return res.status(400).json({ error: 'Invalid priority. Must be one of: ' + validPriorities.join(', ') });
    }

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Must be one of: ' + validStatuses.join(', ') });
    }

    const result = await database.run(`
      INSERT INTO reminders (
        customer_id, title, description, due_date, type, priority, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `, [customer_id, title, description, due_date, type, priority, status]);

    // Fetch the created reminder with customer details
    const newReminder = await database.get(`
      SELECT 
        r.*,
        c.name as customer_name,
        c.phone as customer_phone,
        c.email as customer_email
      FROM reminders r
      LEFT JOIN customers c ON r.customer_id = c.id
      WHERE r.id = ?
    `, [result.lastID]);

    res.status(201).json(newReminder);
  } catch (error) {
    console.error('Error creating reminder:', error);
    res.status(500).json({ error: 'Failed to create reminder' });
  }
});

// Update reminder
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      customer_id,
      title,
      description,
      due_date,
      type,
      priority,
      status
    } = req.body;

    // Check if reminder exists
    const existingReminder = await database.get('SELECT id FROM reminders WHERE id = ?', [id]);
    if (!existingReminder) {
      return res.status(404).json({ error: 'Reminder not found' });
    }

    // Validate customer exists if customer_id is being updated
    if (customer_id) {
      const customer = await database.get('SELECT id FROM customers WHERE id = ?', [customer_id]);
      if (!customer) {
        return res.status(404).json({ error: 'Customer not found' });
      }
    }

    // Validate due_date format if provided
    if (due_date && isNaN(Date.parse(due_date))) {
      return res.status(400).json({ error: 'Invalid due_date format' });
    }

    // Validate enum values if provided
    if (type) {
      const validTypes = ['task', 'follow_up', 'renewal', 'meeting', 'call', 'email'];
      if (!validTypes.includes(type)) {
        return res.status(400).json({ error: 'Invalid type. Must be one of: ' + validTypes.join(', ') });
      }
    }

    if (priority) {
      const validPriorities = ['low', 'medium', 'high', 'urgent'];
      if (!validPriorities.includes(priority)) {
        return res.status(400).json({ error: 'Invalid priority. Must be one of: ' + validPriorities.join(', ') });
      }
    }

    if (status) {
      const validStatuses = ['pending', 'completed', 'cancelled'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status. Must be one of: ' + validStatuses.join(', ') });
      }
    }

    // Build dynamic update query
    const updateFields = [];
    const updateValues = [];

    if (customer_id !== undefined) {
      updateFields.push('customer_id = ?');
      updateValues.push(customer_id);
    }
    if (title !== undefined) {
      updateFields.push('title = ?');
      updateValues.push(title);
    }
    if (description !== undefined) {
      updateFields.push('description = ?');
      updateValues.push(description);
    }
    if (due_date !== undefined) {
      updateFields.push('due_date = ?');
      updateValues.push(due_date);
    }
    if (type !== undefined) {
      updateFields.push('type = ?');
      updateValues.push(type);
    }
    if (priority !== undefined) {
      updateFields.push('priority = ?');
      updateValues.push(priority);
    }
    if (status !== undefined) {
      updateFields.push('status = ?');
      updateValues.push(status);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateFields.push('updated_at = datetime(\'now\')');
    updateValues.push(id);

    await database.run(`
      UPDATE reminders 
      SET ${updateFields.join(', ')}
      WHERE id = ?
    `, updateValues);

    // Fetch updated reminder with customer details
    const updatedReminder = await database.get(`
      SELECT 
        r.*,
        c.name as customer_name,
        c.phone as customer_phone,
        c.email as customer_email
      FROM reminders r
      LEFT JOIN customers c ON r.customer_id = c.id
      WHERE r.id = ?
    `, [id]);

    res.json(updatedReminder);
  } catch (error) {
    console.error('Error updating reminder:', error);
    res.status(500).json({ error: 'Failed to update reminder' });
  }
});

// Delete reminder
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await database.run('DELETE FROM reminders WHERE id = ?', [id]);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Reminder not found' });
    }

    res.json({ message: 'Reminder deleted successfully' });
  } catch (error) {
    console.error('Error deleting reminder:', error);
    res.status(500).json({ error: 'Failed to delete reminder' });
  }
});

// Mark reminder as completed
router.patch('/:id/complete', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await database.run(`
      UPDATE reminders 
      SET status = 'completed', updated_at = datetime('now')
      WHERE id = ? AND status = 'pending'
    `, [id]);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Reminder not found or already completed' });
    }

    // Fetch updated reminder with customer details
    const updatedReminder = await database.get(`
      SELECT 
        r.*,
        c.name as customer_name,
        c.phone as customer_phone,
        c.email as customer_email
      FROM reminders r
      LEFT JOIN customers c ON r.customer_id = c.id
      WHERE r.id = ?
    `, [id]);

    res.json(updatedReminder);
  } catch (error) {
    console.error('Error completing reminder:', error);
    res.status(500).json({ error: 'Failed to complete reminder' });
  }
});

// Snooze reminder (extend due date)
router.patch('/:id/snooze', async (req, res) => {
  try {
    const { id } = req.params;
    const { snooze_until } = req.body;

    if (!snooze_until) {
      return res.status(400).json({ error: 'snooze_until date is required' });
    }

    if (isNaN(Date.parse(snooze_until))) {
      return res.status(400).json({ error: 'Invalid snooze_until date format' });
    }

    const result = await database.run(`
      UPDATE reminders 
      SET due_date = ?, updated_at = datetime('now')
      WHERE id = ? AND status = 'pending'
    `, [snooze_until, id]);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Reminder not found or not pending' });
    }

    // Fetch updated reminder with customer details
    const updatedReminder = await database.get(`
      SELECT 
        r.*,
        c.name as customer_name,
        c.phone as customer_phone,
        c.email as customer_email
      FROM reminders r
      LEFT JOIN customers c ON r.customer_id = c.id
      WHERE r.id = ?
    `, [id]);

    res.json(updatedReminder);
  } catch (error) {
    console.error('Error snoozing reminder:', error);
    res.status(500).json({ error: 'Failed to snooze reminder' });
  }
});

// Get upcoming reminders (due today and this week)
router.get('/upcoming/dashboard', async (req, res) => {
  try {
    const upcomingReminders = await database.all(`
      SELECT 
        r.*,
        c.name as customer_name,
        c.phone as customer_phone,
        CASE 
          WHEN date(r.due_date) = date('now') THEN 'today'
          WHEN date(r.due_date) < date('now') THEN 'overdue'
          WHEN date(r.due_date) BETWEEN date('now', '+1 day') AND date('now', '+7 days') THEN 'this_week'
          ELSE 'later'
        END as urgency
      FROM reminders r
      LEFT JOIN customers c ON r.customer_id = c.id
      WHERE r.status = 'pending' 
        AND date(r.due_date) <= date('now', '+7 days')
      ORDER BY 
        CASE urgency
          WHEN 'overdue' THEN 1
          WHEN 'today' THEN 2
          WHEN 'this_week' THEN 3
          ELSE 4
        END,
        r.due_date ASC,
        r.priority DESC
      LIMIT 10
    `);

    res.json(upcomingReminders);
  } catch (error) {
    console.error('Error fetching upcoming reminders:', error);
    res.status(500).json({ error: 'Failed to fetch upcoming reminders' });
  }
});

module.exports = router;