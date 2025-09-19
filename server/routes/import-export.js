const express = require('express');
const router = express.Router();
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');
const database = require('../database/connection');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', 'uploads', 'imports');
    // Create directory if it doesn't exist
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1E9)}-${file.originalname}`;
    cb(null, uniqueName);
  }
});

const fileFilter = (req, file, cb) => {
  // Accept CSV files
  if (file.mimetype === 'text/csv' || 
      file.originalname.toLowerCase().endsWith('.csv') ||
      file.mimetype === 'application/vnd.ms-excel') {
    cb(null, true);
  } else {
    cb(new Error('Only CSV files are allowed'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Import customers from CSV
router.post('/customers', upload.single('csvFile'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No CSV file uploaded' });
  }

  const filePath = req.file.path;
  const results = [];
  const errors = [];
  let processedCount = 0;
  let successCount = 0;
  let duplicateCount = 0;
  let errorCount = 0;

  try {
    // Parse CSV file
    const parsePromise = new Promise((resolve, reject) => {
      fs.createReadStream(filePath)
        .pipe(csv({
          // Handle different CSV formats
          mapHeaders: ({ header }) => header.trim().toLowerCase()
        }))
        .on('data', (data) => {
          results.push(data);
        })
        .on('end', () => {
          resolve();
        })
        .on('error', (error) => {
          reject(error);
        });
    });

    await parsePromise;

    // Process each row
    for (const [index, row] of results.entries()) {
      processedCount++;
      
      try {
        // Extract customer data - support various column name formats
        const customerData = {
          name: row.name || row.customer_name || row['full name'] || row.fullname || 'Unknown',
          phone: row.phone || row.mobile || row.number || row['phone number'] || row.phonenumber,
          email: row.email || row['email address'] || row.emailaddress || null,
          address: row.address || row.location || null,
          status: 'active'
        };

        // Validate required fields
        if (!customerData.phone) {
          errors.push({
            row: index + 1,
            error: 'Phone number is required',
            data: row
          });
          errorCount++;
          continue;
        }

        // Clean and validate phone number
        customerData.phone = customerData.phone.toString().replace(/\D/g, ''); // Remove non-digits
        
        if (customerData.phone.length < 10) {
          errors.push({
            row: index + 1,
            error: 'Phone number must be at least 10 digits',
            data: row
          });
          errorCount++;
          continue;
        }

        // Check for duplicates
        const existing = await database.get(
          'SELECT id FROM customers WHERE phone = ?',
          [customerData.phone]
        );

        if (existing) {
          duplicateCount++;
          continue;
        }

        // Insert customer
        const result = await database.run(`
          INSERT INTO customers (name, phone, email, address, status, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))
        `, [
          customerData.name,
          customerData.phone,
          customerData.email,
          customerData.address,
          customerData.status
        ]);

        if (result.lastID) {
          successCount++;
        } else {
          errors.push({
            row: index + 1,
            error: 'Failed to insert customer',
            data: row
          });
          errorCount++;
        }

      } catch (error) {
        console.error(`Error processing row ${index + 1}:`, error);
        errors.push({
          row: index + 1,
          error: error.message,
          data: row
        });
        errorCount++;
      }
    }

    // Clean up uploaded file
    fs.unlinkSync(filePath);

    res.json({
      message: 'Import completed',
      summary: {
        total_rows: processedCount,
        successful_imports: successCount,
        duplicates_skipped: duplicateCount,
        errors: errorCount
      },
      errors: errors
    });

  } catch (error) {
    console.error('CSV import error:', error);
    
    // Clean up uploaded file on error
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    
    res.status(500).json({ error: 'Failed to import CSV: ' + error.message });
  }
});

// Export customers to CSV
router.get('/customers/export', async (req, res) => {
  try {
    const {
      format = 'csv',
      include_labels = false,
      include_groups = false,
      status,
      label_ids,
      group_ids
    } = req.query;

    // Build query based on filters
    let query = `
      SELECT DISTINCT c.id, c.name, c.phone, c.email, c.address, c.status, c.created_at, c.updated_at
      FROM customers c
    `;
    
    const joins = [];
    const conditions = [];
    const params = [];

    // Add joins for labels if needed
    if (label_ids || include_labels) {
      joins.push('LEFT JOIN customer_labels cl ON c.id = cl.customer_id');
      joins.push('LEFT JOIN labels l ON cl.label_id = l.id');
    }

    // Add joins for groups if needed
    if (group_ids || include_groups) {
      joins.push('LEFT JOIN group_members gm ON c.id = gm.customer_id');
      joins.push('LEFT JOIN customer_groups cg ON gm.group_id = cg.id');
    }

    // Add conditions
    if (status) {
      conditions.push('c.status = ?');
      params.push(status);
    }

    if (label_ids) {
      const labelIdArray = label_ids.split(',');
      conditions.push(`cl.label_id IN (${labelIdArray.map(() => '?').join(',')})`);
      params.push(...labelIdArray);
    }

    if (group_ids) {
      const groupIdArray = group_ids.split(',');
      conditions.push(`gm.group_id IN (${groupIdArray.map(() => '?').join(',')})`);
      params.push(...groupIdArray);
    }

    // Combine query parts
    if (joins.length > 0) {
      query += ' ' + joins.join(' ');
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY c.created_at DESC';

    const customers = await database.all(query, params);

    if (format === 'json') {
      // If additional data is requested, fetch it
      if (include_labels || include_groups) {
        for (const customer of customers) {
          if (include_labels) {
            const labels = await database.all(`
              SELECT l.name, l.color 
              FROM labels l 
              JOIN customer_labels cl ON l.id = cl.label_id 
              WHERE cl.customer_id = ?
            `, [customer.id]);
            customer.labels = labels;
          }

          if (include_groups) {
            const groups = await database.all(`
              SELECT cg.name, cg.type 
              FROM customer_groups cg 
              JOIN group_members gm ON cg.id = gm.group_id 
              WHERE gm.customer_id = ?
            `, [customer.id]);
            customer.groups = groups;
          }
        }
      }

      return res.json({
        customers,
        exported_at: new Date().toISOString(),
        count: customers.length
      });
    }

    // Generate CSV
    if (customers.length === 0) {
      return res.status(404).json({ error: 'No customers found for export' });
    }

    // Prepare CSV headers
    const headers = ['Name', 'Phone', 'Email', 'Address', 'Status', 'Created Date'];
    
    if (include_labels) {
      headers.push('Labels');
    }
    
    if (include_groups) {
      headers.push('Groups');
    }

    // Prepare CSV rows
    const csvRows = [headers.join(',')];

    for (const customer of customers) {
      const row = [
        `"${(customer.name || '').replace(/"/g, '""')}"`,
        `"${customer.phone || ''}"`,
        `"${(customer.email || '').replace(/"/g, '""')}"`,
        `"${(customer.address || '').replace(/"/g, '""')}"`,
        customer.status || 'active',
        new Date(customer.created_at).toLocaleDateString()
      ];

      if (include_labels) {
        const labels = await database.all(`
          SELECT l.name 
          FROM labels l 
          JOIN customer_labels cl ON l.id = cl.label_id 
          WHERE cl.customer_id = ?
        `, [customer.id]);
        row.push(`"${labels.map(l => l.name).join(', ')}"`);
      }

      if (include_groups) {
        const groups = await database.all(`
          SELECT cg.name 
          FROM customer_groups cg 
          JOIN group_members gm ON cg.id = gm.group_id 
          WHERE gm.customer_id = ?
        `, [customer.id]);
        row.push(`"${groups.map(g => g.name).join(', ')}"`);
      }

      csvRows.push(row.join(','));
    }

    const csvContent = csvRows.join('\n');
    const filename = `customers_export_${new Date().toISOString().split('T')[0]}.csv`;

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvContent);

  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ error: 'Failed to export customers: ' + error.message });
  }
});

