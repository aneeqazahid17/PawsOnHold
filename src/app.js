const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const path = require('path');
const config = require('./config');
const { errorHandler, notFoundApi } = require('./middleware/errors');

const app = express();
app.disable('x-powered-by');
// Behind a host's reverse proxy (Render, Railway...) this makes req.ip, rate limiting and secure cookies use the real client.
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

// Security headers. The Content-Security-Policy only allows scripts, styles and fonts from our own
// server, so injected scripts would not run even if an XSS bug existed.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        fontSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: config.env === 'production' ? [] : null,
      },
    },
  })
);

app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: false, limit: '20kb' }));
app.use(cookieParser());

// Slows down password guessing: at most 20 login/register attempts per 15 minutes per IP.
// (Only those two routes: harmless calls such as /api/auth/me must not use up the allowance.)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.env === 'test' ? 10000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

app.use(['/api/auth/login', '/api/auth/register'], authLimiter);
app.use('/api/auth', require('./routes/auth'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/matches', require('./routes/matches'));
app.use('/api/profile', require('./routes/profile'));
app.use('/api', notFoundApi);

app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads'), { maxAge: '1d' }));
app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));

app.use((req, res) => res.status(404).sendFile(path.join(__dirname, '..', 'public', '404.html')));
app.use(errorHandler);

module.exports = app;
