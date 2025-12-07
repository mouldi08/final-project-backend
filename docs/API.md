# Chat Application API Documentation

## Base URL
```
http://localhost:3000/api
```

## Authentication

Most endpoints require authentication via JWT token. Include the token in the request header:

```
Authorization: Bearer <token>
```

Or as a cookie:
```
Cookie: token=<token>
```

---

## Authentication Endpoints

### POST /api/auth/signup
Register a new user.

**Request Body:**
```json
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "password123",
  "displayName": "John Doe" // optional
}
```

**Response:**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "id": "user_id",
      "username": "johndoe",
      "email": "john@example.com",
      "displayName": "John Doe",
      "role": "user",
      "isOnline": true
    },
    "token": "jwt_token",
    "refreshToken": "refresh_token"
  }
}
```

### POST /api/auth/login
Login user.

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": { ... },
    "token": "jwt_token",
    "refreshToken": "refresh_token"
  }
}
```

### GET /api/auth/me
Get current user profile.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "user_id",
    "username": "johndoe",
    "email": "john@example.com",
    "displayName": "John Doe",
    "avatar": "url",
    "role": "user",
    "isOnline": true,
    "lastSeen": "2024-01-01T00:00:00.000Z"
  }
}
```

### POST /api/auth/logout
Logout user.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "message": "Logout successful"
}
```

---

## Chat Endpoints

### POST /api/chats
Create a new chat.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "type": "private", // or "group"
  "participants": ["user_id_1", "user_id_2"], // For private: only one other user
  "name": "Group Chat Name", // Required for group chats
  "description": "Group description" // Optional
}
```

**Response:**
```json
{
  "success": true,
  "message": "Chat created successfully",
  "data": {
    "_id": "chat_id",
    "type": "group",
    "participants": [...],
    "name": "Group Chat Name",
    "createdBy": "user_id",
    "lastMessage": null,
    "lastMessageAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### GET /api/chats
Get user's chats.

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `type` (optional): Filter by type (`private` or `group`)
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 20)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "chat_id",
      "type": "private",
      "participants": [...],
      "lastMessage": { ... },
      "lastMessageAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 10
  }
}
```

### GET /api/chats/:chatId
Get single chat details.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "data": {
    "_id": "chat_id",
    "type": "group",
    "participants": [...],
    "name": "Group Chat",
    "description": "Description",
    "createdBy": { ... },
    "lastMessage": { ... }
  }
}
```

### PUT /api/chats/:chatId
Update chat (admin only).

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "name": "Updated Name",
  "description": "Updated description",
  "avatar": "avatar_url",
  "settings": {
    "isPublic": false,
    "allowMemberInvites": true,
    "maxMembers": 100
  }
}
```

### POST /api/chats/:chatId/participants
Add participant to group chat (admin only).

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "userId": "user_id"
}
```

### DELETE /api/chats/:chatId/participants/:userId
Remove participant from chat.

**Headers:** `Authorization: Bearer <token>`

### POST /api/chats/:chatId/archive
Archive a chat.

**Headers:** `Authorization: Bearer <token>`

---

## Message Endpoints

### POST /api/chats/:chatId/messages
Send a message.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "content": "Hello, world!",
  "type": "text", // "text", "image", "file", "audio", "video", "system"
  "media": {
    "url": "https://example.com/image.jpg",
    "thumbnail": "https://example.com/thumb.jpg",
    "filename": "image.jpg",
    "mimeType": "image/jpeg",
    "size": 1024000
  }, // Optional
  "replyTo": "message_id" // Optional
}
```

**Response:**
```json
{
  "success": true,
  "message": "Message sent successfully",
  "data": {
    "_id": "message_id",
    "chat": "chat_id",
    "sender": { ... },
    "content": "Hello, world!",
    "type": "text",
    "readBy": [],
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### GET /api/chats/:chatId/messages
Get messages from a chat.

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50)
- `before` (optional): Get messages before this timestamp (ISO date string)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "message_id",
      "chat": "chat_id",
      "sender": { ... },
      "content": "Hello!",
      "type": "text",
      "readBy": [...],
      "reactions": [...],
      "createdAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 100
  }
}
```

### POST /api/chats/:chatId/read
Mark all messages in chat as read.

**Headers:** `Authorization: Bearer <token>`

### POST /api/messages/:messageId/read
Mark a specific message as read.

**Headers:** `Authorization: Bearer <token>`

### PUT /api/messages/:messageId
Edit a message (sender only).

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "content": "Updated message content"
}
```

