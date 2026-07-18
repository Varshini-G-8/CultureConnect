const db = require('../config/db');
const slugify = require('slugify');

async function makeSlug(title) {
  let s = slugify(title, { lower: true, strict: true });
  const [[r]] = await db.query('SELECT COUNT(*) c FROM destinations WHERE slug LIKE ?', [`${s}%`]);
  return r.c > 0 ? `${s}-${Date.now()}` : s;
}

exports.categories = async (req, res) => {
  const [rows] = await db.query(
    `SELECT c.*,COUNT(d.id) dest_count FROM categories c
     LEFT JOIN destinations d ON c.id=d.category_id AND d.status='approved'
     GROUP BY c.id`
  );
  res.json({ ok: true, data: rows });
};

exports.list = async (req, res) => {
  const { cat, city, search, featured, page=1, limit=12 } = req.query;
  const offset = (parseInt(page)-1)*parseInt(limit);
  const where = ["d.status='approved'"], params = [];
  if (cat)      { where.push('c.slug=?');   params.push(cat); }
  if (city)     { where.push('d.city LIKE ?'); params.push(`%${city}%`); }
  if (featured) { where.push('d.is_featured=TRUE'); }
  if (search)   { where.push('(d.title LIKE ? OR d.city LIKE ? OR d.short_desc LIKE ?)'); params.push(`%${search}%`,`%${search}%`,`%${search}%`); }
  const w = 'WHERE '+where.join(' AND ');
  try {
    const [rows] = await db.query(
      `SELECT d.id,d.title,d.slug,d.short_desc,d.city,d.state,d.cover_image,d.entry_fee,
              d.view_count,d.is_featured,d.created_at,d.submitted_by_role,d.submitted_by,
              c.name cat_name,c.slug cat_slug,c.icon cat_icon,
              u.name submitter_name,
              ROUND(AVG(r.rating),1) avg_rating,COUNT(DISTINCT r.id) review_count
       FROM destinations d JOIN categories c ON d.category_id=c.id
       JOIN users u ON d.submitted_by=u.id
       LEFT JOIN place_reviews r ON d.id=r.destination_id
       ${w} GROUP BY d.id ORDER BY d.is_featured DESC,d.view_count DESC LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );
    const [[{total}]] = await db.query(
      `SELECT COUNT(DISTINCT d.id) total FROM destinations d JOIN categories c ON d.category_id=c.id ${w}`, params
    );
    res.json({ ok:true, data:rows, total, pages:Math.ceil(total/limit), page:parseInt(page) });
  } catch(e) { console.error(e); res.status(500).json({ ok:false, message:'Server error' }); }
};

exports.get = async (req, res) => {
  try {
    const [[d]] = await db.query(
      `SELECT d.*,c.name cat_name,c.slug cat_slug,c.icon cat_icon,
              u.name submitter_name,u.email submitter_email,
              ROUND(AVG(r.rating),1) avg_rating,COUNT(DISTINCT r.id) review_count
       FROM destinations d JOIN categories c ON d.category_id=c.id
       JOIN users u ON d.submitted_by=u.id
       LEFT JOIN place_reviews r ON d.id=r.destination_id
       WHERE d.slug=? AND d.status='approved' GROUP BY d.id`, [req.params.slug]
    );
    if (!d) return res.status(404).json({ ok:false, message:'Not found' });
    await db.query('UPDATE destinations SET view_count=view_count+1 WHERE id=?',[d.id]);
    const [images]  = await db.query('SELECT * FROM destination_images WHERE destination_id=? ORDER BY id',[d.id]);
    const [reviews] = await db.query(
      `SELECT r.*,u.name user_name FROM place_reviews r JOIN users u ON r.user_id=u.id
       WHERE r.destination_id=? ORDER BY r.created_at DESC LIMIT 20`,[d.id]
    );
    const [shops] = await db.query(
      `SELECT s.*,u.name vendor_name,
              ROUND(AVG(sr.rating),1) avg_rating,COUNT(DISTINCT sr.id) review_count
       FROM vendor_shops s JOIN users u ON s.vendor_id=u.id
       LEFT JOIN shop_reviews sr ON s.id=sr.shop_id
       WHERE s.destination_id=? AND s.status='approved'
       GROUP BY s.id ORDER BY s.created_at DESC`,[d.id]
    );
    // items per shop
    for (const shop of shops) {
      const [items] = await db.query(
        `SELECT i.*,ROUND(AVG(ir.rating),1) avg_rating,COUNT(ir.id) review_count
         FROM shop_items i LEFT JOIN item_reviews ir ON i.id=ir.item_id
         WHERE i.shop_id=? GROUP BY i.id ORDER BY i.name`,[shop.id]
      );
      for (const item of items) {
        const [reviews] = await db.query(
          `SELECT ir.*,u.name user_name FROM item_reviews ir JOIN users u ON ir.user_id=u.id
           WHERE ir.item_id=? ORDER BY ir.created_at DESC LIMIT 10`, [item.id]
        );
        item.reviews = reviews;
      }
      shop.items = items;
    }
    let bookmarked = false;
    if (req.user) {
      const [[bm]] = await db.query('SELECT id FROM bookmarks WHERE user_id=? AND destination_id=?',[req.user.id,d.id]);
      bookmarked = !!bm;
    }
    res.json({ ok:true, data:{ ...d, images, reviews, shops, bookmarked } });
  } catch(e) { console.error(e); res.status(500).json({ ok:false, message:'Server error' }); }
};

exports.create = async (req, res) => {
  const { title,category_id,description,short_desc,address,city,state,
          entry_fee,opening_hours,contact_phone,contact_email,website,latitude,longitude } = req.body;
  if (!title||!category_id||!description||!address||!city)
    return res.status(400).json({ ok:false, message:'Title, category, description, address and city are required' });
  try {
    const slug  = await makeSlug(title);
    const cover = req.file ? `/uploads/${req.file.filename}` : null;
    const [r]   = await db.query(
      `INSERT INTO destinations (submitted_by,category_id,title,slug,description,short_desc,
        address,city,state,entry_fee,opening_hours,contact_phone,contact_email,website,
        cover_image,latitude,longitude,submitted_by_role)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [req.user.id,category_id,title,slug,description,short_desc||'',
       address,city,state||'Karnataka',entry_fee||'0',opening_hours||'',
       contact_phone||'',contact_email||'',website||'',cover,
       latitude||null,longitude||null,req.user.role]
    );
    res.status(201).json({ ok:true, id:r.insertId, slug });
  } catch(e) { console.error(e); res.status(500).json({ ok:false, message:'Server error' }); }
};

