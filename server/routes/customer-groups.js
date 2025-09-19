const express = require('express');
const database = require('../database/connection');
const router = express.Router();

// Get all customer groups
router.get('/', async (req, res) => {
  try {
    const { type = 'all' } = req.query;

    let sql = `
      SELECT cg.*, COUNT(gm.customer_id) as member_count
      FROM customer_groups cg
      LEFT JOIN group_members gm ON cg.id = gm.group_id
    `;

    const params = [];

    if (type !== 'all') {
      sql += ` WHERE cg.group_type = ?`;
      params.push(type);
    }

    sql += ` GROUP BY cg.id ORDER BY cg.name ASC`;

    const groups = await database.all(sql, params);
    res.json(groups);

  } catch (error) {
    console.error('Error fetching customer groups:', error);
    res.status(500).json({ error: 'Failed to fetch customer groups' });
  }
});

// Get group by ID with members
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const group = await database.get('SELECT * FROM customer_groups WHERE id = ?', [id]);
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    // Get group members
    const members = await database.all(`
      SELECT c.*, gm.added_at
      FROM customers c
      JOIN group_members gm ON c.id = gm.customer_id
      WHERE gm.group_id = ?
      ORDER BY c.name ASC
    `, [id]);

    res.json({
      ...group,
      members,
      member_count: members.length
    });

  } catch (error) {
    console.error('Error fetching group:', error);
    res.status(500).json({ error: 'Failed to fetch group' });
  }
});

// Create new customer group
router.post('/', async (req, res) => {
  try {
    const { name, description, group_type, members = [] } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Group name is required' });
    }

    // Check if group name already exists
    const existingGroup = await database.get('SELECT id FROM customer_groups WHERE name = ?', [name]);
    if (existingGroup) {
      return res.status(400).json({ error: 'Group with this name already exists' });
    }

    await database.beginTransaction();

    try {
      // Create group
      const result = await database.run(`
        INSERT INTO customer_groups (name, description, group_type, created_by)
        VALUES (?, ?, ?, ?)
      `, [name, description || null, group_type || 'custom', 'system']);

      const groupId = result.id;

      // Add members if provided
      if (members.length > 0) {
        for (const customerId of members) {
          // Verify customer exists
          const customer = await database.get('SELECT id FROM customers WHERE id = ?', [customerId]);
          if (customer) {
            await database.run(`
              INSERT INTO group_members (group_id, customer_id)
              VALUES (?, ?)
            `, [groupId, customerId]);
          }
        }
      }

      await database.commit();

      // Get the created group with member count
      const newGroup = await database.get(`
        SELECT cg.*, COUNT(gm.customer_id) as member_count
        FROM customer_groups cg
        LEFT JOIN group_members gm ON cg.id = gm.group_id
        WHERE cg.id = ?
        GROUP BY cg.id
      `, [groupId]);

      res.status(201).json(newGroup);

    } catch (error) {
      await database.rollback();
      throw error;
    }

  } catch (error) {
    console.error('Error creating group:', error);
    res.status(500).json({ error: 'Failed to create group' });
  }
});

// Update customer group
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, group_type } = req.body;

    const existingGroup = await database.get('SELECT * FROM customer_groups WHERE id = ?', [id]);
    if (!existingGroup) {
      return res.status(404).json({ error: 'Group not found' });
    }

    // Prevent updating system groups
    if (existingGroup.group_type === 'system' && existingGroup.name === 'All Customers') {
      return res.status(400).json({ error: 'Cannot modify system groups' });
    }

    // Check if new name conflicts with existing group
    if (name && name !== existingGroup.name) {
      const nameExists = await database.get('SELECT id FROM customer_groups WHERE name = ? AND id != ?', [name, id]);
      if (nameExists) {
        return res.status(400).json({ error: 'Group with this name already exists' });
      }
    }

    await database.run(`
      UPDATE customer_groups 
      SET name = ?, description = ?, group_type = ?
      WHERE id = ?
    `, [
      name || existingGroup.name,
      description !== undefined ? description : existingGroup.description,
      group_type || existingGroup.group_type,
      id
    ]);

    // Get updated group with member count
    const updatedGroup = await database.get(`
      SELECT cg.*, COUNT(gm.customer_id) as member_count
      FROM customer_groups cg
      LEFT JOIN group_members gm ON cg.id = gm.group_id
      WHERE cg.id = ?
      GROUP BY cg.id
    `, [id]);

    res.json(updatedGroup);

  } catch (error) {
    console.error('Error updating group:', error);
    res.status(500).json({ error: 'Failed to update group' });
  }
});

