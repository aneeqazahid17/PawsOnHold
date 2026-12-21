const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const config = require('../config');

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const storage = multer.diskStorage({
  destination: path.join(__dirname, '..', '..', 'uploads'),
  // Random file name + extension chosen by us (never the user's file name) so nothing can be overwritten or executed.
  filename: (req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + EXT[file.mimetype]),
});

const upload = multer({
  storage,
  limits: { fileSize: config.maxUploadBytes, files: 2 },
  fileFilter: (req, file, cb) => {
    if (EXT[file.mimetype]) return cb(null, true);
    const err = new Error('Photos must be JPG, PNG or WebP images.');
    err.status = 400;
    cb(err);
  },
});

module.exports = upload;