// Get import/export statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = await database.get(`
      SELECT 
        COUNT(*) as total_customers,
        COUNT(CASE WHEN created_at >= datetime('now', '-1 day') THEN 1 END) as imported_today,
        COUNT(CASE WHEN created_at >= datetime('now', '-7 days') THEN 1 END) as imported_this_week,
        COUNT(CASE WHEN created_at >= datetime('now', '-30 days') THEN 1 END) as imported_this_month
      FROM customers
    `);

    res.json(stats);
  } catch (error) {
    console.error('Error fetching import/export stats:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

// Download sample CSV template
router.get('/template', (req, res) => {
  const sampleData = [
    ['name', 'phone', 'email', 'address'],
    ['John Doe', '1234567890', 'john@example.com', '123 Main St'],
    ['Jane Smith', '9876543210', 'jane@example.com', '456 Oak Ave'],
    ['Bob Johnson', '5555551234', 'bob@example.com', '789 Pine Rd']
  ];

  const csvContent = sampleData.map(row => 
    row.map(field => `"${field}"`).join(',')
  ).join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="customer_import_template.csv"');
  res.send(csvContent);
});

// Validate CSV before import (preview)
router.post('/customers/validate', upload.single('csvFile'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No CSV file uploaded' });
  }

  const filePath = req.file.path;
  const results = [];
  const issues = [];
  const duplicates = [];

  try {
    // Parse CSV file
    const parsePromise = new Promise((resolve, reject) => {
      fs.createReadStream(filePath)
        .pipe(csv({
          mapHeaders: ({ header }) => header.trim().toLowerCase()
        }))
        .on('data', (data) => {
          results.push(data);
        })
        .on('end', () => {
          resolve();
        })
        .on('error', (error) => {
          reject(error);
        });
    });

    await parsePromise;

    // Validate each row
    for (const [index, row] of results.entries()) {
      const rowIssues = [];
      
      // Check for required fields
      const phone = row.phone || row.mobile || row.number || row['phone number'] || row.phonenumber;
      
      if (!phone) {
        rowIssues.push('Missing phone number');
      } else {
        // Validate phone format
        const cleanPhone = phone.toString().replace(/\D/g, '');
        if (cleanPhone.length < 10) {
          rowIssues.push('Phone number too short (minimum 10 digits)');
        }

        // Check for duplicates in database
        const existing = await database.get(
          'SELECT name FROM customers WHERE phone = ?',
          [cleanPhone]
        );
        
        if (existing) {
          duplicates.push({
            row: index + 1,
            phone: cleanPhone,
            existing_name: existing.name,
            new_name: row.name || row.customer_name || row['full name'] || 'Unknown'
          });
        }
      }

      // Check name
      const name = row.name || row.customer_name || row['full name'] || row.fullname;
      if (!name || name.trim() === '') {
        rowIssues.push('Missing or empty name');
      }

      if (rowIssues.length > 0) {
        issues.push({
          row: index + 1,
          issues: rowIssues,
          data: row
        });
      }
    }

    // Clean up uploaded file
    fs.unlinkSync(filePath);

    res.json({
      total_rows: results.length,
      valid_rows: results.length - issues.length,
      issues_found: issues.length,
      duplicates_found: duplicates.length,
      issues: issues,
      duplicates: duplicates,
      sample_data: results.slice(0, 5) // Show first 5 rows as preview
    });

  } catch (error) {
    console.error('CSV validation error:', error);
    
    // Clean up uploaded file on error
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    
    res.status(500).json({ error: 'Failed to validate CSV: ' + error.message });
  }
});

module.exports = router;