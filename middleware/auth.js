const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Verify JWT token
const authenticate = async (req, res, next) => {
  try {
    // Get token from header or cookie
    const token =
      req.headers.authorization?.replace('Bearer ', '') ||
      req.cookies?.token;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please provide a token.',
      });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Get user from database
    const user = await User.findById(decoded.userId).select('-password');
    
    if (!user || user.status !== 'active') {
      return res.status(401).json({
        success: false,
        message: 'Invalid or inactive user account.',
      });
    }

    // Attach user to request
    req.user = user;
    req.userId = user._id;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token.',
      });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired. Please login again.',
      });
    }
    res.status(500).json({
      success: false,
      message: 'Authentication error.',
      error: error.message,
    });
  }
};

// Check if user has specific role
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Insufficient permissions.',
      });
    }

    next();
  };
};

// Check if user is chat admin or creator
const isChatAdmin = async (req, res, next) => {
  try {
    const { chatId } = req.params;
    const Chat = require('../models/Chat');
    
    const chat = await Chat.findById(chatId);
    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found.',
      });
    }

    if (!chat.isAdmin(req.userId)) {
      return res.status(403).json({
        success: false,
        message: 'Only chat admins can perform this action.',
      });
    }

    req.chat = chat;
    next();
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error checking chat permissions.',
      error: error.message,
    });
  }
};

// Check if user is chat participant
const isChatParticipant = async (req, res, next) => {
  try {
    const { chatId } = req.params;
    const Chat = require('../models/Chat');
    
    const chat = await Chat.findById(chatId);
    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found.',
      });
    }

    if (!chat.isParticipant(req.userId)) {
      return res.status(403).json({
        success: false,
        message: 'You are not a participant of this chat.',
      });
    }

    req.chat = chat;
    next();
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error checking chat participation.',
      error: error.message,
    });
  }
};

module.exports = {
  authenticate,
  authorize,
  isChatAdmin,
  isChatParticipant,
};

