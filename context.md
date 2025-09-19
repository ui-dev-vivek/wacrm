# WhatsApp CRM System - Project Context

## Project Overview

**WhatsApp CRM (WACRM)** is a comprehensive customer relationship management system built around WhatsApp messaging capabilities. It provides a web-based interface for managing WhatsApp communications, group interactions, and bulk messaging operations with anti-ban protection mechanisms.

## Tech Stack

### Frontend

- **Framework**: React 19.1.0 with React Router DOM 7.6.3
- **Build Tool**: Vite 7.0.4
- **UI Framework**: Bootstrap 5.3.7
- **HTTP Client**: Axios 1.10.0
- **Additional Libraries**:
  - react-toastify (notifications)
  - papaparse (CSV handling)
  - uuid (unique ID generation)

### Backend

- **Runtime**: Node.js with Express 5.1.0
- **WhatsApp Integration**: whatsapp-web.js 1.31.0
- **Database**: SQLite3 5.1.7
- **File Upload**: Multer 2.0.1
- **Additional Libraries**:
  - cors (cross-origin resource sharing)
  - socket.io (real-time communication)
  - qrcode (QR code generation)
  - fs-extra (enhanced file system operations)
  - csv-parser (CSV file processing)

## Architecture

### Client-Side Structure

```
client/
├── src/
│   ├── components/
│   │   └── Navbar.jsx          # Navigation bar with logout
│   ├── pages/
│   │   ├── Login.jsx           # QR authentication
│   │   ├── Dashboard.jsx       # Main dashboard
│   │   ├── BulkMessage.jsx     # Bulk messaging interface
│   │   ├── SendMessage.jsx     # Single message sender
│   │   ├── Groups.jsx          # Group management
│   │   └── ExtractMembers.jsx  # Group member extraction
│   ├── App.jsx                 # Main application component
│   └── main.jsx               # Application entry point
├── package.json
└── vite.config.js
```

### Server-Side Structure

```
server/
├── routes/
│   ├── auth.js                 # Authentication routes
│   ├── message.js              # Message sending routes
│   ├── groups.js               # Group management routes
│   └── message-queue.json      # Persistent message queue
├── services/
│   └── whatsapp.js            # WhatsApp client service
├── index.js                   # Server entry point
└── package.json
```

## Core Features

### 1. WhatsApp Authentication

- **QR Code Login**: Displays QR code for WhatsApp Web authentication
- **Session Management**: Persistent login sessions using LocalAuth
- **Connection Status**: Real-time connection status monitoring
- **Auto-reconnection**: Handles disconnections gracefully

### 2. Messaging System

- **Single Message**: Send individual messages to specific numbers
- **Bulk Messaging**: Send messages to multiple recipients with anti-ban protection
- **Media Support**: Send images, PDFs, and other media files
- **Message Queue**: Persistent queue system for reliable message delivery
- **Anti-Ban Features**:
  - Randomized delays (4-8 seconds between messages)
  - Typing indicators simulation
  - Rate limiting (60 messages per hour)
  - Retry mechanism with exponential backoff

### 3. Group Management

- **Group Discovery**: List all WhatsApp groups
- **Member Extraction**: Extract member phone numbers from groups
- **CSV Export**: Download member lists as CSV files
- **Search & Filter**: Search members by name or phone number
- **Bulk Selection**: Select all or specific members for export

### 4. User Interface

- **Responsive Design**: Bootstrap-based responsive UI
- **Real-time Notifications**: Toast notifications for user feedback
- **Progress Tracking**: Real-time progress indicators for bulk operations
- **Form Validation**: Input validation for phone numbers and messages
- **File Preview**: Preview images before sending

## API Endpoints

### Authentication

- `GET /api/auth/logout` - Logout and clear session

### Messaging

- `POST /api/message/send` - Send single message with optional media
- `POST /api/message/send-bulk` - Send bulk messages with queue management

### Groups

- `GET /api/groups/all` - Get all WhatsApp groups
- `GET /api/groups/:id/members` - Extract members from specific group

### System

- `GET /` - Get authentication status and QR code

## Key Configuration

### Anti-Ban Protection

```javascript
BULK_SEND_CONFIG = {
  MIN_DELAY: 4000, // 4 seconds minimum delay
  MAX_DELAY: 8000, // 8 seconds maximum delay
  MESSAGES_PER_HOUR: 60, // Rate limit
  TYPING_INDICATOR: true, // Simulate human typing
  MAX_RETRIES: 1, // Retry failed messages once
};
```

### File Upload Limits

- Maximum file size: 5MB
- Supported formats: JPEG, PNG, GIF, WebP, PDF
- Automatic cleanup of temporary files

## Security Features

1. **Input Validation**: Strict validation of phone numbers (Indian format: 91xxxxxxxxxx)
2. **File Type Validation**: Whitelist-based file type checking
3. **Rate Limiting**: Built-in rate limiting to prevent spam
4. **Session Management**: Secure session handling with auto-cleanup
5. **Error Handling**: Comprehensive error handling and logging

## Deployment Considerations

### Development

- Client runs on Vite dev server (default port 5173)
- Server runs on Express (port 5000)
- CORS enabled for cross-origin requests

### Production Requirements

- Node.js environment with Chrome/Chromium for Puppeteer
- Adequate storage for WhatsApp session data
- Process manager (PM2) recommended for auto-restart
- Consider using reverse proxy (nginx) for client-server routing

## Data Flow

1. **Authentication**: User scans QR code → WhatsApp session established
2. **Group Loading**: Client fetches groups → Server queries WhatsApp client
3. **Member Extraction**: User selects group → Server extracts participants → Client downloads CSV
4. **Message Sending**: User submits message → Server queues message → WhatsApp delivers with delays
5. **Status Updates**: Real-time progress updates via polling/WebSocket

## Known Limitations

1. **ExtractMembers.jsx**: Currently under development (placeholder component)
2. **WhatsApp Rate Limits**: Subject to WhatsApp's anti-spam policies
3. **Single Session**: Only one WhatsApp account per server instance
4. **Browser Dependency**: Requires headless Chrome for WhatsApp Web

## Future Enhancements

- Real-time WebSocket communication for live updates
- Message scheduling and campaigns
- Contact management with CRM features
- Analytics and reporting dashboard
- Multi-account support
- Message templates and automation
- Database integration for message history
