# Customer Management System Integration
Use /Client For Frontend and /server for backend .
sqlight for databases.
## Task
Integrate a **Customer Management System (CMS)** into the existing project (Whatsapp Bulk Messanger).
the coustomer managment is related to the Whatsapp messages.

## Requirements
1. **Customer Labeling** – Allow tagging/labeling of customers (e.g., VIP, Lead, Pending, Active).
2. **Customer Grouping** – Implement grouping functionality (e.g., by region, type, interest).
3. **Reminder Feature** – Add reminders/notifications for follow-ups, renewals, or tasks linked with customers.
4. **Bulk Messaging** – Enable sending bulk messages (SMS/Email/WhatsApp as supported) to selected customers, groups, or imported numbers.
5. **Import by Number** – Allow users to upload/import customer numbers directly (CSV/Excel) and add them into the system.
6. **Database** – Use **SQLite** as the database for storing customer records, labels, groups, reminders, and message logs.

## Additional Suggested Features
- Customer contact details (name, phone, email, address).
- Interaction history (calls, emails, notes, bulk messages).
- Search & filter customers by labels, groups, or status.
- Import/Export complete data (CSV/Excel).
- Message templates for faster bulk communication.
- Basic analytics (number of customers per group, upcoming reminders, messages sent, active vs inactive customers).
- Role-based access control (admin, staff, viewer).
- API endpoints to integrate with external systems (optional).

## Deliverables
- Database schema (SQLite) with necessary tables (customers, labels, groups, reminders, history, messages).
- CRUD operations for customers and associated entities.
- UI components for:
  - Managing customers
  - Setting labels
  - Creating groups
  - Adding reminders
  - Importing contacts
  - Sending bulk messages
- Documentation for setup and usage.