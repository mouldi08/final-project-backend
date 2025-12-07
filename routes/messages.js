const express = require('express');
const router = express.Router();
const messageController = require('../controllers/messageController');
const { authenticate } = require('../middleware/auth');
const { validateMongoId } = require('../middleware/validator');

router.post('/:messageId/read', authenticate, validateMongoId('messageId'), messageController.markAsRead);
router.put('/:messageId', authenticate, validateMongoId('messageId'), messageController.editMessage);
router.delete('/:messageId', authenticate, validateMongoId('messageId'), messageController.deleteMessage);
router.post('/:messageId/reactions', authenticate, validateMongoId('messageId'), messageController.addReaction);
router.delete('/:messageId/reactions', authenticate, validateMongoId('messageId'), messageController.removeReaction);

module.exports = router;

