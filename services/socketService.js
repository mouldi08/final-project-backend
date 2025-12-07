const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Chat = require('../models/Chat');
const Message = require('../models/Message');
const redisService = require('./redisService');

let io = null;

const initializeSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || '*',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // Authentication middleware for Socket.IO
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.token;

      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.userId).select('-password');

      if (!user || user.status !== 'active') {
        return next(new Error('Authentication error: Invalid user'));
      }

      socket.userId = user._id.toString();
      socket.user = user.toProfileJSON();
      next();
    } catch (error) {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    console.log(`User connected: ${socket.user.username} (${socket.userId})`);

    // Set user online
    await redisService.setUserOnline(socket.userId);
    await redisService.setUserSession(socket.userId, socket.id);

    // Update user status in database
    await User.findByIdAndUpdate(socket.userId, {
      isOnline: true,
      lastSeen: new Date(),
    });

    // Emit user online status to all connected clients
    io.emit('user:online', {
      userId: socket.userId,
      user: socket.user,
    });

    // Join user's chat rooms
    const userChats = await Chat.find({
      'participants.user': socket.userId,
      isArchived: false,
    });

    userChats.forEach((chat) => {
      socket.join(`chat:${chat._id}`);
    });

    // Send queued messages
    const queuedMessages = await redisService.getQueuedMessages(socket.userId);
    if (queuedMessages.length > 0) {
      socket.emit('messages:queued', queuedMessages);
    }

    // Handle join chat room
    socket.on('chat:join', async (chatId) => {
      try {
        const chat = await Chat.findById(chatId);
        if (chat && chat.isParticipant(socket.userId)) {
          socket.join(`chat:${chatId}`);
          socket.emit('chat:joined', { chatId });
        } else {
          socket.emit('error', { message: 'Not a participant of this chat' });
        }
      } catch (error) {
        socket.emit('error', { message: 'Failed to join chat' });
      }
    });

    // Handle leave chat room
    socket.on('chat:leave', (chatId) => {
      socket.leave(`chat:${chatId}`);
      socket.emit('chat:left', { chatId });
    });

    // Handle send message
    socket.on('message:send', async (data) => {
      try {
        const { chatId, content, type = 'text', media, replyTo } = data;

        // Verify chat and participation
        const chat = await Chat.findById(chatId);
        if (!chat || !chat.isParticipant(socket.userId)) {
          socket.emit('error', { message: 'Not a participant of this chat' });
          return;
        }

        // Validate message
        if (!content && !media?.url) {
          socket.emit('error', { message: 'Message content or media is required' });
          return;
        }

        // Create message
        const message = await Message.create({
          chat: chatId,
          sender: socket.userId,
          content,
          type,
          media: media || null,
          replyTo: replyTo || null,
        });

        await message.populate('sender', 'username displayName avatar');
        if (replyTo) {
          await message.populate('replyTo');
        }

        // Update chat's last message
        chat.lastMessage = message._id;
        chat.lastMessageAt = new Date();
        await chat.save();

        // Invalidate cache
        await redisService.invalidateChatCache(chatId);

        // Emit to all participants in the chat room
        io.to(`chat:${chatId}`).emit('message:new', {
          message: message.toObject(),
          chatId,
        });

        // Queue message for offline participants
        const onlineUsers = await redisService.getOnlineUsers();
        chat.participants.forEach(async (participant) => {
          const participantId = participant.user.toString();
          if (!onlineUsers.includes(participantId) && participantId !== socket.userId) {
            await redisService.queueMessage(participantId, {
              chatId,
              message: message.toObject(),
            });
          }
        });
      } catch (error) {
        socket.emit('error', { message: 'Failed to send message', error: error.message });
      }
    });

    // Handle typing indicator
    socket.on('typing:start', async (data) => {
      try {
        const { chatId } = data;
        const chat = await Chat.findById(chatId);

        if (chat && chat.isParticipant(socket.userId)) {
          await redisService.setTyping(chatId, socket.userId);
          socket.to(`chat:${chatId}`).emit('typing:start', {
            chatId,
            user: socket.user,
          });
        }
      } catch (error) {
        console.error('Typing indicator error:', error);
      }
    });

    socket.on('typing:stop', async (data) => {
      try {
        const { chatId } = data;
        await redisService.removeTyping(chatId, socket.userId);
        socket.to(`chat:${chatId}`).emit('typing:stop', {
          chatId,
          userId: socket.userId,
        });
      } catch (error) {
        console.error('Typing stop error:', error);
      }
    });

    // Handle read receipt
    socket.on('message:read', async (data) => {
      try {
        const { messageId, chatId } = data;
        const message = await Message.findById(messageId);

        if (message) {
          await message.markAsRead(socket.userId);

          // Update participant's last read
          const chat = await Chat.findById(chatId);
          if (chat) {
            const participant = chat.getParticipantInfo(socket.userId);
            if (participant) {
              participant.lastReadMessage = messageId;
              participant.lastReadAt = new Date();
              await chat.save();
            }
          }

          // Emit read receipt to chat room
          io.to(`chat:${chatId}`).emit('message:read', {
            messageId,
            userId: socket.userId,
            readAt: new Date(),
          });
        }
      } catch (error) {
        socket.emit('error', { message: 'Failed to mark message as read' });
      }
    });

    // Handle presence update
    socket.on('presence:update', async () => {
      await redisService.extendUserPresence(socket.userId);
    });

    // Handle disconnect
    socket.on('disconnect', async () => {
      console.log(`User disconnected: ${socket.user.username} (${socket.userId})`);

      // Set user offline after a delay (in case of reconnection)
      setTimeout(async () => {
        const session = await redisService.getUserSession(socket.userId);
        // Only set offline if no active session
        if (!session || session === socket.id) {
          await redisService.setUserOffline(socket.userId);
          await redisService.removeUserSession(socket.userId);

          await User.findByIdAndUpdate(socket.userId, {
            isOnline: false,
            lastSeen: new Date(),
          });

          // Emit user offline status
          io.emit('user:offline', {
            userId: socket.userId,
          });
        }
      }, 5000); // 5 second delay
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error('Socket.IO not initialized. Call initializeSocket() first.');
  }
  return io;
};

module.exports = { initializeSocket, getIO };

