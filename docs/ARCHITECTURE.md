# Chat Application Backend - System Architecture

## Overview

This is a production-ready, scalable chat application backend built with Node.js, Express, Socket.IO, MongoDB, and Redis. The system supports real-time messaging, presence tracking, media handling, and role-based access control.

## High-Level Architecture

```
┌─────────────────┐
│   Client Apps   │
│  (Web/Mobile)   │
└────────┬────────┘
         │
         │ HTTP/REST + WebSocket
         │
┌────────▼─────────────────────────────────────┐
│         Express Server                        │
│  ┌────────────────────────────────────────┐  │
│  │  REST API Layer                        │  │
│  │  - Authentication                      │  │
│  │  - Chat Management                     │  │
│  │  - Message Handling                    │  │
│  │  - Media Upload                        │  │
│  └────────────────────────────────────────┘  │
│  ┌────────────────────────────────────────┐  │
│  │  WebSocket Layer (Socket.IO)           │  │
│  │  - Real-time Messaging                 │  │
│  │  - Typing Indicators                   │  │
│  │  - Read Receipts                       │  │
│  │  - Presence Tracking                   │  │
│  └────────────────────────────────────────┘  │
└────────┬──────────────────────────────────────┘
         │
    ┌────┴────┬──────────────┬─────────────┐
    │         │              │             │
┌───▼───┐ ┌──▼───┐    ┌──────▼──────┐ ┌───▼────┐
│MongoDB│ │Redis │    │  AWS S3 /   │ │  JWT   │
│       │ │      │    │  GCS        │ │Tokens  │
│Messages│ │Cache │    │             │ │        │
│Chats  │ │Presence│   │Media Files  │ │Auth    │
│Users  │ │Queue  │    │             │ │        │
└───────┘ └──────┘    └─────────────┘ └────────┘
```

## Technology Stack

### Core Technologies
- **Node.js**: Runtime environment
- **Express.js**: Web framework
- **Socket.IO**: WebSocket library for real-time communication
- **MongoDB**: Primary database (NoSQL) for messages, chats, users
- **Mongoose**: MongoDB object modeling
- **Redis**: In-memory data store for caching and real-time features

### Security & Authentication
- **JWT (jsonwebtoken)**: Token-based authentication
- **bcryptjs**: Password hashing
- **Helmet**: Security headers
- **CORS**: Cross-origin resource sharing

### Media Handling
- **AWS SDK**: S3 integration for file storage
- **Sharp**: Image optimization and processing
- **Multer**: File upload handling

### Additional Tools
- **express-validator**: Input validation
- **express-rate-limit**: Rate limiting
- **dotenv**: Environment variable management

## Service-by-Service Breakdown

### 1. Authentication Service
**Location**: `controllers/authController.js`, `routes/auth.js`

**Responsibilities**:
- User registration with password hashing
- User login with JWT token generation
- Token refresh mechanism
- User session management

**Key Features**:
- Secure password hashing with bcrypt
- JWT token generation and validation
- Role-based access control (user, admin, moderator)
- Permission-based features

### 2. Chat Service
**Location**: `controllers/chatController.js`, `routes/chats.js`

**Responsibilities**:
- Create private and group chats
- Manage chat participants
- Update chat settings
- Archive chats

**Key Features**:
- Private chats (1-on-1)
- Group chats with admin controls
- Participant management
- Chat caching in Redis

### 3. Message Service
**Location**: `controllers/messageController.js`, `routes/messages.js`

**Responsibilities**:
- Send and receive messages
- Message editing and deletion
- Read receipts
- Message reactions
- Reply to messages

**Key Features**:
- Text, image, file, audio, video message types
- Message queuing for offline users
- Soft delete (preserves message history)
- Message reactions (emojis)

### 4. WebSocket Service
**Location**: `services/socketService.js`

**Responsibilities**:
- Real-time bidirectional messaging
- Typing indicators
- Read receipts
- Presence tracking
- Room/channel management

**Key Features**:
- Socket.IO with JWT authentication
- Automatic room joining based on user chats
- Typing indicator with Redis TTL
- Presence tracking with heartbeat
- Message queuing for offline users

### 5. Redis Service
**Location**: `services/redisService.js`

**Responsibilities**:
- Online presence tracking
- Typing indicators
- Chat caching
- Message queuing
- Rate limiting
- Active conversation tracking

**Key Features**:
- TTL-based presence (5-minute expiration)
- Typing indicators (5-second TTL)
- Chat cache (1-hour TTL)
- Message queue (24-hour TTL)

### 6. Media Service
**Location**: `services/mediaService.js`, `controllers/mediaController.js`

**Responsibilities**:
- Generate pre-signed upload URLs
- Image optimization
- File upload handling
- File deletion

