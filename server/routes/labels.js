const express = require('express');
const database = require('../database/connection');
const router = express.Router();

// Get all labels
router.get('/', async (req, res) => {
  try {
    const labels = await database.all(`
      SELECT l.*, COUNT(cl.customer_id) as customer_count
      FROM labels l
      LEFT JOIN customer_labels cl ON l.id = cl.label_id
      GROUP BY l.id
      ORDER BY l.name ASC
    `);

    res.json(labels);
  } catch (error) {
    console.error('Error fetching labels:', error);
    res.status(500).json({ error: 'Failed to fetch labels' });
  }
});

// Get label by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const label = await database.get('SELECT * FROM labels WHERE id = ?', [id]);
    if (!label) {
      return res.status(404).json({ error: 'Label not found' });
    }

    // Get customers with this label
    const customers = await database.all(`
      SELECT c.* FROM customers c
      JOIN customer_labels cl ON c.id = cl.customer_id
      WHERE cl.label_id = ?
      ORDER BY c.name ASC
    `, [id]);

    res.json({
      ...label,
      customers
    });
  } catch (error) {
    console.error('Error fetching label:', error);
    res.status(500).json({ error: 'Failed to fetch label' });
  }
});

// Create new label
router.post('/', async (req, res) => {
  try {
    const { name, color, description } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Label name is required' });
    }

    // Check if label name already exists
    const existingLabel = await database.get('SELECT id FROM labels WHERE name = ?', [name]);
    if (existingLabel) {
      return res.status(400).json({ error: 'Label with this name already exists' });
    }

    const result = await database.run(`
      INSERT INTO labels (name, color, description)
      VALUES (?, ?, ?)
    `, [name, color || '#3B82F6', description || null]);

    const newLabel = await database.get('SELECT * FROM labels WHERE id = ?', [result.id]);
    res.status(201).json(newLabel);

  } catch (error) {
    console.error('Error creating label:', error);
    res.status(500).json({ error: 'Failed to create label' });
  }
});

// Update label
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, color, description } = req.body;

    const existingLabel = await database.get('SELECT * FROM labels WHERE id = ?', [id]);
    if (!existingLabel) {
      return res.status(404).json({ error: 'Label not found' });
    }

    // Check if new name conflicts with existing label
    if (name && name !== existingLabel.name) {
      const nameExists = await database.get('SELECT id FROM labels WHERE name = ? AND id != ?', [name, id]);
      if (nameExists) {
        return res.status(400).json({ error: 'Label with this name already exists' });
      }
    }

    await database.run(`
      UPDATE labels 
      SET name = ?, color = ?, description = ?
      WHERE id = ?
    `, [
      name || existingLabel.name,
      color || existingLabel.color,
      description !== undefined ? description : existingLabel.description,
      id
    ]);

    const updatedLabel = await database.get('SELECT * FROM labels WHERE id = ?', [id]);
    res.json(updatedLabel);

  } catch (error) {
    console.error('Error updating label:', error);
    res.status(500).json({ error: 'Failed to update label' });
  }
});

// Delete label
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const label = await database.get('SELECT * FROM labels WHERE id = ?', [id]);
    if (!label) {
      return res.status(404).json({ error: 'Label not found' });
    }

    // Check if label is being used by customers
    const usageCount = await database.get('SELECT COUNT(*) as count FROM customer_labels WHERE label_id = ?', [id]);
    if (usageCount.count > 0) {
      return res.status(400).json({ 
        error: `Cannot delete label. It is currently assigned to ${usageCount.count} customer(s)` 
      });
    }

    await database.run('DELETE FROM labels WHERE id = ?', [id]);
    res.json({ message: 'Label deleted successfully' });

  } catch (error) {
    console.error('Error deleting label:', error);
    res.status(500).json({ error: 'Failed to delete label' });
  }
});

// Assign label to customer
router.post('/:id/assign', async (req, res) => {
  try {
    const { id } = req.params;
    const { customerIds } = req.body;

    if (!Array.isArray(customerIds) || customerIds.length === 0) {
      return res.status(400).json({ error: 'Customer IDs array is required' });
    }

    // Verify label exists
    const label = await database.get('SELECT * FROM labels WHERE id = ?', [id]);
    if (!label) {
      return res.status(404).json({ error: 'Label not found' });
    }

    await database.beginTransaction();

    try {
      for (const customerId of customerIds) {
        // Check if customer exists
        const customer = await database.get('SELECT id FROM customers WHERE id = ?', [customerId]);
        if (customer) {
          // Insert or ignore if already exists
          await database.run(`
            INSERT OR IGNORE INTO customer_labels (customer_id, label_id)
            VALUES (?, ?)
          `, [customerId, id]);
        }
      }

      await database.commit();
      res.json({ message: `Label "${label.name}" assigned successfully` });

    } catch (error) {
      await database.rollback();
      throw error;
    }

  } catch (error) {
    console.error('Error assigning label:', error);
    res.status(500).json({ error: 'Failed to assign label' });
  }
});

// Remove label from customer
router.post('/:id/remove', async (req, res) => {
  try {
    const { id } = req.params;
    const { customerIds } = req.body;

    if (!Array.isArray(customerIds) || customerIds.length === 0) {
      return res.status(400).json({ error: 'Customer IDs array is required' });
    }

    // Verify label exists
    const label = await database.get('SELECT * FROM labels WHERE id = ?', [id]);
    if (!label) {
      return res.status(404).json({ error: 'Label not found' });
    }

    await database.beginTransaction();

    try {
      for (const customerId of customerIds) {
        await database.run(`
          DELETE FROM customer_labels 
          WHERE customer_id = ? AND label_id = ?
        `, [customerId, id]);
      }

      await database.commit();
      res.json({ message: `Label "${label.name}" removed successfully` });

    } catch (error) {
      await database.rollback();
      throw error;
    }

  } catch (error) {
    console.error('Error removing label:', error);
    res.status(500).json({ error: 'Failed to remove label' });
  }
});

module.exports = router;