const db = require('../config/db');

exports.stats = async (req, res) => {
  const [[u]]  = await db.query(`SELECT COUNT(*) total,SUM(role='vendor') vendors,SUM(role='user') users,SUM(NOT is_active) banned FROM users`);
  const [[d]]  = await db.query(`SELECT COUNT(*) total,SUM(status='approved') approved,SUM(status='pending') pending,SUM(status='rejected') rejected FROM destinations`);
  const [[rv]] = await db.query('SELECT COUNT(*) total FROM place_reviews');
  const [[sh]] = await db.query(`SELECT COUNT(*) total,SUM(status='pending') pending FROM vendor_shops`);
  res.json({ ok: true, data: { users: u, destinations: d, reviews: rv, shops: sh } });
};

exports.listUsers = async (req, res) => {
  const { search, role, page=1, limit=20 } = req.query;
  const w=[]; const p=[];
  if (search){ w.push('(name LIKE ? OR email LIKE ?)'); p.push(`%${search}%`,`%${search}%`); }
  if (role)  { w.push('role=?'); p.push(role); }
  const where  = w.length?'WHERE '+w.join(' AND '):'';
  const offset = (parseInt(page)-1)*parseInt(limit);
  const [rows] = await db.query(`SELECT id,name,email,role,is_active,created_at FROM users ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,[...p,parseInt(limit),offset]);
  const [[{total}]] = await db.query(`SELECT COUNT(*) total FROM users ${where}`,p);
  res.json({ ok:true, data:rows, total });
};

exports.updateUser = async (req, res) => {
  if (parseInt(req.params.id)===req.user.id) return res.status(400).json({ ok:false, message:'Cannot modify yourself' });
  const {role,is_active}=req.body;
  const sets=[]; const vals=[];
  if (role!==undefined)     { sets.push('role=?');      vals.push(role); }
  if (is_active!==undefined){ sets.push('is_active=?'); vals.push(is_active); }
  if (!sets.length) return res.status(400).json({ ok:false, message:'Nothing to update' });
  vals.push(req.params.id);
  await db.query(`UPDATE users SET ${sets.join(',')} WHERE id=?`,vals);
  res.json({ ok:true });
};

exports.listDestinations = async (req, res) => {
  const {search,status,page=1,limit=20}=req.query;
  const w=[]; const p=[];
  if (search){ w.push('(d.title LIKE ? OR d.city LIKE ?)'); p.push(`%${search}%`,`%${search}%`); }
  if (status){ w.push('d.status=?'); p.push(status); }
  const where  = w.length?'WHERE '+w.join(' AND '):'';
  const offset = (parseInt(page)-1)*parseInt(limit);
  const [rows] = await db.query(
    `SELECT d.id,d.title,d.city,d.status,d.is_featured,d.view_count,d.created_at,d.submitted_by_role,
            c.name cat_name,u.name submitter_name,u.email submitter_email
     FROM destinations d JOIN categories c ON d.category_id=c.id JOIN users u ON d.submitted_by=u.id
     ${where} ORDER BY d.created_at DESC LIMIT ? OFFSET ?`,[...p,parseInt(limit),offset]
  );
  const [[{total}]] = await db.query(`SELECT COUNT(*) total FROM destinations d ${where}`,p);
  res.json({ ok:true, data:rows, total });
};

exports.updateDestStatus = async (req,res) => {
  const {status}=req.body;
  if (!['approved','rejected','pending'].includes(status)) return res.status(400).json({ ok:false, message:'Invalid status' });
  await db.query('UPDATE destinations SET status=? WHERE id=?',[status,req.params.id]);
  res.json({ ok:true });
};

exports.toggleFeatured = async (req,res) => {
  await db.query('UPDATE destinations SET is_featured=NOT is_featured WHERE id=?',[req.params.id]);
  res.json({ ok:true });
};

exports.listShops = async (req,res) => {
  const {status}=req.query;
  const w=status?'WHERE s.status=?':'';
  const p=status?[status]:[];
  const [rows] = await db.query(
    `SELECT s.*,d.title dest_title,d.city,u.name vendor_name,u.email vendor_email
     FROM vendor_shops s JOIN destinations d ON s.destination_id=d.id JOIN users u ON s.vendor_id=u.id
     ${w} ORDER BY s.created_at DESC`,p
  );
  res.json({ ok:true, data:rows });
};

exports.updateShopStatus = async (req,res) => {
  const {status}=req.body;
  if (!['approved','rejected','pending'].includes(status)) return res.status(400).json({ ok:false, message:'Invalid status' });
  await db.query('UPDATE vendor_shops SET status=? WHERE id=?',[status,req.params.id]);
  res.json({ ok:true });
};

// ── PENDING EDITS (place edit approval workflow) ──────────────────────────────
exports.listPendingEdits = async (req,res) => {
  const [rows] = await db.query(
    `SELECT pe.*,d.title dest_title,d.slug dest_slug,d.cover_image current_cover_image,
            d.description current_description, d.short_desc current_short_desc,
            d.address current_address, d.city current_city, d.state current_state,
            d.entry_fee current_entry_fee, d.opening_hours current_opening_hours,
            d.contact_phone current_contact_phone, d.contact_email current_contact_email,
            d.website current_website, d.category_id current_category_id,
            u.name editor_name, u.email editor_email, u.role editor_role
     FROM pending_edits pe
     JOIN destinations d ON pe.destination_id=d.id
     JOIN users u ON pe.edited_by=u.id
     WHERE pe.status='pending'
     ORDER BY pe.created_at DESC`
  );
  const data = rows.map(r => ({ ...r, changes: typeof r.changes==='string'?JSON.parse(r.changes):r.changes }));
  res.json({ ok:true, data });
};

exports.approvePendingEdit = async (req,res) => {
  const { id } = req.params;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [[pe]] = await conn.query('SELECT * FROM pending_edits WHERE id=? AND status="pending"',[id]);
    if (!pe) { await conn.rollback(); conn.release(); return res.status(404).json({ ok:false, message:'Pending edit not found' }); }

    const changes = typeof pe.changes==='string' ? JSON.parse(pe.changes) : pe.changes;
    let sql = `UPDATE destinations SET title=?,category_id=?,description=?,short_desc=?,
               address=?,city=?,state=?,entry_fee=?,opening_hours=?,contact_phone=?,contact_email=?,website=?`;
    const vals = [changes.title,changes.category_id,changes.description,changes.short_desc,
                  changes.address,changes.city,changes.state,changes.entry_fee,changes.opening_hours,
                  changes.contact_phone,changes.contact_email,changes.website];
    if (pe.new_cover_image) { sql += ',cover_image=?'; vals.push(pe.new_cover_image); }
    sql += ' WHERE id=?'; vals.push(pe.destination_id);
    await conn.query(sql, vals);

    await conn.query('UPDATE pending_edits SET status="approved",reviewed_by=?,reviewed_at=NOW() WHERE id=?',[req.user.id,id]);
    await conn.commit(); conn.release();
    res.json({ ok:true });
  } catch(e) {
    await conn.rollback(); conn.release();
    console.error(e); res.status(500).json({ ok:false, message:'Server error' });
  }
};

exports.rejectPendingEdit = async (req,res) => {
  const { reason } = req.body;
  await db.query('UPDATE pending_edits SET status="rejected",reviewed_by=?,reviewed_at=NOW(),rejection_reason=? WHERE id=? AND status="pending"',
    [req.user.id, reason||'', req.params.id]);
  res.json({ ok:true });
};
