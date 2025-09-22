const express = require('express');
const database = require('../database/connection');
const router = express.Router();
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');

// Multer setup for file uploads
const upload = multer({ dest: 'server/uploads/' });

// Get all customers with optional filtering and pagination
router.get('/', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 50, 
      search = '', 
      status = '', 
      label = '', 
      group = '',
      sortBy = 'created_at',
      sortOrder = 'DESC'
    } = req.query;

    let whereClauses = 'WHERE 1=1';
    const params = [];

    if (search) {
      whereClauses += ` AND (c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ?)`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }
    if (status) {
      whereClauses += ` AND c.status = ?`;
      params.push(status);
    }
    if (label) {
      whereClauses += ` AND c.id IN (
        SELECT cl.customer_id FROM customer_labels cl 
        JOIN labels l ON cl.label_id = l.id 
        WHERE l.name = ?
      )`;
      params.push(label);
    }
    if (group) {
      whereClauses += ` AND c.id IN (
        SELECT gm.customer_id FROM group_members gm 
        JOIN customer_groups cg ON gm.group_id = cg.id 
        WHERE cg.name = ?
      )`;
      params.push(group);
    }

    // Get total count for pagination
    const totalResult = await database.get(`SELECT COUNT(*) as total FROM customers c ${whereClauses}`, params);
    const total = totalResult.total;

    // Main query for customers
    let customerSql = `SELECT c.* FROM customers c ${whereClauses}`;
    const validSortColumns = ['id', 'name', 'phone', 'email', 'status', 'created_at', 'updated_at'];
    const validSortOrders = ['ASC', 'DESC'];
    if (validSortColumns.includes(sortBy) && validSortOrders.includes(sortOrder)) {
      customerSql += ` ORDER BY c.${sortBy} ${sortOrder}`;
    }

    const offset = (parseInt(page) - 1) * parseInt(limit);
    customerSql += ` LIMIT ? OFFSET ?`;
    
    const customers = await database.all(customerSql, [...params, parseInt(limit), offset]);

    if (customers.length > 0) {
      const customerIds = customers.map(c => c.id);

      // Get all labels for the customers on the current page
      const customerLabels = await database.all(`
        SELECT cl.customer_id, l.id, l.name, l.color 
        FROM customer_labels cl JOIN labels l ON cl.label_id = l.id
        WHERE cl.customer_id IN (${customerIds.map(() => '?').join(',')})
      `, customerIds);

      // Get all groups for the customers on the current page
      const customerGroups = await database.all(`
        SELECT gm.customer_id, g.id, g.name
        FROM group_members gm JOIN customer_groups g ON gm.group_id = g.id
        WHERE gm.customer_id IN (${customerIds.map(() => '?').join(',')})
      `, customerIds);

      // Map labels and groups back to their respective customers
      customers.forEach(customer => {
        customer.labels = customerLabels.filter(l => l.customer_id === customer.id);
        customer.groups = customerGroups.filter(g => g.customer_id === customer.id);
      });
    }

    res.json({
      customers,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('Error fetching customers:', error);
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
});

