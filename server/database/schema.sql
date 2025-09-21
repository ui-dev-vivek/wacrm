-- Customer Management System Database Schema
-- SQLite database for WhatsApp Bulk Messaging with CMS

-- Customers table - main customer records
CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(20) UNIQUE NOT NULL,
    email VARCHAR(255),
    address TEXT,
    status VARCHAR(50) DEFAULT 'active', -- active, inactive, blocked
    source VARCHAR(50) DEFAULT 'manual', -- manual, whatsapp_group, csv_import, etc.
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    notes TEXT
);

-- Labels table - for tagging customers (VIP, Lead, Pending, etc.)
CREATE TABLE IF NOT EXISTS labels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(100) UNIQUE NOT NULL,
    color VARCHAR(7) DEFAULT '#3B82F6', -- hex color code
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Customer Labels - many-to-many relationship
CREATE TABLE IF NOT EXISTS customer_labels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    label_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    FOREIGN KEY (label_id) REFERENCES labels(id) ON DELETE CASCADE,
    UNIQUE(customer_id, label_id)
);

-- Groups table - for grouping customers (region, type, interest)
CREATE TABLE IF NOT EXISTS customer_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    group_type VARCHAR(50) DEFAULT 'custom', -- region, type, interest, custom
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100) DEFAULT 'system'
);

-- Group Members - many-to-many relationship
CREATE TABLE IF NOT EXISTS group_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL,
    customer_id INTEGER NOT NULL,
    added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES customer_groups(id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    UNIQUE(group_id, customer_id)
);

-- Reminders table - for follow-ups and tasks
CREATE TABLE IF NOT EXISTS reminders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    reminder_date DATETIME NOT NULL,
    reminder_type VARCHAR(50) DEFAULT 'follow-up', -- follow-up, renewal, task, call, meeting
    status VARCHAR(50) DEFAULT 'pending', -- pending, completed, cancelled, overdue
    priority VARCHAR(20) DEFAULT 'medium', -- low, medium, high, urgent
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME NULL,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

-- Message History - track all messages sent to customers
CREATE TABLE IF NOT EXISTS message_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER,
    phone VARCHAR(20) NOT NULL, -- can be null if customer is deleted
    message_content TEXT NOT NULL,
    message_type VARCHAR(50) DEFAULT 'whatsapp', -- whatsapp, sms, email
    template_id INTEGER NULL, -- reference to templates table if template was used
    campaign_id VARCHAR(100) NULL, -- for grouping bulk messages
    status VARCHAR(50) DEFAULT 'sent', -- sent, delivered, failed, pending
    sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    delivered_at DATETIME NULL,
    error_message TEXT NULL,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
    FOREIGN KEY (template_id) REFERENCES templates(id) ON DELETE SET NULL
);

-- Interaction History - track all interactions with customers
CREATE TABLE IF NOT EXISTS interaction_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    interaction_type VARCHAR(50) NOT NULL, -- call, email, meeting, note, message
    title VARCHAR(255) NOT NULL,
    description TEXT,
    interaction_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    duration_minutes INTEGER NULL, -- for calls and meetings
    outcome VARCHAR(100) NULL, -- successful, follow-up-needed, no-response, etc.
    created_by VARCHAR(100) DEFAULT 'system',
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

-- Import History - track import operations
CREATE TABLE IF NOT EXISTS import_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename VARCHAR(255) NOT NULL,
    total_records INTEGER NOT NULL,
    successful_imports INTEGER NOT NULL,
    failed_imports INTEGER NOT NULL,
    import_type VARCHAR(50) DEFAULT 'csv', -- csv, excel
    imported_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    imported_by VARCHAR(100) DEFAULT 'system',
    error_log TEXT NULL
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
CREATE INDEX IF NOT EXISTS idx_customers_status ON customers(status);
CREATE INDEX IF NOT EXISTS idx_customers_created_at ON customers(created_at);
CREATE INDEX IF NOT EXISTS idx_message_history_customer_id ON message_history(customer_id);
CREATE INDEX IF NOT EXISTS idx_message_history_sent_at ON message_history(sent_at);
CREATE INDEX IF NOT EXISTS idx_reminders_customer_id ON reminders(customer_id);
CREATE INDEX IF NOT EXISTS idx_reminders_date ON reminders(reminder_date);
CREATE INDEX IF NOT EXISTS idx_reminders_status ON reminders(status);
CREATE INDEX IF NOT EXISTS idx_interaction_history_customer_id ON interaction_history(customer_id);

-- Insert default labels
INSERT OR IGNORE INTO labels (name, color, description) VALUES 
('VIP', '#F59E0B', 'Very Important Person'),
('Lead', '#10B981', 'Potential Customer'),
('Active', '#3B82F6', 'Active Customer'),
('Pending', '#F97316', 'Pending Follow-up'),
('Cold', '#6B7280', 'Cold Lead'),
('Hot', '#EF4444', 'Hot Lead');

-- Insert default groups
INSERT OR IGNORE INTO customer_groups (name, description, group_type) VALUES 
('All Customers', 'Default group for all customers', 'system'),
('VIP Customers', 'High-value customers', 'custom'),
('New Leads', 'Recently added leads', 'custom'),
('Regional - North', 'Customers from North region', 'region'),
('Regional - South', 'Customers from South region', 'region'),
('Regional - East', 'Customers from East region', 'region'),
('Regional - West', 'Customers from West region', 'region');