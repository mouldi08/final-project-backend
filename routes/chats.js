const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const messageController = require('../controllers/messageController');
const {
  authenticate,
  isChatParticipant,
  isChatAdmin,
} = require('../middleware/auth');
const { validateCreateChat, validateSendMessage, validateMongoId } = require('../middleware/validator');
const { messageLimiter } = require('../middleware/rateLimiter');

// Chat routes
router.post('/', authenticate, validateCreateChat, chatController.createChat);
router.get('/', authenticate, chatController.getChats);
router.get('/:chatId', authenticate, validateMongoId('chatId'), isChatParticipant, chatController.getChat);
router.put('/:chatId', authenticate, validateMongoId('chatId'), isChatAdmin, chatController.updateChat);
router.post('/:chatId/archive', authenticate, validateMongoId('chatId'), isChatParticipant, chatController.archiveChat);
router.post('/:chatId/participants', authenticate, validateMongoId('chatId'), isChatAdmin, chatController.addParticipant);
router.delete('/:chatId/participants/:userId', authenticate, validateMongoId('chatId'), validateMongoId('userId'), chatController.removeParticipant);

// Message routes
router.post('/:chatId/messages', authenticate, validateMongoId('chatId'), isChatParticipant, messageLimiter, validateSendMessage, messageController.sendMessage);
router.get('/:chatId/messages', authenticate, validateMongoId('chatId'), isChatParticipant, messageController.getMessages);
router.post('/:chatId/read', authenticate, validateMongoId('chatId'), isChatParticipant, messageController.markAllAsRead);

module.exports = router;

