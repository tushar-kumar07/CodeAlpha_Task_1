const { v4: uuid } = require('uuid');
const { run, get, all } = require('../models/db');

const DEFAULT_COLS = [
  { name:'Backlog',     color:'#888888' },
  { name:'In Progress', color:'#4f46e5' },
  { name:'Review',      color:'#d97706' },
  { name:'Done',        color:'#059669' },
];

async function fullProject(pid) {
  const project = await get('SELECT * FROM projects WHERE id=?', [pid]);
  if (!project) return null;
  const members = await all(
    `SELECT u.id,u.name,u.email,u.avatar_color,pm.role,pm.joined_at
     FROM users u JOIN project_members pm ON pm.user_id=u.id WHERE pm.project_id=?`, [pid]);
  const columns = await all('SELECT * FROM columns WHERE project_id=? ORDER BY position', [pid]);
  const rawTasks = await all(
    `SELECT t.*,u.name as assignee_name,u.avatar_color as assignee_color
     FROM tasks t LEFT JOIN users u ON u.id=t.assignee_id WHERE t.project_id=? ORDER BY t.position`, [pid]);
  const tasks = await Promise.all(rawTasks.map(async t => {
    const comments = await all(
      `SELECT c.*,u.name as user_name,u.avatar_color FROM comments c
       JOIN users u ON u.id=c.user_id WHERE c.task_id=? ORDER BY c.created_at`, [t.id]);
    return { ...t, tags: JSON.parse(t.tags||'[]'), comments };
  }));
  return { project, members, columns, tasks };
}

exports.list = async (req, res) => {
  try {
    const rows = await all(
      `SELECT p.*,pm.role,
         (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id) as task_count,
         (SELECT COUNT(*) FROM project_members m WHERE m.project_id=p.id) as member_count
       FROM projects p JOIN project_members pm ON pm.project_id=p.id AND pm.user_id=?
       ORDER BY p.created_at DESC`, [req.user.id]);
    res.json({ projects: rows });
  } catch (err) { res.status(500).json({ error: 'Failed to fetch projects' }); }
};

exports.create = async (req, res) => {
  try {
    const { name, description, color } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Project name required' });
    const pid = uuid();
    await run('INSERT INTO projects (id,name,description,color,owner_id) VALUES (?,?,?,?,?)',
      [pid, name.trim(), description||'', color||'#4f46e5', req.user.id]);
    await run('INSERT INTO project_members (project_id,user_id,role) VALUES (?,?,?)', [pid, req.user.id, 'owner']);
    for (let i = 0; i < DEFAULT_COLS.length; i++) {
      const c = DEFAULT_COLS[i];
      await run('INSERT INTO columns (id,name,color,position,project_id) VALUES (?,?,?,?,?)',
        [uuid(), c.name, c.color, i, pid]);
    }
    const data = await fullProject(pid);
    res.status(201).json(data);
  } catch (err) { console.error(err); res.status(500).json({ error: 'Failed to create project' }); }
};

exports.get = async (req, res) => {
  try {
    const data = await fullProject(req.params.id);
    if (!data) return res.status(404).json({ error: 'Project not found' });
    const isMember = data.members.some(m => m.id === req.user.id);
    if (!isMember) return res.status(403).json({ error: 'Not a member' });
    res.json(data);
  } catch (err) { res.status(500).json({ error: 'Failed to fetch project' }); }
};

exports.update = async (req, res) => {
  try {
    const { name, description, color } = req.body;
    await run('UPDATE projects SET name=COALESCE(?,name),description=COALESCE(?,description),color=COALESCE(?,color) WHERE id=?',
      [name||null, description||null, color||null, req.params.id]);
    const data = await fullProject(req.params.id);
    res.json(data);
  } catch { res.status(500).json({ error: 'Failed to update' }); }
};

exports.delete = async (req, res) => {
  try {
    const p = await get('SELECT owner_id FROM projects WHERE id=?', [req.params.id]);
    if (!p) return res.status(404).json({ error: 'Not found' });
    if (p.owner_id !== req.user.id) return res.status(403).json({ error: 'Only owner can delete' });
    await run('DELETE FROM projects WHERE id=?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch { res.status(500).json({ error: 'Failed to delete' }); }
};

exports.invite = async (req, res) => {
  try {
    const { email } = req.body;
    const u = await get('SELECT id,name,email,avatar_color FROM users WHERE email=?', [email?.toLowerCase()]);
    if (!u) return res.status(404).json({ error: 'No account with that email' });
    const exists = await get('SELECT 1 FROM project_members WHERE project_id=? AND user_id=?', [req.params.id, u.id]);
    if (exists) return res.status(409).json({ error: 'Already a member' });
    await run('INSERT INTO project_members (project_id,user_id,role) VALUES (?,?,?)', [req.params.id, u.id, 'member']);
    const { v4: uuidv4 } = require('uuid');
    const p = await get('SELECT name FROM projects WHERE id=?', [req.params.id]);
    await run('INSERT INTO notifications (id,type,message,user_id,actor_id,project_id) VALUES (?,?,?,?,?,?)',
      [uuidv4(), 'invite', `${req.user.name} added you to "${p.name}"`, u.id, req.user.id, req.params.id]);
    res.json({ member: { ...u, role: 'member' } });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Invite failed' }); }
};

exports.removeMember = async (req, res) => {
  try {
    const { userId } = req.params;
    const p = await get('SELECT owner_id FROM projects WHERE id=?', [req.params.id]);
    if (p?.owner_id === userId) return res.status(400).json({ error: 'Cannot remove owner' });
    await run('DELETE FROM project_members WHERE project_id=? AND user_id=?', [req.params.id, userId]);
    res.json({ message: 'Removed' });
  } catch { res.status(500).json({ error: 'Failed to remove member' }); }
};
