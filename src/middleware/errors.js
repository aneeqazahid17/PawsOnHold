const fs = require('fs');
const path = require('path');

// Removes uploaded files again if a request fails validation, so the disk does not fill with orphans.
function discardUploads(req) {
  const files = req.file ? [req.file] : Object.values(req.files || {}).flat();
  files.forEach((f) => fs.unlink(f.path, () => {}));
}

function notFoundApi(req, res) {
  res.status(404).json({ error: 'Not found.' });
}

// Central error handler: one place that turns any error into a clean JSON response.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  discardUploads(req);
  if (err.errors && err.status === 400) return res.status(400).json({ error: 'Please fix the highlighted fields.', fields: err.errors });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Photo is too large (maximum 2 MB).' });
  if (err.name === 'MulterError') return res.status(400).json({ error: 'Upload failed: ' + err.message });
  if (err.code === 11000) return res.status(409).json({ error: 'An account with this email already exists.', fields: { email: 'This email is already registered.' } });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON.' });
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });
  console.error(err); // full detail only in the server log
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
}

module.exports = { errorHandler, notFoundApi, discardUploads };
