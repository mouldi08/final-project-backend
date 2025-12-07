# Chat Application Backend

A production-ready, scalable chat application backend built with Node.js, Express, Socket.IO, MongoDB, and Redis.

## Features

- ✅ **Authentication & Authorization**
  - JWT-based authentication
  - Password hashing with bcrypt
  - Role-based access control (user, admin, moderator)
  - Permission-based features

- ✅ **Real-Time Messaging**
  - WebSocket support via Socket.IO
  - Real-time bi-directional messaging
  - Private and group chats
  - Typing indicators
  - Read receipts
  - Presence tracking (online/offline)

- ✅ **Database Layer**
  - MongoDB for messages, chats, and users
  - Redis for caching, presence, and message queues
  - Optimized indexes for performance

- ✅ **Media Handling**
  - Pre-signed upload URLs (AWS S3)
  - Automatic image optimization
  - Thumbnail generation
  - Multiple file type support

- ✅ **Security**
  - Rate limiting
  - Input validation
  - Security headers (Helmet)
  - CORS configuration

## Prerequisites

- Node.js (v14 or higher)
- MongoDB (v4.4 or higher)
- Redis (v6 or higher)
- AWS S3 account (for media storage) - Optional

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd express-backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` and add your configuration:
   ```env
   NODE_ENV=development
   PORT=3000
   MONGODB_URI=mongodb://localhost:27017/chat-app
   REDIS_URL=redis://localhost:6379
   JWT_SECRET=your-secret-key
   AWS_ACCESS_KEY_ID=your-aws-key
   AWS_SECRET_ACCESS_KEY=your-aws-secret
   AWS_S3_BUCKET_NAME=your-bucket-name
   ```

4. **Start MongoDB and Redis**
   ```bash
   # MongoDB
   mongod
   
   # Redis
   redis-server
   ```

5. **Start the server**
   ```bash
   # Development
   npm run dev
   
   # Production
   npm start
   ```

The server will start on `http://localhost:3000`

## Project Structure

```
express-backend/
├── bin/
│   └── www                 # Server entry point
├── config/
│   ├── database.js         # MongoDB connection
│   └── redis.js            # Redis connection
├── controllers/
│   ├── authController.js   # Authentication logic
│   ├── chatController.js   # Chat management
│   ├── messageController.js # Message handling
│   └── mediaController.js  # Media upload
├── middleware/
│   ├── auth.js             # JWT authentication
│   ├── errorHandler.js     # Error handling
│   ├── rateLimiter.js      # Rate limiting
│   └── validator.js        # Input validation
├── models/
│   ├── User.js             # User schema
│   ├── Chat.js             # Chat schema
│   └── Message.js          # Message schema
├── routes/
│   ├── auth.js             # Auth routes
│   ├── chats.js            # Chat routes
│   ├── messages.js         # Message routes
│   └── media.js            # Media routes
├── services/
│   ├── redisService.js     # Redis operations
│   ├── socketService.js    # WebSocket server
│   └── mediaService.js     # Media handling
├── utils/
│   └── jwt.js              # JWT utilities
├── docs/
│   ├── ARCHITECTURE.md     # System architecture
│   └── API.md              # API documentation
├── app.js                  # Express app setup
├── package.json
└── README.md
```

## API Documentation

See [docs/API.md](docs/API.md) for complete API documentation.

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for detailed architecture documentation.

## WebSocket Connection

Connect to the WebSocket server:

```javascript
import io from 'socket.io-client';

const socket = io('http://localhost:3000', {
  auth: {
    token: 'your-jwt-token'
  }
});

// Listen for events
socket.on('message:new', (data) => {
  console.log('New message:', data);
});

// Send message
socket.emit('message:send', {
  chatId: 'chat_id',
  content: 'Hello!'
});
```

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `NODE_ENV` | Environment (development/production) | Yes |
| `PORT` | Server port | Yes |
| `MONGODB_URI` | MongoDB connection string | Yes |
| `REDIS_URL` | Redis connection string | Yes |
| `JWT_SECRET` | JWT secret key | Yes |
| `JWT_EXPIRES_IN` | JWT expiration time | No |
| `CLIENT_URL` | Frontend URL for CORS | No |
| `AWS_ACCESS_KEY_ID` | AWS access key | No* |
| `AWS_SECRET_ACCESS_KEY` | AWS secret key | No* |
| `AWS_S3_BUCKET_NAME` | S3 bucket name | No* |

*Required only if using S3 for media storage

## Testing

```bash
npm test
```

## Production Deployment

1. **Set environment variables** in your hosting platform
2. **Use a process manager** like PM2:
   ```bash
   pm2 start bin/www --name chat-backend
   ```
3. **Set up reverse proxy** (Nginx recommended)
4. **Enable HTTPS** with SSL certificates
5. **Configure MongoDB** with replica sets for high availability
6. **Use Redis Cluster** for scalability
7. **Set up monitoring** and logging

## CI/CD Pipeline

Suggested CI/CD setup:

1. **GitHub Actions** or **GitLab CI**
2. **Docker** containerization
3. **Kubernetes** or **ECS** for orchestration
4. **Automated testing** before deployment
5. **Database migrations** on deployment

## Security Considerations

- Change default JWT secrets in production
- Use strong passwords for databases
- Enable MongoDB authentication
- Use Redis AUTH if exposed
- Configure CORS properly
- Use HTTPS in production
- Regularly update dependencies
- Monitor for security vulnerabilities

## Performance Optimization

- Use Redis caching for frequently accessed data
- Implement database indexes (already included)
- Use pagination for large datasets
- Optimize images before storage
- Use CDN for media files
- Implement connection pooling

## License

MIT

## Support

For issues and questions, please open an issue on GitHub.