// Get customers for bulk messaging targeting
router.get('/bulk-targets', async (req, res) => {
  try {
    const { 
      labels = '', 
      groups = '', 
      customer_ids = '',
      status = 'all',
      search = '',
      include_inactive = 'false'
    } = req.query;

    let sql = `
      SELECT DISTINCT c.id, c.name, c.phone, c.email, c.address, c.status,
        GROUP_CONCAT(DISTINCT l.name) as customer_labels,
        GROUP_CONCAT(DISTINCT cg.name) as customer_groups
      FROM customers c
      LEFT JOIN customer_labels cl ON c.id = cl.customer_id
      LEFT JOIN labels l ON cl.label_id = l.id
      LEFT JOIN group_members gm ON c.id = gm.customer_id
      LEFT JOIN customer_groups cg ON gm.group_id = cg.id
      WHERE 1=1
    `;

    const params = [];

    // Filter by labels
    if (labels) {
      const labelIds = labels.split(',').map(id => parseInt(id)).filter(id => !isNaN(id));
      if (labelIds.length > 0) {
        sql += ` AND c.id IN (
          SELECT DISTINCT cl.customer_id FROM customer_labels cl 
          WHERE cl.label_id IN (${labelIds.map(() => '?').join(',')})
        )`;
        params.push(...labelIds);
      }
    }

    // Filter by groups
    if (groups) {
      const groupIds = groups.split(',').map(id => parseInt(id)).filter(id => !isNaN(id));
      if (groupIds.length > 0) {
        sql += ` AND c.id IN (
          SELECT DISTINCT gm.customer_id FROM group_members gm 
          WHERE gm.group_id IN (${groupIds.map(() => '?').join(',')})
        )`;
        params.push(...groupIds);
      }
    }

    // Filter by specific customer IDs
    if (customer_ids) {
      const customerIds = customer_ids.split(',').map(id => parseInt(id)).filter(id => !isNaN(id));
      if (customerIds.length > 0) {
        sql += ` AND c.id IN (${customerIds.map(() => '?').join(',')})`;
        params.push(...customerIds);
      }
    }

    // Filter by status
    if (status !== 'all') {
      sql += ` AND c.status = ?`;
      params.push(status);
    }

    // Include/exclude inactive customers
    if (include_inactive === 'false') {
      sql += ` AND c.status != 'inactive'`;
    }

    // Search filter
    if (search.trim()) {
      sql += ` AND (c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ?)`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    // Only include customers with valid phone numbers
    sql += ` AND c.phone IS NOT NULL AND c.phone != ''`;

    // Group by customer ID to avoid duplicates
    sql += ` GROUP BY c.id ORDER BY c.name ASC`;

    console.log('Bulk targets SQL:', sql);
    console.log('Bulk targets params:', params);

    const customers = await database.all(sql, params);

    // Filter out customers with invalid phone numbers
    const validCustomers = customers.filter(customer => {
      return customer.phone && /^91\d{10}$/.test(customer.phone);
    });

    res.json(validCustomers);

  } catch (error) {
    console.error('Error fetching bulk targets:', error);
    res.status(500).json({ error: 'Failed to fetch bulk targets' });
  }
});

// Get customer by ID with full details
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Get customer basic info
    const customer = await database.get('SELECT * FROM customers WHERE id = ?', [id]);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Get customer labels
    const labels = await database.all(`
      SELECT l.* FROM labels l
      JOIN customer_labels cl ON l.id = cl.label_id
      WHERE cl.customer_id = ?
    `, [id]);

    // Get customer groups
    const groups = await database.all(`
      SELECT cg.* FROM customer_groups cg
      JOIN group_members gm ON cg.id = gm.group_id
      WHERE gm.customer_id = ?
    `, [id]);

    // Get recent interactions
    const interactions = await database.all(`
      SELECT * FROM interaction_history 
      WHERE customer_id = ? 
      ORDER BY interaction_date DESC 
      LIMIT 10
    `, [id]);

    // Get recent messages
    const messages = await database.all(`
      SELECT * FROM message_history 
      WHERE customer_id = ? 
      ORDER BY sent_at DESC 
      LIMIT 10
    `, [id]);

    // Get active reminders
    const reminders = await database.all(`
      SELECT * FROM reminders 
      WHERE customer_id = ? AND status = 'pending'
      ORDER BY reminder_date ASC
    `, [id]);

    res.json({
      ...customer,
      labels,
      groups,
      interactions,
      messages,
      reminders
    });

  } catch (error) {
    console.error('Error fetching customer:', error);
    res.status(500).json({ error: 'Failed to fetch customer' });
  }
});

