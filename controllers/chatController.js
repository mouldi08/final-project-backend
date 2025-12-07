const Chat = require('../models/Chat');
const Message = require('../models/Message');
const User = require('../models/User');
const redisService = require('../services/redisService');

// @desc    Create a new chat
// @route   POST /api/chats
// @access  Private
exports.createChat = async (req, res, next) => {
  try {
    const { type, participants, name, description } = req.body;
    const userId = req.userId;

    // For private chats, ensure exactly 2 participants
    if (type === 'private') {
      if (participants.length !== 1) {
        return res.status(400).json({
          success: false,
          message: 'Private chats must have exactly 2 participants',
        });
      }

      // Check if private chat already exists
      const existingChat = await Chat.findOne({
        type: 'private',
        participants: {
          $all: [
            { user: userId },
            { user: participants[0] },
          ],
        },
      });

      if (existingChat) {
        return res.json({
          success: true,
          message: 'Chat already exists',
          data: existingChat,
        });
      }
    }

    // Add current user to participants
    const allParticipants = [
      { user: userId, role: 'admin' },
      ...participants.map((p) => ({ user: p, role: 'member' })),
    ];

    // Create chat
    const chat = await Chat.create({
      type,
      participants: allParticipants,
      name: type === 'group' ? name : null,
      description: type === 'group' ? description : null,
      createdBy: userId,
      admins: [userId],
    });

    // Populate participants
    await chat.populate('participants.user', 'username displayName avatar isOnline');

    // Cache chat
    await redisService.cacheChat(chat._id.toString(), chat.toObject());

    res.status(201).json({
      success: true,
      message: 'Chat created successfully',
      data: chat,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user's chats
// @route   GET /api/chats
// @access  Private
exports.getChats = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { type, page = 1, limit = 20 } = req.query;

    const query = {
      'participants.user': userId,
      isArchived: false,
    };

    if (type) {
      query.type = type;
    }

    const chats = await Chat.find(query)
      .populate('participants.user', 'username displayName avatar isOnline')
      .populate('lastMessage')
      .populate('createdBy', 'username displayName avatar')
      .sort({ lastMessageAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .exec();

    res.json({
      success: true,
      data: chats,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: await Chat.countDocuments(query),
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single chat
// @route   GET /api/chats/:chatId
// @access  Private
exports.getChat = async (req, res, next) => {
  try {
    const { chatId } = req.params;

    // Try cache first
    let chat = await redisService.getCachedChat(chatId);

    if (!chat) {
      chat = await Chat.findById(chatId)
        .populate('participants.user', 'username displayName avatar isOnline')
        .populate('lastMessage')
        .populate('createdBy', 'username displayName avatar');

      if (!chat) {
        return res.status(404).json({
          success: false,
          message: 'Chat not found',
        });
      }

      // Cache chat
      await redisService.cacheChat(chatId, chat.toObject());
    }

    res.json({
      success: true,
      data: chat,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update chat
// @route   PUT /api/chats/:chatId
// @access  Private (Admin only)
exports.updateChat = async (req, res, next) => {
  try {
    const { chatId } = req.params;
    const { name, description, avatar, settings } = req.body;

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found',
      });
    }

    if (!chat.isAdmin(req.userId)) {
      return res.status(403).json({
        success: false,
        message: 'Only admins can update chat',
      });
    }

    if (name !== undefined) chat.name = name;
    if (description !== undefined) chat.description = description;
    if (avatar !== undefined) chat.avatar = avatar;
    if (settings !== undefined) chat.settings = { ...chat.settings, ...settings };

    await chat.save();

    // Invalidate cache
    await redisService.invalidateChatCache(chatId);

    res.json({
      success: true,
      message: 'Chat updated successfully',
      data: chat,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add participant to chat
// @route   POST /api/chats/:chatId/participants
// @access  Private
exports.addParticipant = async (req, res, next) => {
  try {
    const { chatId } = req.params;
    const { userId } = req.body;

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found',
      });
    }

    if (chat.type === 'private') {
      return res.status(400).json({
        success: false,
        message: 'Cannot add participants to private chats',
      });
    }

    if (!chat.isAdmin(req.userId) && !chat.settings.allowMemberInvites) {
      return res.status(403).json({
        success: false,
        message: 'Only admins can add participants',
      });
    }

    if (chat.isParticipant(userId)) {
      return res.status(400).json({
        success: false,
        message: 'User is already a participant',
      });
    }

    if (chat.participants.length >= chat.settings.maxMembers) {
      return res.status(400).json({
        success: false,
        message: 'Chat has reached maximum members',
      });
    }

    chat.participants.push({ user: userId, role: 'member' });
    await chat.save();

    // Invalidate cache
    await redisService.invalidateChatCache(chatId);

    res.json({
      success: true,
      message: 'Participant added successfully',
      data: chat,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Remove participant from chat
// @route   DELETE /api/chats/:chatId/participants/:userId
// @access  Private
exports.removeParticipant = async (req, res, next) => {
  try {
    const { chatId, userId } = req.params;

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found',
      });
    }

    // Users can remove themselves, admins can remove anyone
    if (userId !== req.userId.toString() && !chat.isAdmin(req.userId)) {
      return res.status(403).json({
        success: false,
        message: 'Only admins can remove other participants',
      });
    }

    chat.participants = chat.participants.filter(
      (p) => p.user.toString() !== userId
    );

    // Remove from admins if applicable
    chat.admins = chat.admins.filter(
      (admin) => admin.toString() !== userId
    );

    await chat.save();

    // Invalidate cache
    await redisService.invalidateChatCache(chatId);

    res.json({
      success: true,
      message: 'Participant removed successfully',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Archive chat
// @route   POST /api/chats/:chatId/archive
// @access  Private
exports.archiveChat = async (req, res, next) => {
  try {
    const { chatId } = req.params;

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found',
      });
    }

    if (!chat.isParticipant(req.userId)) {
      return res.status(403).json({
        success: false,
        message: 'You are not a participant of this chat',
      });
    }

    chat.isArchived = true;
    await chat.save();

    res.json({
      success: true,
      message: 'Chat archived successfully',
    });
  } catch (error) {
    next(error);
  }
};

