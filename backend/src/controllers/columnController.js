// columnsController.js
const { v4: uuid } = require('uuid');
const { run, get, all } = require('../models/db');

exports.list = async (req, res) => {
  try {
    const cols = await all('SELECT * FROM columns WHERE project_id=? ORDER BY position', [req.params.projectId]);
    res.json({ columns: cols });
  } catch { res.status(500).json({ error: 'Failed' }); }
};

exports.create = async (req, res) => {
  try {
    const { name, color } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Name required' });
    const maxPos = await get('SELECT MAX(position) as mp FROM columns WHERE project_id=?', [req.params.projectId]);
    const id = uuid();
    await run('INSERT INTO columns (id,name,color,position,project_id) VALUES (?,?,?,?,?)',
      [id, name.trim(), color||'#888888', (maxPos?.mp??-1)+1, req.params.projectId]);
    const col = await get('SELECT * FROM columns WHERE id=?', [id]);
    res.status(201).json({ column: col });
  } catch { res.status(500).json({ error: 'Failed to create column' }); }
};

exports.update = async (req, res) => {
  try {
    const { name, color } = req.body;
    await run('UPDATE columns SET name=COALESCE(?,name),color=COALESCE(?,color) WHERE id=?',
      [name||null, color||null, req.params.columnId]);
    const col = await get('SELECT * FROM columns WHERE id=?', [req.params.columnId]);
    res.json({ column: col });
  } catch { res.status(500).json({ error: 'Failed to update column' }); }
};

exports.delete = async (req, res) => {
  try {
    const cnt = await get('SELECT COUNT(*) as c FROM tasks WHERE column_id=?', [req.params.columnId]);
    if (cnt?.c > 0) return res.status(400).json({ error: 'Move tasks out before deleting column' });
    await run('DELETE FROM columns WHERE id=?', [req.params.columnId]);
    res.json({ message: 'Deleted' });
  } catch { res.status(500).json({ error: 'Failed to delete column' }); }
};