### DELETE /api/messages/:messageId
Delete a message (soft delete).

**Headers:** `Authorization: Bearer <token>`

### POST /api/messages/:messageId/reactions
Add reaction to message.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "emoji": "👍"
}
```

### DELETE /api/messages/:messageId/reactions
Remove reaction from message.

**Headers:** `Authorization: Bearer <token>`

---

## Media Endpoints

### POST /api/media/upload-url
Generate pre-signed upload URL.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "fileName": "image.jpg",
  "fileType": "image/jpeg",
  "fileSize": 1024000
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "uploadUrl": "https://s3.amazonaws.com/...",
    "fileKey": "uploads/1234567890/uuid.jpg",
    "fileName": "uuid.jpg",
    "expiresIn": 3600
  }
}
```

### POST /api/media/upload-image
Upload and optimize image directly.

**Headers:** `Authorization: Bearer <token>`

**Request:** `multipart/form-data` with `image` field

**Response:**
```json
{
  "success": true,
  "message": "Image uploaded and optimized successfully",
  "data": {
    "url": "https://s3.amazonaws.com/...",
    "key": "uploads/...",
    "thumbnailUrl": "https://s3.amazonaws.com/...",
    "fileName": "uuid.jpg",
    "size": 512000
  }
}
```

### DELETE /api/media/:fileKey
Delete media file.

**Headers:** `Authorization: Bearer <token>`

---

## WebSocket Events

### Client → Server Events

#### `chat:join`
Join a chat room.
```javascript
socket.emit('chat:join', chatId);
```

#### `chat:leave`
Leave a chat room.
```javascript
socket.emit('chat:leave', chatId);
```

#### `message:send`
Send a message.
```javascript
socket.emit('message:send', {
  chatId: 'chat_id',
  content: 'Hello!',
  type: 'text',
  media: { ... }, // Optional
  replyTo: 'message_id' // Optional
});
```

#### `typing:start`
Start typing indicator.
```javascript
socket.emit('typing:start', { chatId: 'chat_id' });
```

#### `typing:stop`
Stop typing indicator.
```javascript
socket.emit('typing:stop', { chatId: 'chat_id' });
```

#### `message:read`
Mark message as read.
```javascript
socket.emit('message:read', {
  messageId: 'message_id',
  chatId: 'chat_id'
});
```

#### `presence:update`
Update presence (heartbeat).
```javascript
socket.emit('presence:update');
```

### Server → Client Events

#### `user:online`
User came online.
```javascript
socket.on('user:online', (data) => {
  // data: { userId, user }
});
```

#### `user:offline`
User went offline.
```javascript
socket.on('user:offline', (data) => {
  // data: { userId }
});
```

#### `chat:joined`
Successfully joined chat room.
```javascript
socket.on('chat:joined', (data) => {
  // data: { chatId }
});
```

#### `message:new`
New message received.
```javascript
socket.on('message:new', (data) => {
  // data: { message, chatId }
});
```

#### `messages:queued`
Queued messages for offline user.
```javascript
socket.on('messages:queued', (messages) => {
  // messages: Array of queued messages
});
```

#### `typing:start`
User started typing.
```javascript
socket.on('typing:start', (data) => {
  // data: { chatId, user }
});
```

#### `typing:stop`
User stopped typing.
```javascript
socket.on('typing:stop', (data) => {
  // data: { chatId, userId }
});
```

#### `message:read`
Message was read by user.
```javascript
socket.on('message:read', (data) => {
  // data: { messageId, userId, readAt }
});
```

#### `error`
Error occurred.
```javascript
socket.on('error', (data) => {
  // data: { message, error? }
});
```

---

## Error Responses

All errors follow this format:

```json
{
  "success": false,
  "message": "Error message",
  "errors": [...] // Optional validation errors
}
```

**Status Codes:**
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `429` - Too Many Requests (Rate Limit)
- `500` - Internal Server Error

---

## Rate Limits

- **General API**: 100 requests per 15 minutes
- **Authentication**: 5 requests per 15 minutes
- **Messages**: 30 messages per minute
- **File Uploads**: 50 uploads per hour

Rate limit headers:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1234567890
```