// Create new customer
router.post('/', async (req, res) => {
  try {
    const { name, phone, email, address, notes, labels = [], groups = [] } = req.body;

    if (!name || !phone) {
      return res.status(400).json({ error: 'Name and phone are required' });
    }

    // Check if phone already exists
    const existingCustomer = await database.get('SELECT id FROM customers WHERE phone = ?', [phone]);
    if (existingCustomer) {
      return res.status(400).json({ error: 'Customer with this phone number already exists' });
    }

    await database.beginTransaction();

    try {
      // Create customer
      const result = await database.run(`
        INSERT INTO customers (name, phone, email, address, notes, updated_at)
        VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `, [name, phone, email || null, address || null, notes || null]);

      const customerId = result.id;

      // Add labels
      if (labels.length > 0) {
        for (const labelId of labels) {
          await database.run(
            'INSERT OR IGNORE INTO customer_labels (customer_id, label_id) VALUES (?, ?)',
            [customerId, labelId]
          );
        }
      }

      // Add to groups
      if (groups.length > 0) {
        for (const groupId of groups) {
          await database.run(
            'INSERT OR IGNORE INTO group_members (group_id, customer_id) VALUES (?, ?)',
            [groupId, customerId]
          );
        }
      }

      // Add to "All Customers" group by default
      const allCustomersGroup = await database.get('SELECT id FROM customer_groups WHERE name = ?', ['All Customers']);
      if (allCustomersGroup) {
        await database.run(
          'INSERT OR IGNORE INTO group_members (group_id, customer_id) VALUES (?, ?)',
          [allCustomersGroup.id, customerId]
        );
      }

      await database.commit();

      // Get the created customer with details
      const newCustomer = await database.get('SELECT * FROM customers WHERE id = ?', [customerId]);
      res.status(201).json(newCustomer);

    } catch (error) {
      await database.rollback();
      throw error;
    }

  } catch (error) {
    console.error('Error creating customer:', error);
    if (error.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'Customer with this phone number already exists' });
    } else {
      res.status(500).json({ error: 'Failed to create customer' });
    }
  }
});

