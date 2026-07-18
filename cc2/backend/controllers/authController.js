const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const db     = require('../config/db');

const signAccess  = u => jwt.sign({ id:u.id, role:u.role }, process.env.JWT_ACCESS_SECRET,  { expiresIn:'15m' });
const signRefresh = u => jwt.sign({ id:u.id },              process.env.JWT_REFRESH_SECRET, { expiresIn:'7d'  });

exports.register = async (req, res) => {
  const { name, email, password, role='user' } = req.body;
  if (!name||!email||!password) return res.status(400).json({ ok:false, message:'All fields required' });
  if (password.length<6) return res.status(400).json({ ok:false, message:'Password must be 6+ characters' });
  if (!['user','vendor'].includes(role)) return res.status(400).json({ ok:false, message:'Invalid role' });
  try {
    const [[exist]] = await db.query('SELECT id FROM users WHERE email=?',[email]);
    if (exist) return res.status(409).json({ ok:false, message:'Email already registered' });
    const hash = await bcrypt.hash(password,12);
    const [r] = await db.query('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)',[name,email,hash,role]);
    const user = { id:r.insertId, name, email, role };
    const access=signAccess(user), refresh=signRefresh(user);
    const exp = new Date(Date.now()+7*24*60*60*1000);
    await db.query('INSERT INTO refresh_tokens (user_id,token,expires_at) VALUES (?,?,?)',[user.id,refresh,exp]);
    res.status(201).json({ ok:true, user, access, refresh });
  } catch(e) { console.error(e); res.status(500).json({ ok:false, message:'Server error' }); }
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email||!password) return res.status(400).json({ ok:false, message:'Email and password required' });
  try {
    const [[user]] = await db.query('SELECT * FROM users WHERE email=?',[email]);
    if (!user) return res.status(401).json({ ok:false, message:'Invalid credentials' });
    if (!user.is_active) return res.status(403).json({ ok:false, message:'Account deactivated' });
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ ok:false, message:'Invalid credentials' });
    const access=signAccess(user), refresh=signRefresh(user);
    const exp = new Date(Date.now()+7*24*60*60*1000);
    await db.query('INSERT INTO refresh_tokens (user_id,token,expires_at) VALUES (?,?,?)',[user.id,refresh,exp]);
    res.json({ ok:true, user:{ id:user.id, name:user.name, email:user.email, role:user.role }, access, refresh });
  } catch(e) { res.status(500).json({ ok:false, message:'Server error' }); }
};

exports.refresh = async (req, res) => {
  const { refresh } = req.body;
  if (!refresh) return res.status(401).json({ ok:false, message:'Refresh token required' });
  try {
    const decoded = jwt.verify(refresh, process.env.JWT_REFRESH_SECRET);
    const [[row]] = await db.query('SELECT * FROM refresh_tokens WHERE token=? AND expires_at > NOW()',[refresh]);
    if (!row) return res.status(403).json({ ok:false, message:'Expired session' });
    const [[user]] = await db.query('SELECT id,name,email,role FROM users WHERE id=?',[decoded.id]);
    res.json({ ok:true, access:signAccess(user) });
  } catch { res.status(403).json({ ok:false, message:'Invalid refresh token' }); }
};

exports.logout = async (req, res) => {
  const { refresh } = req.body;
  if (refresh) await db.query('DELETE FROM refresh_tokens WHERE token=?',[refresh]);
  res.json({ ok:true });
};

exports.me = async (req, res) => {
  const [[u]] = await db.query('SELECT id,name,email,role,bio,created_at FROM users WHERE id=?',[req.user.id]);
  res.json({ ok:true, user:u });
};

exports.updateProfile = async (req, res) => {
  const { name, bio } = req.body;
  await db.query('UPDATE users SET name=?,bio=? WHERE id=?',[name,bio,req.user.id]);
  res.json({ ok:true });
};
