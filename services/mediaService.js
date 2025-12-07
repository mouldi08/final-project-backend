const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const sharp = require('sharp');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

// Configure AWS S3 Client (v3)
const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const BUCKET_NAME = process.env.AWS_S3_BUCKET_NAME;

class MediaService {
  // Generate pre-signed URL for upload
  async generatePresignedUploadUrl(fileName, fileType, fileSize) {
    const fileExtension = path.extname(fileName);
    const uniqueFileName = `${uuidv4()}${fileExtension}`;
    const key = `uploads/${Date.now()}/${uniqueFileName}`;

    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      ContentType: fileType,
      ContentLength: fileSize,
      ACL: 'public-read', // Or 'private' if you want private files
    });

    // Generate pre-signed URL (expires in 1 hour)
    const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });

    return {
      uploadUrl,
      fileKey: key,
      fileName: uniqueFileName,
      expiresIn: 3600,
    };
  }

  // Generate pre-signed URL for download (for private files)
  async generatePresignedDownloadUrl(fileKey, expiresIn = 3600) {
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: fileKey,
    });

    return await getSignedUrl(s3Client, command, { expiresIn });
  }

  // Upload file directly (alternative to pre-signed URLs)
  async uploadFile(fileBuffer, fileName, fileType) {
    const fileExtension = path.extname(fileName);
    const uniqueFileName = `${uuidv4()}${fileExtension}`;
    const key = `uploads/${Date.now()}/${uniqueFileName}`;

    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      Body: fileBuffer,
      ContentType: fileType,
      ACL: 'public-read',
    });

    await s3Client.send(command);

    // Construct the URL manually since v3 doesn't return Location
    const url = `https://${BUCKET_NAME}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/${key}`;

    return {
      url,
      key,
      fileName: uniqueFileName,
    };
  }

  // Optimize and upload image
  async uploadAndOptimizeImage(fileBuffer, fileName, options = {}) {
    const {
      maxWidth = 1920,
      maxHeight = 1080,
      quality = 80,
      thumbnail = true,
    } = options;

    try {
      // Optimize main image
      const optimizedImage = await sharp(fileBuffer)
        .resize(maxWidth, maxHeight, {
          fit: 'inside',
          withoutEnlargement: true,
        })
        .jpeg({ quality })
        .toBuffer();

      // Generate thumbnail if requested
      let thumbnailUrl = null;
      if (thumbnail) {
        const thumbnailBuffer = await sharp(fileBuffer)
          .resize(300, 300, {
            fit: 'cover',
          })
          .jpeg({ quality: 70 })
          .toBuffer();

        const thumbnailKey = `thumbnails/${uuidv4()}.jpg`;
        const thumbnailCommand = new PutObjectCommand({
          Bucket: BUCKET_NAME,
          Key: thumbnailKey,
          Body: thumbnailBuffer,
          ContentType: 'image/jpeg',
          ACL: 'public-read',
        });

        await s3Client.send(thumbnailCommand);

        thumbnailUrl = `https://${BUCKET_NAME}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/${thumbnailKey}`;
      }

      // Upload optimized image
      const fileExtension = path.extname(fileName);
      const uniqueFileName = `${uuidv4()}${fileExtension}`;
      const key = `uploads/${Date.now()}/${uniqueFileName}`;

      const uploadCommand = new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        Body: optimizedImage,
        ContentType: 'image/jpeg',
        ACL: 'public-read',
      });

      await s3Client.send(uploadCommand);

      // Construct the URL manually since v3 doesn't return Location
      const url = `https://${BUCKET_NAME}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/${key}`;

      return {
        url,
        key,
        thumbnailUrl,
        fileName: uniqueFileName,
        size: optimizedImage.length,
      };
    } catch (error) {
      throw new Error(`Image optimization failed: ${error.message}`);
    }
  }

  // Delete file from S3
  async deleteFile(fileKey) {
    const command = new DeleteObjectCommand({
      Bucket: BUCKET_NAME,
      Key: fileKey,
    });

    try {
      await s3Client.send(command);
      return true;
    } catch (error) {
      console.error('Error deleting file:', error);
      return false;
    }
  }

  // Get file metadata
  async getFileMetadata(fileKey) {
    const command = new HeadObjectCommand({
      Bucket: BUCKET_NAME,
      Key: fileKey,
    });

    try {
      const data = await s3Client.send(command);
      return {
        size: data.ContentLength,
        contentType: data.ContentType,
        lastModified: data.LastModified,
      };
    } catch (error) {
      return null;
    }
  }
}

module.exports = new MediaService();

