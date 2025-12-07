const express = require('express');
const router = express.Router();
const mediaController = require('../controllers/mediaController');
const { authenticate } = require('../middleware/auth');
const { uploadLimiter } = require('../middleware/rateLimiter');

router.post('/upload-url', authenticate, uploadLimiter, mediaController.generateUploadUrl);
router.post('/upload-image', authenticate, uploadLimiter, mediaController.uploadImage);
router.delete('/:fileKey', authenticate, mediaController.deleteMedia);

module.exports = router;