// PUT /api/destinations/:id
// - Admin: applies changes immediately
// - Owner (user/vendor): creates a pending_edit for admin review, does NOT change live data
exports.update = async (req, res) => {
  const { id } = req.params;
  try {
    const [[d]] = await db.query('SELECT submitted_by FROM destinations WHERE id=?',[id]);
    if (!d) return res.status(404).json({ ok:false, message:'Not found' });
    if (req.user.role!=='admin' && d.submitted_by!==req.user.id)
      return res.status(403).json({ ok:false, message:'Not your listing' });

    const { title,category_id,description,short_desc,address,city,state,
            entry_fee,opening_hours,contact_phone,contact_email,website } = req.body;
    const cover = req.file ? `/uploads/${req.file.filename}` : undefined;

    const changes = { title,category_id,description,short_desc,address,city,state,
                       entry_fee,opening_hours,contact_phone,contact_email,website };

    if (req.user.role==='admin') {
      // Admin edits apply immediately
      let sql = `UPDATE destinations SET title=?,category_id=?,description=?,short_desc=?,
                 address=?,city=?,state=?,entry_fee=?,opening_hours=?,contact_phone=?,contact_email=?,website=?`;
      const vals = [title,category_id,description,short_desc,address,city,state,
                    entry_fee,opening_hours,contact_phone,contact_email,website];
      if (cover) { sql+=',cover_image=?'; vals.push(cover); }
      sql+=' WHERE id=?'; vals.push(id);
      await db.query(sql,vals);
      return res.json({ ok:true, applied:true });
    }

    // Non-admin: queue as pending edit
    const [r] = await db.query(
      'INSERT INTO pending_edits (destination_id,edited_by,changes,new_cover_image) VALUES (?,?,?,?)',
      [id, req.user.id, JSON.stringify(changes), cover||null]
    );
    res.status(201).json({ ok:true, applied:false, pendingEditId:r.insertId, message:'Edit submitted for admin approval' });
  } catch(e) { console.error(e); res.status(500).json({ ok:false, message:'Server error' }); }
};

// GET /api/user/pending-edits — see my own pending edits
exports.myPendingEdits = async (req, res) => {
  const [rows] = await db.query(
    `SELECT pe.*,d.title dest_title,d.slug dest_slug FROM pending_edits pe
     JOIN destinations d ON pe.destination_id=d.id
     WHERE pe.edited_by=? ORDER BY pe.created_at DESC`, [req.user.id]
  );
  res.json({ ok:true, data: rows.map(r=>({ ...r, changes: typeof r.changes==='string'?JSON.parse(r.changes):r.changes })) });
};