**Key Features**:
- Pre-signed S3 URLs for direct client uploads
- Automatic image optimization with Sharp
- Thumbnail generation
- File type and size validation

## Database Schema

### User Schema
```javascript
{
  username: String (unique, required)
  email: String (unique, required)
  password: String (hashed, required)
  displayName: String
  avatar: String (URL)
  role: Enum ['user', 'admin', 'moderator']
  isOnline: Boolean
  lastSeen: Date
  status: Enum ['active', 'suspended', 'deleted']
  permissions: {
    canCreateGroupChats: Boolean
    canDeleteMessages: Boolean
    canManageUsers: Boolean
  }
}
```

### Chat Schema
```javascript
{
  type: Enum ['private', 'group']
  participants: [{
    user: ObjectId (ref: User)
    role: Enum ['member', 'admin', 'moderator']
    joinedAt: Date
    lastReadMessage: ObjectId (ref: Message)
    lastReadAt: Date
  }]
  name: String (for group chats)
  description: String
  avatar: String (URL)
  createdBy: ObjectId (ref: User)
  admins: [ObjectId (ref: User)]
  settings: {
    isPublic: Boolean
    allowMemberInvites: Boolean
    maxMembers: Number
  }
  lastMessage: ObjectId (ref: Message)
  lastMessageAt: Date
  isArchived: Boolean
}
```

### Message Schema
```javascript
{
  chat: ObjectId (ref: Chat, required)
  sender: ObjectId (ref: User, required)
  content: String
  type: Enum ['text', 'image', 'file', 'audio', 'video', 'system']
  media: {
    url: String
    thumbnail: String
    filename: String
    mimeType: String
    size: Number
  }
  readBy: [{
    user: ObjectId (ref: User)
    readAt: Date
  }]
  editedAt: Date
  deletedAt: Date (soft delete)
  replyTo: ObjectId (ref: Message)
  reactions: [{
    user: ObjectId (ref: User)
    emoji: String
    createdAt: Date
  }]
}
```

## Redis Key Structures

### Presence Tracking
- `presence:{userId}` - User online status (TTL: 300s)
- `online:users` - Set of online user IDs

### Typing Indicators
- `typing:{chatId}:{userId}` - Typing status (TTL: 5s)

### Chat Caching
- `chat:{chatId}` - Cached chat data (TTL: 3600s)

### Message Queuing
- `queue:{userId}` - List of queued messages for offline users (TTL: 86400s)

### Active Conversations
- `active:{userId}` - List of active chat IDs (TTL: 1800s)

### Session Management
- `session:{userId}` - User's socket session ID (TTL: 86400s)

## Security Features

1. **Authentication**:
   - JWT-based authentication
   - Password hashing with bcrypt (salt rounds: 10)
   - Token expiration and refresh mechanism

2. **Authorization**:
   - Role-based access control (RBAC)
   - Permission-based access control
   - Chat-level permissions

3. **Rate Limiting**:
   - API rate limiting (100 requests/15min)
   - Auth rate limiting (5 requests/15min)
   - Message rate limiting (30 messages/min)
   - Upload rate limiting (50 uploads/hour)

4. **Security Headers**:
   - Helmet.js for security headers
   - CORS configuration
   - Input validation with express-validator

## Scalability Considerations

1. **Horizontal Scaling**:
   - Stateless API design
   - Redis for shared state
   - Socket.IO with Redis adapter (can be added)

2. **Database Optimization**:
   - Indexed fields for faster queries
   - Pagination for large datasets
   - Caching frequently accessed data

3. **Message Queue**:
   - Redis-based message queue for offline users
   - Prevents message loss during disconnections

4. **Media Handling**:
   - Pre-signed URLs for direct S3 uploads (reduces server load)
   - Image optimization to reduce storage and bandwidth

## Deployment Recommendations

1. **Environment Variables**: Use `.env` file for configuration
2. **Process Manager**: Use PM2 for production
3. **Load Balancer**: Nginx or AWS ELB
4. **Database**: MongoDB Atlas or self-hosted with replica sets
5. **Redis**: Redis Cloud or ElastiCache
6. **Storage**: AWS S3 or Google Cloud Storage
7. **Monitoring**: Use tools like New Relic, DataDog, or CloudWatch

## CI/CD Pipeline Suggestions

1. **Version Control**: Git with feature branches
2. **Testing**: Jest for unit and integration tests
3. **Linting**: ESLint for code quality
4. **CI/CD**: GitHub Actions, GitLab CI, or Jenkins
5. **Deployment**: Docker containers with Kubernetes or ECS
6. **Database Migrations**: Mongoose migrations or manual scripts

