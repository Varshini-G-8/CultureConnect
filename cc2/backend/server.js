require('dotenv').config();
const path = require('path');

const { createApp } = require('./lib/app');
const { staticServe } = require('./lib/staticServe');
const { rateLimit } = require('./lib/rateLimit');
const { securityHeaders, cors, logger } = require('./lib/middleware');
const bodyParser = require('./lib/bodyParser');

const app = createApp();

// -- Global middleware (pure Node.js — no Express, no Connect) -----------------
app.use(securityHeaders);
app.use(cors({ origin: '*', credentials: true }));
app.use(logger);
app.use(bodyParser);

// -- Auth rate limiting ---------------------------------------------------------
app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { ok: false, message: 'Too many requests' },
}));

// -- Static assets ----------------------------------------------------------------
app.use('/uploads', staticServe(path.join(__dirname, 'uploads')));
app.use(staticServe(path.join(__dirname, '../frontend')));

// -- API routes -------------------------------------------------------------------
app.use('/api', require('./routes/api'));
app.get('/api/health', (req, res) => res.json({ ok: true, message: 'Culture Connect API running' }));

// -- SPA fallback for any remaining GET request ------------------------------------
app.get('*', (req, res) => {
  if (req.path.startsWith('/api')) return res.status(404).json({ ok: false, message: 'Not found' });
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// -- Centralized error handler ------------------------------------------------------
app.use((err, req, res, next) => {
  if (err.message && err.message.includes('Images only')) {
    return res.status(400).json({ ok: false, message: err.message });
  }
  console.error(err);
  res.status(500).json({ ok: false, message: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\nCulture Connect running at http://localhost:${PORT}`);
  console.log(`API health: http://localhost:${PORT}/api/health\n`);
});
