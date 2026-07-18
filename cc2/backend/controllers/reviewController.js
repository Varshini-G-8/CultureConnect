const db = require('../config/db');

// Place reviews
exports.addPlaceReview = async (req, res) => {
  const { destination_id, rating, comment } = req.body;
  if (!destination_id||!rating) return res.status(400).json({ ok:false, message:'destination_id and rating required' });
  try {
    await db.query('INSERT INTO place_reviews (destination_id,user_id,rating,comment) VALUES (?,?,?,?)',[destination_id,req.user.id,rating,comment||'']);
    res.status(201).json({ ok:true });
  } catch(e) {
    if (e.code==='ER_DUP_ENTRY') return res.status(409).json({ ok:false, message:'You already reviewed this place' });
    res.status(500).json({ ok:false, message:'Server error' });
  }
};

exports.deletePlaceReview = async (req, res) => {
  const [[r]] = await db.query('SELECT user_id FROM place_reviews WHERE id=?',[req.params.id]);
  if (!r) return res.status(404).json({ ok:false, message:'Not found' });
  if (req.user.role!=='admin'&&r.user_id!==req.user.id) return res.status(403).json({ ok:false, message:'Not your review' });
  await db.query('DELETE FROM place_reviews WHERE id=?',[req.params.id]);
  res.json({ ok:true });
};

// Shop reviews
exports.addShopReview = async (req, res) => {
  const { shop_id, rating, comment } = req.body;
  if (!shop_id||!rating) return res.status(400).json({ ok:false, message:'shop_id and rating required' });
  try {
    await db.query('INSERT INTO shop_reviews (shop_id,user_id,rating,comment) VALUES (?,?,?,?)',[shop_id,req.user.id,rating,comment||'']);
    res.status(201).json({ ok:true });
  } catch(e) {
    if (e.code==='ER_DUP_ENTRY') return res.status(409).json({ ok:false, message:'You already reviewed this shop' });
    res.status(500).json({ ok:false, message:'Server error' });
  }
};

// Item reviews (with optional photo)
exports.addItemReview = async (req, res) => {
  const { item_id, rating, comment } = req.body;
  if (!item_id||!rating) return res.status(400).json({ ok:false, message:'item_id and rating required' });
  try {
    const photo = req.file ? `/uploads/${req.file.filename}` : null;
    await db.query('INSERT INTO item_reviews (item_id,user_id,rating,comment,photo_path) VALUES (?,?,?,?,?)',[item_id,req.user.id,rating,comment||'',photo]);
    res.status(201).json({ ok:true });
  } catch(e) {
    if (e.code==='ER_DUP_ENTRY') return res.status(409).json({ ok:false, message:'You already reviewed this item' });
    res.status(500).json({ ok:false, message:'Server error' });
  }
};

exports.toggleBookmark = async (req, res) => {
  const { destination_id } = req.body;
  const [[bm]] = await db.query('SELECT id FROM bookmarks WHERE user_id=? AND destination_id=?',[req.user.id,destination_id]);
  if (bm) { await db.query('DELETE FROM bookmarks WHERE id=?',[bm.id]); return res.json({ ok:true, bookmarked:false }); }
  await db.query('INSERT INTO bookmarks (user_id,destination_id) VALUES (?,?)',[req.user.id,destination_id]);
  res.json({ ok:true, bookmarked:true });
};

exports.myBookmarks = async (req, res) => {
  const [rows] = await db.query(
    `SELECT d.id,d.title,d.slug,d.city,d.cover_image,c.name cat_name,c.icon cat_icon
     FROM bookmarks b JOIN destinations d ON b.destination_id=d.id JOIN categories c ON d.category_id=c.id
     WHERE b.user_id=? AND d.status='approved' ORDER BY b.created_at DESC`,[req.user.id]
  );
  res.json({ ok:true, data:rows });
};