exports.remove = async (req, res) => {
  const [[d]] = await db.query('SELECT submitted_by FROM destinations WHERE id=?',[req.params.id]);
  if (!d) return res.status(404).json({ ok:false, message:'Not found' });
  if (req.user.role!=='admin' && d.submitted_by!==req.user.id)
    return res.status(403).json({ ok:false, message:'Not your listing' });
  await db.query('DELETE FROM destinations WHERE id=?',[req.params.id]);
  res.json({ ok:true });
};

exports.addImages = async (req, res) => {
  const { id } = req.params;
  try {
    const [[d]] = await db.query('SELECT submitted_by FROM destinations WHERE id=?',[id]);
    if (!d) return res.status(404).json({ ok:false, message:'Not found' });
    if (req.user.role!=='admin' && d.submitted_by!==req.user.id)
      return res.status(403).json({ ok:false, message:'Not authorized' });
    const files    = req.files||[];
    const captions = Array.isArray(req.body.captions)?req.body.captions:[req.body.captions||''];
    for (let i=0;i<files.length;i++) {
      await db.query('INSERT INTO destination_images (destination_id,image_path,caption,uploaded_by) VALUES (?,?,?,?)',
        [id,`/uploads/${files[i].filename}`,captions[i]||'',req.user.id]);
    }
    res.json({ ok:true, count:files.length });
  } catch(e) { res.status(500).json({ ok:false, message:'Server error' }); }
};

exports.deleteImage = async (req, res) => {
  const [[img]] = await db.query('SELECT di.*,d.submitted_by FROM destination_images di JOIN destinations d ON di.destination_id=d.id WHERE di.id=?',[req.params.imgId]);
  if (!img) return res.status(404).json({ ok:false, message:'Not found' });
  if (req.user.role!=='admin' && img.submitted_by!==req.user.id)
    return res.status(403).json({ ok:false, message:'Not authorized' });
  await db.query('DELETE FROM destination_images WHERE id=?',[req.params.imgId]);
  res.json({ ok:true });
};

exports.myContributions = async (req, res) => {
  const [rows] = await db.query(
    `SELECT d.*,c.name cat_name,c.icon cat_icon FROM destinations d
     JOIN categories c ON d.category_id=c.id WHERE d.submitted_by=? ORDER BY d.created_at DESC`,
    [req.user.id]
  );
  res.json({ ok:true, data:rows });
};

