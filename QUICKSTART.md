# Quick Start Guide

## Prerequisites Check

Before starting, ensure you have:
- ✅ Node.js (v14+) installed
- ✅ MongoDB running
- ✅ Redis running

## 5-Minute Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
```bash
# Copy example file
cp env.example .env

# Edit .env with your settings (minimum required):
# - MONGODB_URI
# - REDIS_URL
# - JWT_SECRET
```

### 3. Start Services

**Option A: Docker (Recommended)**
```bash
docker-compose up -d
```

**Option B: Manual**
```bash
# Terminal 1: MongoDB
mongod

# Terminal 2: Redis
redis-server

# Terminal 3: Application
npm start
```

### 4. Test the API

```bash
# Health check
curl http://localhost:3000/health

# Register user
curl -X POST http://localhost:3000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "email": "test@example.com",
    "password": "password123"
  }'

# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

## WebSocket Connection Test

```javascript
// Using socket.io-client in Node.js or browser
const io = require('socket.io-client');

const socket = io('http://localhost:3000', {
  auth: {
    token: 'YOUR_JWT_TOKEN_HERE'
  }
});

socket.on('connect', () => {
  console.log('Connected!');
  
  // Join a chat
  socket.emit('chat:join', 'chat_id');
  
  // Send a message
  socket.emit('message:send', {
    chatId: 'chat_id',
    content: 'Hello, World!'
  });
});

socket.on('message:new', (data) => {
  console.log('New message:', data);
});
```

## Common Commands

```bash
# Development mode (with auto-reload)
npm run dev

# Production mode
npm start

# View logs (if using PM2)
pm2 logs chat-backend

# Restart application
pm2 restart chat-backend
```

## Next Steps

1. **Read the API Documentation**: See `docs/API.md`
2. **Understand the Architecture**: See `docs/ARCHITECTURE.md`
3. **Deploy to Production**: See `docs/DEPLOYMENT.md`
4. **Connect Your Frontend**: Use the REST API and WebSocket events

## Troubleshooting

**Port already in use?**
```bash
# Change PORT in .env or kill process
lsof -ti:3000 | xargs kill
```

**MongoDB connection error?**
- Check if MongoDB is running: `mongosh`
- Verify MONGODB_URI in .env

**Redis connection error?**
- Check if Redis is running: `redis-cli ping`
- Verify REDIS_URL in .env

**Module not found?**
```bash
npm install
```

## Support

For detailed documentation:
- API: `docs/API.md`
- Architecture: `docs/ARCHITECTURE.md`
- Deployment: `docs/DEPLOYMENT.md`

