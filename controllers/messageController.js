const Message = require('../models/Message');
const Chat = require('../models/Chat');
const redisService = require('../services/redisService');

// @desc    Send a message
// @route   POST /api/chats/:chatId/messages
// @access  Private
exports.sendMessage = async (req, res, next) => {
  try {
    const { chatId } = req.params;
    const { content, type = 'text', media, replyTo } = req.body;
    const userId = req.userId;

    // Verify chat exists and user is participant
    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found',
      });
    }

    if (!chat.isParticipant(userId)) {
      return res.status(403).json({
        success: false,
        message: 'You are not a participant of this chat',
      });
    }

    // Validate message content
    if (!content && !media?.url) {
      return res.status(400).json({
        success: false,
        message: 'Message content or media is required',
      });
    }

    // Create message
    const message = await Message.create({
      chat: chatId,
      sender: userId,
      content,
      type,
      media: media || null,
      replyTo: replyTo || null,
    });

    // Populate message
    await message.populate('sender', 'username displayName avatar');
    if (replyTo) {
      await message.populate('replyTo');
    }

    // Update chat's last message
    chat.lastMessage = message._id;
    chat.lastMessageAt = new Date();
    await chat.save();

    // Invalidate chat cache
    await redisService.invalidateChatCache(chatId);

    // Queue message for offline participants
    const onlineUsers = await redisService.getOnlineUsers();
    chat.participants.forEach(async (participant) => {
      const participantId = participant.user.toString();
      if (!onlineUsers.includes(participantId) && participantId !== userId.toString()) {
        await redisService.queueMessage(participantId, {
          chatId,
          message: message.toObject(),
        });
      }
    });

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: message,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get messages from a chat
// @route   GET /api/chats/:chatId/messages
// @access  Private
exports.getMessages = async (req, res, next) => {
  try {
    const { chatId } = req.params;
    const { page = 1, limit = 50, before } = req.query;
    const userId = req.userId;

    // Verify chat exists and user is participant
    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found',
      });
    }

    if (!chat.isParticipant(userId)) {
      return res.status(403).json({
        success: false,
        message: 'You are not a participant of this chat',
      });
    }

    // Build query
    const query = {
      chat: chatId,
      deletedAt: null,
    };

    if (before) {
      query.createdAt = { $lt: new Date(before) };
    }

    // Get messages
    const messages = await Message.find(query)
      .populate('sender', 'username displayName avatar')
      .populate('replyTo')
      .populate('readBy.user', 'username displayName avatar')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .exec();

    // Reverse to get chronological order
    messages.reverse();

    res.json({
      success: true,
      data: messages,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: await Message.countDocuments(query),
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark message as read
// @route   POST /api/messages/:messageId/read
// @access  Private
exports.markAsRead = async (req, res, next) => {
  try {
    const { messageId } = req.params;
    const userId = req.userId;

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found',
      });
    }

    // Verify user is chat participant
    const chat = await Chat.findById(message.chat);
    if (!chat.isParticipant(userId)) {
      return res.status(403).json({
        success: false,
        message: 'You are not a participant of this chat',
      });
    }

    await message.markAsRead(userId);

    // Update participant's last read message
    const participant = chat.getParticipantInfo(userId);
    if (participant) {
      participant.lastReadMessage = messageId;
      participant.lastReadAt = new Date();
      await chat.save();
    }

    res.json({
      success: true,
      message: 'Message marked as read',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark all messages in chat as read
// @route   POST /api/chats/:chatId/read
// @access  Private
exports.markAllAsRead = async (req, res, next) => {
  try {
    const { chatId } = req.params;
    const userId = req.userId;

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found',
      });
    }

    if (!chat.isParticipant(userId)) {
      return res.status(403).json({
        success: false,
        message: 'You are not a participant of this chat',
      });
    }

    // Get last message
    const lastMessage = await Message.findOne({
      chat: chatId,
      deletedAt: null,
    }).sort({ createdAt: -1 });

    if (lastMessage) {
      await lastMessage.markAsRead(userId);

      // Update participant's last read message
      const participant = chat.getParticipantInfo(userId);
      if (participant) {
        participant.lastReadMessage = lastMessage._id;
        participant.lastReadAt = new Date();
        await chat.save();
      }
    }

    res.json({
      success: true,
      message: 'All messages marked as read',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Edit message
// @route   PUT /api/messages/:messageId
// @access  Private
exports.editMessage = async (req, res, next) => {
  try {
    const { messageId } = req.params;
    const { content } = req.body;
    const userId = req.userId;

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found',
      });
    }

    if (message.sender.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only edit your own messages',
      });
    }

    message.content = content;
    message.editedAt = new Date();
    await message.save();

    res.json({
      success: true,
      message: 'Message updated successfully',
      data: message,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete message
// @route   DELETE /api/messages/:messageId
// @access  Private
exports.deleteMessage = async (req, res, next) => {
  try {
    const { messageId } = req.params;
    const userId = req.userId;

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found',
      });
    }

    // Check permissions
    const chat = await Chat.findById(message.chat);
    const canDelete =
      message.sender.toString() === userId.toString() ||
      chat.isAdmin(userId) ||
      req.user.permissions.canDeleteMessages;

    if (!canDelete) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to delete this message',
      });
    }

    // Soft delete
    message.deletedAt = new Date();
    await message.save();

    res.json({
      success: true,
      message: 'Message deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add reaction to message
// @route   POST /api/messages/:messageId/reactions
// @access  Private
exports.addReaction = async (req, res, next) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;
    const userId = req.userId;

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found',
      });
    }

    await message.addReaction(userId, emoji);

    res.json({
      success: true,
      message: 'Reaction added successfully',
      data: message,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Remove reaction from message
// @route   DELETE /api/messages/:messageId/reactions
// @access  Private
exports.removeReaction = async (req, res, next) => {
  try {
    const { messageId } = req.params;
    const userId = req.userId;

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found',
      });
    }

    await message.removeReaction(userId);

    res.json({
      success: true,
      message: 'Reaction removed successfully',
      data: message,
    });
  } catch (error) {
    next(error);
  }
};

