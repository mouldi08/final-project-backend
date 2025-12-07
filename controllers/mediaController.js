const mediaService = require('../services/mediaService');
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });

// @desc    Generate pre-signed upload URL
// @route   POST /api/media/upload-url
// @access  Private
exports.generateUploadUrl = async (req, res, next) => {
  try {
    const { fileName, fileType, fileSize } = req.body;

    if (!fileName || !fileType || !fileSize) {
      return res.status(400).json({
        success: false,
        message: 'fileName, fileType, and fileSize are required',
      });
    }

    // Validate file size (e.g., max 10MB)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (fileSize > maxSize) {
      return res.status(400).json({
        success: false,
        message: 'File size exceeds maximum limit of 10MB',
      });
    }

    // Validate file type
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'video/mp4',
      'video/webm',
      'audio/mpeg',
      'audio/wav',
      'application/pdf',
    ];

    if (!allowedTypes.includes(fileType)) {
      return res.status(400).json({
        success: false,
        message: 'File type not allowed',
      });
    }

    const uploadData = await mediaService.generatePresignedUploadUrl(
      fileName,
      fileType,
      fileSize
    );

    res.json({
      success: true,
      data: uploadData,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Upload and optimize image
// @route   POST /api/media/upload-image
// @access  Private
exports.uploadImage = [
  upload.single('image'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No image file provided',
        });
      }

      const result = await mediaService.uploadAndOptimizeImage(
        req.file.buffer,
        req.file.originalname,
        {
          maxWidth: 1920,
          maxHeight: 1080,
          quality: 80,
          thumbnail: true,
        }
      );

      res.json({
        success: true,
        message: 'Image uploaded and optimized successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },
];

// @desc    Delete media file
// @route   DELETE /api/media/:fileKey
// @access  Private
exports.deleteMedia = async (req, res, next) => {
  try {
    const { fileKey } = req.params;

    const deleted = await mediaService.deleteFile(fileKey);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'File not found or could not be deleted',
      });
    }

    res.json({
      success: true,
      message: 'File deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

