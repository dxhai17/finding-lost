const path = require('path');
const multer = require('multer');
const { uploadBuffer, removeUploadedFiles } = require('../services/storage.service');

// Vercel Functions giới hạn body ~4.5MB/request => ảnh đã được frontend nén, backend chỉ nhận <= 1MB/ảnh
const MAX_IMAGE_SIZE = 1 * 1024 * 1024;
const MAX_IMAGE_COUNT = 5;

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const createImageUploadMiddleware = (folder, prefix, fieldSpecs) => {
  // Lưu tạm trong RAM (serverless không ghi được đĩa), sau đó đẩy lên Supabase Storage
  const storage = multer.memoryStorage();

  const fileFilter = (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const err = new Error('Chỉ chấp nhận file ảnh định dạng JPG, PNG, WEBP hoặc GIF');
      err.code = 'INVALID_FILE_TYPE';
      return cb(err, false);
    }
    return cb(null, true);
  };

  const multerUpload = multer({
    storage,
    fileFilter,
    limits: {
      fileSize: MAX_IMAGE_SIZE,
      files: MAX_IMAGE_COUNT,
    },
  }).fields(fieldSpecs);

  return (req, res, next) => {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.includes('multipart/form-data')) {
      req.uploadedFiles = [];
      return next();
    }

    return multerUpload(req, res, async (err) => {
      if (err) {
        let message = err.message || 'Lỗi tải ảnh lên máy chủ';
        if (err.code === 'LIMIT_FILE_SIZE') {
          message = 'Kích thước mỗi ảnh sau khi nén không được vượt quá 1MB';
        } else if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
          message = 'Chỉ được tải lên tối đa 5 ảnh cho mỗi yêu cầu';
        }

        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message,
          },
        });
      }

      const collected = [];
      for (const spec of fieldSpecs) {
        if (req.files && req.files[spec.name]) {
          collected.push(...req.files[spec.name]);
        }
      }

      try {
        await Promise.all(
          collected.map(async (file) => {
            const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
            const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
            const { storagePath, storageUrl } = await uploadBuffer(
              folder,
              `${prefix}-${uniqueSuffix}${ext}`,
              file.buffer,
              file.mimetype
            );
            file.storagePath = storagePath;
            file.storageUrl = storageUrl;
            file.buffer = undefined; // giải phóng RAM
          })
        );
      } catch (uploadError) {
        await removeUploadedFiles(collected);
        return next(uploadError);
      }

      req.uploadedFiles = collected;
      return next();
    });
  };
};

const handleItemImageUpload = createImageUploadMiddleware('items', 'item', [
  { name: 'images', maxCount: MAX_IMAGE_COUNT },
  { name: 'image', maxCount: 1 },
]);

const handleClaimProofUpload = createImageUploadMiddleware('proofs', 'proof', [
  { name: 'proofImages', maxCount: MAX_IMAGE_COUNT },
  { name: 'images', maxCount: MAX_IMAGE_COUNT },
]);

// Ảnh minh chứng của người nhặt được đồ gửi cho tin báo mất
const handleFoundReportImageUpload = createImageUploadMiddleware('found-reports', 'found', [
  { name: 'images', maxCount: MAX_IMAGE_COUNT },
]);

module.exports = {
  handleItemImageUpload,
  handleClaimProofUpload,
  handleFoundReportImageUpload,
};
