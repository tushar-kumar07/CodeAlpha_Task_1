const { run, all } = require('../models/db');

exports.list = async (req, res) => {
  try {
    const rows = await all(
      `SELECT n.*,u.name as actor_name,u.avatar_color as actor_color
       FROM notifications n LEFT JOIN users u ON u.id=n.actor_id
       WHERE n.user_id=? ORDER BY n.created_at DESC LIMIT 50`, [req.user.id]);
    const unread = rows.filter(r => !r.is_read).length;
    res.json({ notifications: rows, unread });
  } catch { res.status(500).json({ error: 'Failed' }); }
};

exports.markRead = async (req, res) => {
  try {
    await run('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    res.json({ ok: true });
  } catch { res.status(500).json({ error: 'Failed' }); }
};

exports.markAllRead = async (req, res) => {
  try {
    await run('UPDATE notifications SET is_read=1 WHERE user_id=?', [req.user.id]);
    res.json({ ok: true });
  } catch { res.status(500).json({ error: 'Failed' }); }
};

exports.delete = async (req, res) => {
  try {
    await run('DELETE FROM notifications WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    res.json({ ok: true });
  } catch { res.status(500).json({ error: 'Failed' }); }
};