// Delete customer group
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const group = await database.get('SELECT * FROM customer_groups WHERE id = ?', [id]);
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    // Prevent deleting system groups
    if (group.group_type === 'system') {
      return res.status(400).json({ error: 'Cannot delete system groups' });
    }

    await database.run('DELETE FROM customer_groups WHERE id = ?', [id]);
    res.json({ message: 'Group deleted successfully' });

  } catch (error) {
    console.error('Error deleting group:', error);
    res.status(500).json({ error: 'Failed to delete group' });
  }
});

// Add members to group
router.post('/:id/members', async (req, res) => {
  try {
    const { id } = req.params;
    const { customerIds } = req.body;

    if (!Array.isArray(customerIds) || customerIds.length === 0) {
      return res.status(400).json({ error: 'Customer IDs array is required' });
    }

    // Verify group exists
    const group = await database.get('SELECT * FROM customer_groups WHERE id = ?', [id]);
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    await database.beginTransaction();

    try {
      let addedCount = 0;

      for (const customerId of customerIds) {
        // Check if customer exists
        const customer = await database.get('SELECT id FROM customers WHERE id = ?', [customerId]);
        if (customer) {
          // Add customer to group (ignore if already exists)
          const result = await database.run(`
            INSERT OR IGNORE INTO group_members (group_id, customer_id)
            VALUES (?, ?)
          `, [id, customerId]);

          if (result.changes > 0) {
            addedCount++;
          }
        }
      }

      await database.commit();
      res.json({ 
        message: `${addedCount} customers added to group "${group.name}"`,
        addedCount
      });

    } catch (error) {
      await database.rollback();
      throw error;
    }

  } catch (error) {
    console.error('Error adding members to group:', error);
    res.status(500).json({ error: 'Failed to add members to group' });
  }
});

// Remove members from group
router.delete('/:id/members', async (req, res) => {
  try {
    const { id } = req.params;
    const { customerIds } = req.body;

    if (!Array.isArray(customerIds) || customerIds.length === 0) {
      return res.status(400).json({ error: 'Customer IDs array is required' });
    }

    // Verify group exists
    const group = await database.get('SELECT * FROM customer_groups WHERE id = ?', [id]);
    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    // Prevent removing from "All Customers" system group
    if (group.name === 'All Customers' && group.group_type === 'system') {
      return res.status(400).json({ error: 'Cannot remove customers from "All Customers" group' });
    }

    await database.beginTransaction();

    try {
      let removedCount = 0;

      for (const customerId of customerIds) {
        const result = await database.run(`
          DELETE FROM group_members 
          WHERE group_id = ? AND customer_id = ?
        `, [id, customerId]);

        if (result.changes > 0) {
          removedCount++;
        }
      }

      await database.commit();
      res.json({ 
        message: `${removedCount} customers removed from group "${group.name}"`,
        removedCount
      });

    } catch (error) {
      await database.rollback();
      throw error;
    }

  } catch (error) {
    console.error('Error removing members from group:', error);
    res.status(500).json({ error: 'Failed to remove members from group' });
  }
});

// Get group types
router.get('/types/available', async (req, res) => {
  try {
    const types = [
      { value: 'custom', label: 'Custom' },
      { value: 'region', label: 'Region' },
      { value: 'type', label: 'Type' },
      { value: 'interest', label: 'Interest' },
      { value: 'status', label: 'Status' }
    ];

    res.json(types);
  } catch (error) {
    console.error('Error fetching group types:', error);
    res.status(500).json({ error: 'Failed to fetch group types' });
  }
});

module.exports = router;