// server/routes/templates.js
const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const router = express.Router();

// Initialize SQLite database
const dbPath = path.join(__dirname, "..", "templates.db");
const db = new sqlite3.Database(dbPath);

// Create templates table if it doesn't exist
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT DEFAULT 'general',
      variables TEXT DEFAULT '[]',
      usage_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
});

// GET /api/templates - Get all templates
router.get("/", (req, res) => {
  const query = `
    SELECT id, name, content, category, variables, usage_count, 
           created_at, updated_at 
    FROM templates 
    ORDER BY updated_at DESC
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      console.error("Error fetching templates:", err);
      return res.status(500).json({ error: "Failed to fetch templates" });
    }

    // Parse variables JSON string back to array
    const templates = rows.map((row) => ({
      ...row,
      variables: JSON.parse(row.variables || "[]"),
    }));

    res.json(templates);
  });
});

// GET /api/templates/:id - Get specific template
router.get("/:id", (req, res) => {
  const { id } = req.params;

  const query = `
    SELECT id, name, content, category, variables, usage_count, 
           created_at, updated_at 
    FROM templates 
    WHERE id = ?
  `;

  db.get(query, [id], (err, row) => {
    if (err) {
      console.error("Error fetching template:", err);
      return res.status(500).json({ error: "Failed to fetch template" });
    }

    if (!row) {
      return res.status(404).json({ error: "Template not found" });
    }

    // Parse variables JSON string back to array
    const template = {
      ...row,
      variables: JSON.parse(row.variables || "[]"),
    };

    res.json(template);
  });
});

// POST /api/templates - Create new template
router.post("/", (req, res) => {
  const { name, content, category = "general", variables = [] } = req.body;

  if (!name || !content) {
    return res.status(400).json({ error: "Name and content are required" });
  }

  const query = `
    INSERT INTO templates (name, content, category, variables, created_at, updated_at)
    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `;

  const variablesJson = JSON.stringify(variables);

  db.run(query, [name, content, category, variablesJson], function (err) {
    if (err) {
      console.error("Error creating template:", err);
      return res.status(500).json({ error: "Failed to create template" });
    }

    res.status(201).json({
      id: this.lastID,
      name,
      content,
      category,
      variables,
      usage_count: 0,
      message: "Template created successfully",
    });
  });
});

// PUT /api/templates/:id - Update template
router.put("/:id", (req, res) => {
  const { id } = req.params;
  const { name, content, category, variables = [] } = req.body;

  if (!name || !content) {
    return res.status(400).json({ error: "Name and content are required" });
  }

  const query = `
    UPDATE templates 
    SET name = ?, content = ?, category = ?, variables = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  const variablesJson = JSON.stringify(variables);

  db.run(query, [name, content, category, variablesJson, id], function (err) {
    if (err) {
      console.error("Error updating template:", err);
      return res.status(500).json({ error: "Failed to update template" });
    }

    if (this.changes === 0) {
      return res.status(404).json({ error: "Template not found" });
    }

    res.json({
      id: parseInt(id),
      name,
      content,
      category,
      variables,
      message: "Template updated successfully",
    });
  });
});

// DELETE /api/templates/:id - Delete template
router.delete("/:id", (req, res) => {
  const { id } = req.params;

  const query = "DELETE FROM templates WHERE id = ?";

  db.run(query, [id], function (err) {
    if (err) {
      console.error("Error deleting template:", err);
      return res.status(500).json({ error: "Failed to delete template" });
    }

    if (this.changes === 0) {
      return res.status(404).json({ error: "Template not found" });
    }

    res.json({ message: "Template deleted successfully" });
  });
});

// POST /api/templates/:id/use - Increment usage count
router.post("/:id/use", (req, res) => {
  const { id } = req.params;

  const query = `
    UPDATE templates 
    SET usage_count = usage_count + 1, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  db.run(query, [id], function (err) {
    if (err) {
      console.error("Error updating usage count:", err);
      return res.status(500).json({ error: "Failed to update usage count" });
    }

    if (this.changes === 0) {
      return res.status(404).json({ error: "Template not found" });
    }

    res.json({ message: "Usage count updated" });
  });
});

// POST /api/templates/:id/usage - Increment usage count (with support for bulk)
router.post("/:id/usage", (req, res) => {
  const { id } = req.params;
  const { count = 1 } = req.body; // Default to 1 if not specified

  const query = `
    UPDATE templates 
    SET usage_count = usage_count + ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  db.run(query, [count, id], function (err) {
    if (err) {
      console.error("Error updating usage count:", err);
      return res.status(500).json({ error: "Failed to update usage count" });
    }

    if (this.changes === 0) {
      return res.status(404).json({ error: "Template not found" });
    }

    res.json({ message: "Usage count updated", count: count });
  });
});

// GET /api/templates/category/:category - Get templates by category
router.get("/category/:category", (req, res) => {
  const { category } = req.params;

  const query = `
    SELECT id, name, content, category, variables, usage_count, 
           created_at, updated_at 
    FROM templates 
    WHERE category = ?
    ORDER BY name ASC
  `;

  db.all(query, [category], (err, rows) => {
    if (err) {
      console.error("Error fetching templates by category:", err);
      return res.status(500).json({ error: "Failed to fetch templates" });
    }

    // Parse variables JSON string back to array
    const templates = rows.map((row) => ({
      ...row,
      variables: JSON.parse(row.variables || "[]"),
    }));

    res.json(templates);
  });
});

// Helper function to replace variables in template content
const replaceVariables = (content, variables) => {
  let result = content;

  Object.keys(variables).forEach((key) => {
    const placeholder = `{${key}}`;
    const value = variables[key] || placeholder; // Keep placeholder if no value provided
    result = result.replace(
      new RegExp(placeholder.replace(/[{}]/g, "\\$&"), "g"),
      value
    );
  });

  return result;
};

// POST /api/templates/:id/preview - Preview template with variables
router.post("/:id/preview", (req, res) => {
  const { id } = req.params;
  const { variables = {} } = req.body;

  const query = "SELECT content FROM templates WHERE id = ?";

  db.get(query, [id], (err, row) => {
    if (err) {
      console.error("Error fetching template for preview:", err);
      return res.status(500).json({ error: "Failed to fetch template" });
    }

    if (!row) {
      return res.status(404).json({ error: "Template not found" });
    }

    const previewContent = replaceVariables(row.content, variables);

    res.json({
      original: row.content,
      preview: previewContent,
      variables: Object.keys(variables),
    });
  });
});

module.exports = router;