// Update customer
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone, email, address, notes, status, labels = [], groups = [] } = req.body;

    // Check if customer exists
    const existingCustomer = await database.get('SELECT * FROM customers WHERE id = ?', [id]);
    if (!existingCustomer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Check if phone is being changed and if new phone already exists
    if (phone && phone !== existingCustomer.phone) {
      const phoneExists = await database.get('SELECT id FROM customers WHERE phone = ? AND id != ?', [phone, id]);
      if (phoneExists) {
        return res.status(400).json({ error: 'Customer with this phone number already exists' });
      }
    }

    await database.beginTransaction();

    try {
      // Update customer
      await database.run(`
        UPDATE customers 
        SET name = ?, phone = ?, email = ?, address = ?, notes = ?, status = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [
        name || existingCustomer.name,
        phone || existingCustomer.phone,
        email || existingCustomer.email,
        address || existingCustomer.address,
        notes || existingCustomer.notes,
        status || existingCustomer.status,
        id
      ]);

      // Update labels - remove all and add new ones
      await database.run('DELETE FROM customer_labels WHERE customer_id = ?', [id]);
      if (labels.length > 0) {
        for (const labelId of labels) {
          await database.run(
            'INSERT INTO customer_labels (customer_id, label_id) VALUES (?, ?)',
            [id, labelId]
          );
        }
      }

      // Update groups - remove all except "All Customers" and add new ones
      await database.run(`
        DELETE FROM group_members 
        WHERE customer_id = ? 
        AND group_id NOT IN (SELECT id FROM customer_groups WHERE name = 'All Customers')
      `, [id]);
      
      if (groups.length > 0) {
        for (const groupId of groups) {
          await database.run(
            'INSERT OR IGNORE INTO group_members (group_id, customer_id) VALUES (?, ?)',
            [groupId, id]
          );
        }
      }

      await database.commit();

      // Get updated customer
      const updatedCustomer = await database.get('SELECT * FROM customers WHERE id = ?', [id]);
      res.json(updatedCustomer);

    } catch (error) {
      await database.rollback();
      throw error;
    }

  } catch (error) {
    console.error('Error updating customer:', error);
    res.status(500).json({ error: 'Failed to update customer' });
  }
});

// Delete customer
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const customer = await database.get('SELECT * FROM customers WHERE id = ?', [id]);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Delete customer (CASCADE will handle related records)
    await database.run('DELETE FROM customers WHERE id = ?', [id]);

    res.json({ message: 'Customer deleted successfully' });

  } catch (error) {
    console.error('Error deleting customer:', error);
    res.status(500).json({ error: 'Failed to delete customer' });
  }
});

// Get customer statistics
router.get('/stats/overview', async (req, res) => {
  try {
    const stats = {};

    // Total customers
    const totalResult = await database.get('SELECT COUNT(*) as count FROM customers');
    stats.totalCustomers = totalResult.count;

    // Active customers
    const activeResult = await database.get('SELECT COUNT(*) as count FROM customers WHERE status = ?', ['active']);
    stats.activeCustomers = activeResult.count;

    // Customers by status
    const statusStats = await database.all('SELECT status, COUNT(*) as count FROM customers GROUP BY status');
    stats.byStatus = statusStats;

    // Customers by labels
    const labelStats = await database.all(`
      SELECT l.name, COUNT(cl.customer_id) as count
      FROM labels l
      LEFT JOIN customer_labels cl ON l.id = cl.label_id
      GROUP BY l.id, l.name
      ORDER BY count DESC
    `);
    stats.byLabel = labelStats;

    // Recent customers (last 30 days)
    const recentResult = await database.get(`
      SELECT COUNT(*) as count FROM customers 
      WHERE created_at >= date('now', '-30 days')
    `);
    stats.recentCustomers = recentResult.count;

    res.json(stats);

  } catch (error) {
    console.error('Error fetching customer stats:', error);
    res.status(500).json({ error: 'Failed to fetch customer statistics' });
  }
});

// Bulk create customers from WhatsApp groups
router.post('/bulk', async (req, res) => {
  try {
    const { customers } = req.body;

    if (!customers || !Array.isArray(customers) || customers.length === 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Customers array is required and must not be empty' 
      });
    }

    const results = {
      total: customers.length,
      created: 0,
      skipped: 0,
      errors: []
    };

    await database.beginTransaction();

    try {
      // Get or create "All Customers" group
      let allCustomersGroup = await database.get('SELECT id FROM customer_groups WHERE name = ?', ['All Customers']);
      if (!allCustomersGroup) {
        const groupResult = await database.run(
          'INSERT INTO customer_groups (name, description) VALUES (?, ?)', 
          ['All Customers', 'Default group for all customers']
        );
        allCustomersGroup = { id: groupResult.id };
      }

      // Get or create WhatsApp group if group_name is provided
      const groupCache = new Map();

      for (const customerData of customers) {
        try {
          const { phone, name = 'Unknown', group_name, source = 'whatsapp_group' } = customerData;

          if (!phone) {
            results.errors.push(`Skipped customer: Phone number is required`);
            results.skipped++;
            continue;
          }

          // Check if customer already exists
          const existingCustomer = await database.get('SELECT id FROM customers WHERE phone = ?', [phone]);
          
          if (existingCustomer) {
            console.log(`Customer with phone ${phone} already exists, skipping`);
            results.skipped++;
            continue;
          }

          // Create customer
          const customerResult = await database.run(`
            INSERT INTO customers (name, phone, source, updated_at, created_at)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
          `, [name, phone, source]);

          const customerId = customerResult.id;

          // Add to "All Customers" group
          await database.run(
            'INSERT OR IGNORE INTO group_members (group_id, customer_id) VALUES (?, ?)',
            [allCustomersGroup.id, customerId]
          );

          // Add to WhatsApp group if specified
          if (group_name && group_name.trim()) {
            let whatsappGroup = groupCache.get(group_name);
            
            if (!whatsappGroup) {
              // Try to find existing group
              whatsappGroup = await database.get('SELECT id FROM customer_groups WHERE name = ?', [group_name]);
              
              if (!whatsappGroup) {
                // Create new group
                const groupResult = await database.run(
                  'INSERT INTO customer_groups (name, description) VALUES (?, ?)', 
                  [group_name, `WhatsApp group: ${group_name}`]
                );
                whatsappGroup = { id: groupResult.id };
              }
              
              groupCache.set(group_name, whatsappGroup);
            }

            // Add customer to WhatsApp group
            await database.run(
              'INSERT OR IGNORE INTO group_members (group_id, customer_id) VALUES (?, ?)',
              [whatsappGroup.id, customerId]
            );
          }

          results.created++;

        } catch (customerError) {
          console.error(`Error creating customer:`, customerError);
          results.errors.push(`Failed to create customer ${customerData.phone}: ${customerError.message}`);
          results.skipped++;
        }
      }

      await database.commit();

      res.json({
        success: true,
        message: `Successfully processed ${results.total} customers. Created: ${results.created}, Skipped: ${results.skipped}`,
        results
      });

    } catch (error) {
      await database.rollback();
      throw error;
    }

  } catch (error) {
    console.error('Error in bulk customer creation:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to create customers: ' + error.message 
    });
  }
});


// Import customers from CSV
router.post('/import-csv', upload.single('csvfile'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No file uploaded.' });
  }

  const filePath = req.file.path;
  const { labels: labelsStr = '', groups: groupsStr = '', new_group_name = '' } = req.body;
  const labelIds = labelsStr ? labelsStr.split(',').map(id => parseInt(id)).filter(id => !isNaN(id)) : [];
  let groupIds = groupsStr ? groupsStr.split(',').map(id => parseInt(id)).filter(id => !isNaN(id)) : [];

  const summary = { created: 0, skipped: 0, errors: [] };

  try {
    // 1. Create new group if requested
    if (new_group_name.trim()) {
      try {
        let newGroup = await database.get('SELECT id FROM customer_groups WHERE name = ?', [new_group_name.trim()]);
        if (!newGroup) {
            const groupResult = await database.run(
              'INSERT INTO customer_groups (name, description) VALUES (?, ?)',
              [new_group_name.trim(), 'Imported from CSV']
            );
            groupIds.push(groupResult.id);
        } else {
            if (!groupIds.includes(newGroup.id)) {
                groupIds.push(newGroup.id);
            }
        }
      } catch (e) {
        console.error("Error creating or finding new group:", e);
        // Decide if this error is fatal for the whole import
      }
    }

    // 2. Process CSV
    const rows = await new Promise((resolve, reject) => {
      const data = [];
      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (row) => data.push(row))
        .on('end', () => resolve(data))
        .on('error', (error) => reject(error));
    });

    const allCustomersGroup = await database.get('SELECT id FROM customer_groups WHERE name = ?', ['All Customers']);

    for (const row of rows) {
      const phone = row.phone || row.Phone || row['Mobile Number'] || row.mobile_number;
      const name = row.name || row.Name || 'Unknown';

      if (!phone) {
        summary.skipped++;
        summary.errors.push(`Skipped row: missing 'phone' column.`);
        continue;
      }
      
      const sanitizedPhone = phone.replace(/\D/g, '');
      if (!sanitizedPhone) {
        summary.skipped++;
        summary.errors.push(`Skipped row: Invalid phone number '${phone}'.`);
        continue;
      }

      try {
        await database.beginTransaction();

        const existingCustomer = await database.get('SELECT id FROM customers WHERE phone = ?', [sanitizedPhone]);
        if (existingCustomer) {
          summary.skipped++;
          await database.rollback();
          continue;
        }

        const result = await database.run(
          'INSERT INTO customers (name, phone, source) VALUES (?, ?, ?)',
          [name, sanitizedPhone, 'csv_import']
        );
        const customerId = result.id;
        summary.created++;

        const allGroupIds = [...groupIds];
        if(allCustomersGroup && !allGroupIds.includes(allCustomersGroup.id)){
            allGroupIds.push(allCustomersGroup.id);
        }

        if (labelIds.length > 0) {
          for (const labelId of labelIds) {
            await database.run('INSERT OR IGNORE INTO customer_labels (customer_id, label_id) VALUES (?, ?)', [customerId, labelId]);
          }
        }

        if (allGroupIds.length > 0) {
          for (const groupId of allGroupIds) {
            await database.run('INSERT OR IGNORE INTO group_members (group_id, customer_id) VALUES (?, ?)', [groupId, customerId]);
          }
        }

        await database.commit();
      } catch (e) {
        await database.rollback();
        summary.skipped++;
        summary.errors.push(`Error processing phone ${sanitizedPhone}: ${e.message}`);
      }
    }

    res.json({
      message: `Import complete. Created: ${summary.created}, Skipped: ${summary.skipped}.`,
      summary
    });

  } catch (error) {
    console.error('Error importing CSV:', error);
    res.status(500).json({ message: 'Failed to import CSV file.', error: error.message });
  } finally {
    fs.unlink(filePath, (err) => {
      if (err) console.error("Error deleting temp CSV file:", err);
    });
  }
});

module.exports = router;