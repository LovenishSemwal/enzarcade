// Multer config for file uploads — cover, screenshots, build files
// Files saved to backend/uploads/<gameId>/<type>-<timestamp>.<ext>

const multer = require('multer');
const path = require('path');
const fs = require('fs');

const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const gameId = req.gameId || String(Date.now());
    req.gameId = gameId;
    const dir = path.join(UPLOADS_DIR, gameId);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${file.fieldname}-${Date.now()}-${safe}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowed = {
    cover: /^image\/(png|jpe?g|webp|gif)$/,
    screenshots: /^image\/(png|jpe?g|webp|gif)$/,
    build: /./, // any
  };
  const pat = allowed[file.fieldname];
  if (!pat) return cb(new Error('Invalid field: ' + file.fieldname));
  if (!pat.test(file.mimetype)) return cb(new Error(`${file.fieldname}: invalid mime ${file.mimetype}`));
  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500 MB per file
});

// Accept multiple fields: 1 cover, up to 8 screenshots, 1 build
const uploadFields = upload.fields([
  { name: 'cover', maxCount: 1 },
  { name: 'screenshots', maxCount: 8 },
  { name: 'build', maxCount: 1 },
]);

module.exports = { uploadFields, UPLOADS_DIR };
