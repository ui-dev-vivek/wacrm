const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

class Database {
  constructor() {
    this.db = null;
    this.dbPath = path.join(__dirname, 'cms.db');
    this.schemaPath = path.join(__dirname, 'schema.sql');
  }

  // Initialize database connection
  async connect() {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          console.error('❌ Error connecting to SQLite database:', err.message);
          reject(err);
        } else {
          console.log('✅ Connected to SQLite CMS database');
          this.initializeSchema()
            .then(() => resolve())
            .catch(reject);
        }
      });
    });
  }

  // Initialize database schema
  async initializeSchema() {
    try {
      if (fs.existsSync(this.schemaPath)) {
        const schema = fs.readFileSync(this.schemaPath, 'utf8');
        const statements = schema.split(';').filter(stmt => stmt.trim());
        
        for (const statement of statements) {
          if (statement.trim()) {
            await this.run(statement);
          }
        }
        console.log('✅ Database schema initialized successfully');
        
        // Run migrations
        await this.runMigrations();
        
      } else {
        console.warn('⚠️ Schema file not found, creating basic structure');
      }
    } catch (error) {
      console.error('❌ Error initializing database schema:', error);
      throw error;
    }
  }

  // Run database migrations
  async runMigrations() {
    try {
      // Check if source column exists in customers table
      const columns = await this.all("PRAGMA table_info(customers)");
      const hasSourceColumn = columns.some(col => col.name === 'source');
      
      if (!hasSourceColumn) {
        console.log('🔄 Adding source column to customers table...');
        await this.run("ALTER TABLE customers ADD COLUMN source VARCHAR(50) DEFAULT 'manual'");
        console.log('✅ Source column added successfully');
      }
      
      console.log('✅ Database migrations completed');
    } catch (error) {
      console.error('❌ Error running migrations:', error);
      // Don't throw error to prevent app from crashing on migration issues
    }
  }

  // Execute a SQL statement
  run(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function(err) {
        if (err) {
          console.error('❌ Database run error:', err.message);
          console.error('SQL:', sql);
          reject(err);
        } else {
          resolve({ id: this.lastID, changes: this.changes });
        }
      });
    });
  }

  // Get a single row
  get(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) {
          console.error('❌ Database get error:', err.message);
          console.error('SQL:', sql);
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  // Get all rows
  all(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) {
          console.error('❌ Database all error:', err.message);
          console.error('SQL:', sql);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  // Close database connection
  close() {
    return new Promise((resolve) => {
      if (this.db) {
        this.db.close((err) => {
          if (err) {
            console.error('❌ Error closing database:', err.message);
          } else {
            console.log('✅ Database connection closed');
          }
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  // Begin transaction
  async beginTransaction() {
    await this.run('BEGIN TRANSACTION');
  }

  // Commit transaction
  async commit() {
    await this.run('COMMIT');
  }

  // Rollback transaction
  async rollback() {
    await this.run('ROLLBACK');
  }

  // Execute multiple statements in a transaction
  async transaction(statements) {
    try {
      await this.beginTransaction();
      const results = [];
      
      for (const { sql, params } of statements) {
        const result = await this.run(sql, params);
        results.push(result);
      }
      
      await this.commit();
      return results;
    } catch (error) {
      await this.rollback();
      throw error;
    }
  }

  // Get database statistics
  async getStats() {
    try {
      const tables = ['customers', 'labels', 'customer_groups', 'reminders', 'message_history', 'interaction_history'];
      const stats = {};
      
      for (const table of tables) {
        const result = await this.get(`SELECT COUNT(*) as count FROM ${table}`);
        stats[table] = result.count;
      }
      
      return stats;
    } catch (error) {
      console.error('❌ Error getting database stats:', error);
      return {};
    }
  }
}

// Create singleton instance
const database = new Database();

module.exports = database;