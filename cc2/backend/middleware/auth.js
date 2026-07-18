const jwt = require('jsonwebtoken');
const db  = require('../config/db');

const authenticate = async (req, res, next) => {
  const auth  = req.headers['authorization'] || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ ok:false, message:'Token required' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const [[user]] = await db.query('SELECT id,name,email,role,is_active FROM users WHERE id=?',[decoded.id]);
    if (!user||!user.is_active) return res.status(401).json({ ok:false, message:'User not found' });
    req.user = user; next();
  } catch { return res.status(401).json({ ok:false, message:'Invalid or expired token' }); }
};

const authorize = (...roles) => (req,res,next) => {
  if (!roles.includes(req.user?.role)) return res.status(403).json({ ok:false, message:'Access denied' });
  next();
};

const optionalAuth = async (req, res, next) => {
  const auth  = req.headers['authorization'] || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
      const [[user]] = await db.query('SELECT id,name,email,role FROM users WHERE id=?',[decoded.id]);
      if (user) req.user = user;
    } catch {}
  }
  next();
};

module.exports = { authenticate, authorize, optionalAuth };