// ── SHOPS ─────────────────────────────────────────────────────────────────────
exports.createShop = async (req, res) => {
  const { destination_id,shop_name,shop_type,description,contact_phone,contact_email,opening_hours } = req.body;
  if (!destination_id||!shop_name||!shop_type)
    return res.status(400).json({ ok:false, message:'Destination, shop name and type required' });
  try {
    const cover = req.file?`/uploads/${req.file.filename}`:null;
    const [r] = await db.query(
      `INSERT INTO vendor_shops (vendor_id,destination_id,shop_name,shop_type,description,
        cover_image,contact_phone,contact_email,opening_hours)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [req.user.id,destination_id,shop_name,shop_type,description||'',
       cover,contact_phone||'',contact_email||'',opening_hours||'']
    );
    res.status(201).json({ ok:true, id:r.insertId });
  } catch(e) { console.error(e); res.status(500).json({ ok:false, message:'Server error' }); }
};

exports.updateShop = async (req, res) => {
  const [[s]] = await db.query('SELECT vendor_id FROM vendor_shops WHERE id=?',[req.params.id]);
  if (!s) return res.status(404).json({ ok:false, message:'Not found' });
  if (req.user.role!=='admin' && s.vendor_id!==req.user.id)
    return res.status(403).json({ ok:false, message:'Not your shop' });
  const { shop_name,shop_type,description,contact_phone,contact_email,opening_hours } = req.body;
  const cover = req.file?`/uploads/${req.file.filename}`:undefined;
  let sql = 'UPDATE vendor_shops SET shop_name=?,shop_type=?,description=?,contact_phone=?,contact_email=?,opening_hours=?';
  const vals = [shop_name,shop_type,description,contact_phone,contact_email,opening_hours];
  if (cover) { sql+=',cover_image=?'; vals.push(cover); }
  sql+=' WHERE id=?'; vals.push(req.params.id);
  await db.query(sql,vals);
  res.json({ ok:true });
};

exports.deleteShop = async (req, res) => {
  const [[s]] = await db.query('SELECT vendor_id FROM vendor_shops WHERE id=?',[req.params.id]);
  if (!s) return res.status(404).json({ ok:false, message:'Not found' });
  if (req.user.role!=='admin' && s.vendor_id!==req.user.id)
    return res.status(403).json({ ok:false, message:'Not your shop' });
  await db.query('DELETE FROM vendor_shops WHERE id=?',[req.params.id]);
  res.json({ ok:true });
};

// ── ITEMS ─────────────────────────────────────────────────────────────────────
exports.createItem = async (req, res) => {
  const { shop_id,name,description,price,in_stock } = req.body;
  if (!shop_id||!name||price===undefined)
    return res.status(400).json({ ok:false, message:'Shop, name and price required' });
  const [[s]] = await db.query('SELECT vendor_id FROM vendor_shops WHERE id=?',[shop_id]);
  if (!s) return res.status(404).json({ ok:false, message:'Shop not found' });
  if (req.user.role!=='admin' && s.vendor_id!==req.user.id)
    return res.status(403).json({ ok:false, message:'Not your shop' });
  try {
    const image = req.file?`/uploads/${req.file.filename}`:null;
    const [r] = await db.query(
      'INSERT INTO shop_items (shop_id,name,description,price,image_path,in_stock) VALUES (?,?,?,?,?,?)',
      [shop_id,name,description||'',parseFloat(price),image,in_stock!==undefined?in_stock:true]
    );
    res.status(201).json({ ok:true, id:r.insertId });
  } catch(e) { res.status(500).json({ ok:false, message:'Server error' }); }
};

exports.updateItem = async (req, res) => {
  const [[item]] = await db.query('SELECT i.*,s.vendor_id FROM shop_items i JOIN vendor_shops s ON i.shop_id=s.id WHERE i.id=?',[req.params.id]);
  if (!item) return res.status(404).json({ ok:false, message:'Not found' });
  if (req.user.role!=='admin' && item.vendor_id!==req.user.id)
    return res.status(403).json({ ok:false, message:'Not your item' });
  const { name,description,price,in_stock } = req.body;
  const image = req.file?`/uploads/${req.file.filename}`:undefined;
  let sql = 'UPDATE shop_items SET name=?,description=?,price=?,in_stock=?';
  const vals = [name,description,parseFloat(price),in_stock];
  if (image) { sql+=',image_path=?'; vals.push(image); }
  sql+=' WHERE id=?'; vals.push(req.params.id);
  await db.query(sql,vals);
  res.json({ ok:true });
};

exports.deleteItem = async (req, res) => {
  const [[item]] = await db.query('SELECT i.*,s.vendor_id FROM shop_items i JOIN vendor_shops s ON i.shop_id=s.id WHERE i.id=?',[req.params.id]);
  if (!item) return res.status(404).json({ ok:false, message:'Not found' });
  if (req.user.role!=='admin' && item.vendor_id!==req.user.id)
    return res.status(403).json({ ok:false, message:'Not your item' });
  await db.query('DELETE FROM shop_items WHERE id=?',[req.params.id]);
  res.json({ ok:true });
};

exports.myShops = async (req, res) => {
  const [rows] = await db.query(
    `SELECT s.*,d.title dest_title,d.city,d.slug dest_slug,
            ROUND(AVG(sr.rating),1) avg_rating,COUNT(DISTINCT sr.id) review_count
     FROM vendor_shops s JOIN destinations d ON s.destination_id=d.id
     LEFT JOIN shop_reviews sr ON s.id=sr.shop_id
     WHERE s.vendor_id=? GROUP BY s.id ORDER BY s.created_at DESC`,[req.user.id]
  );
  for (const shop of rows) {
    const [items] = await db.query('SELECT * FROM shop_items WHERE shop_id=? ORDER BY name',[shop.id]);
    shop.items = items;
  }
  res.json({ ok:true, data:rows });
};

exports.myStats = async (req, res) => {
  const [[d]]  = await db.query(`SELECT COUNT(*) total,SUM(view_count) views,SUM(status='approved') approved,SUM(status='pending') pending FROM destinations WHERE submitted_by=?`,[req.user.id]);
  const [[rv]] = await db.query(`SELECT COUNT(*) total_reviews,ROUND(AVG(r.rating),1) avg_rating FROM place_reviews r JOIN destinations d ON r.destination_id=d.id WHERE d.submitted_by=?`,[req.user.id]);
  const [[sh]] = await db.query('SELECT COUNT(*) total_shops FROM vendor_shops WHERE vendor_id=?',[req.user.id]);
  const [[it]] = await db.query('SELECT COUNT(*) total_items FROM shop_items i JOIN vendor_shops s ON i.shop_id=s.id WHERE s.vendor_id=?',[req.user.id]);
  res.json({ ok:true, data:{ ...d,...rv,...sh,...it } });
};
