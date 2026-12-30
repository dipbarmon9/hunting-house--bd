const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const UPLOAD_ROOT = path.resolve(__dirname, '..', '..', 'uploads', 'properties');
try {
  fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
} catch {
  // Read-only serverless deployments cannot create local upload dirs
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/png',
  'image/webp'
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.jfif', '.png', '.webp']);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_ROOT);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const normalizedExt = ext === '.jfif' ? '.jpg' : ext;
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? normalizedExt : '.jpg';
    const uniqueName = `prop-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`;
    cb(null, uniqueName);
  }
});

function imageFileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
    const err = new Error('Only JPG, JPEG, JFIF, PNG, and WEBP image files are allowed.');
    err.statusCode = 400;
    return cb(err, false);
  }
  return cb(null, true);
}

const uploadPropertyImages = multer({
  storage,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB per file
    files: 8 // Up to 8 images per upload
  }
});

/**
 * Safely delete a local uploaded property image inside uploads/properties.
 */
function safeDeleteUploadedFile(imageUrl) {
  if (typeof imageUrl !== 'string' || !imageUrl.startsWith('/uploads/properties/')) {
    return;
  }
  const filename = path.basename(imageUrl);
  const fullPath = path.resolve(UPLOAD_ROOT, filename);
  if (fullPath.startsWith(UPLOAD_ROOT) && fs.existsSync(fullPath)) {
    fs.unlink(fullPath, () => {});
  }
}

module.exports = {
  uploadPropertyImages,
  safeDeleteUploadedFile,
  UPLOAD_ROOT
};
