const jwt = require('jsonwebtoken');
const config = require('../config');
const User = require('../models/User');

const COOKIE = 'poh_token';

function setLoginCookie(res, user) {
  const token = jwt.sign({ id: user._id.toString(), role: user.role }, config.jwtSecret, { expiresIn: '7d' });
  res.cookie(COOKIE, token, {
    httpOnly: true, // JavaScript in the page cannot read it, which limits the damage of an XSS bug
    sameSite: 'lax', // not sent on cross-site POSTs, which blocks basic CSRF
    secure: config.env === 'production', // HTTPS only in production
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearLoginCookie(res) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'lax', secure: config.env === 'production' });
}

// Loads req.user from the cookie or answers 401.
async function requireAuth(req, res, next) {
  try {
    const token = req.cookies[COOKIE];
    if (!token) return res.status(401).json({ error: 'Please log in first.' });
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(payload.id).select('-passwordHash');
    if (!user) { clearLoginCookie(res); return res.status(401).json({ error: 'Please log in again.' }); }
    req.user = user;
    next();
  } catch (err) {
    clearLoginCookie(res);
    res.status(401).json({ error: 'Your session has expired. Please log in again.' });
  }
}

const requireRole = (role) => (req, res, next) =>
  req.user.role === role ? next() : res.status(403).json({ error: `This page is for ${role}s only.` });

module.exports = { requireAuth, requireRole, setLoginCookie, clearLoginCookie };
