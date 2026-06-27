const { v4: uuid } = require('uuid');
const { run, get, all } = require('../models/db');

async function taskWithComments(tid) {
  const t = await get(
    `SELECT t.*,u.name as assignee_name,u.avatar_color as assignee_color
     FROM tasks t LEFT JOIN users u ON u.id=t.assignee_id WHERE t.id=?`, [tid]);
  if (!t) return null;
  const comments = await all(
    `SELECT c.*,u.name as user_name,u.avatar_color FROM comments c
     JOIN users u ON u.id=c.user_id WHERE c.task_id=? ORDER BY c.created_at`, [tid]);
  return { ...t, tags: JSON.parse(t.tags||'[]'), comments };
}

async function notify(projectId, actorId, type, message, taskId=null) {
  const members = await all(
    'SELECT user_id FROM project_members WHERE project_id=? AND user_id!=?', [projectId, actorId]);
  for (const m of members) {
    await run('INSERT INTO notifications (id,type,message,user_id,actor_id,task_id,project_id) VALUES (?,?,?,?,?,?,?)',
      [uuid(), type, message, m.user_id, actorId, taskId, projectId]);
  }
}

exports.list = async (req, res) => {
  try {
    const raw = await all(
      `SELECT t.*,u.name as assignee_name,u.avatar_color as assignee_color
       FROM tasks t LEFT JOIN users u ON u.id=t.assignee_id
       WHERE t.project_id=? ORDER BY t.position`, [req.params.projectId]);
    const tasks = await Promise.all(raw.map(async t => {
      const comments = await all(
        `SELECT c.*,u.name as user_name,u.avatar_color FROM comments c
         JOIN users u ON u.id=c.user_id WHERE c.task_id=? ORDER BY c.created_at`, [t.id]);
      return { ...t, tags: JSON.parse(t.tags||'[]'), comments };
    }));
    res.json({ tasks });
  } catch { res.status(500).json({ error: 'Failed to fetch tasks' }); }
};

exports.create = async (req, res) => {
  try {
    const { title, description, priority, tags, due_date, column_id, assignee_id } = req.body;
    if (!title?.trim()) return res.status(400).json({ error: 'Title required' });
    if (!column_id) return res.status(400).json({ error: 'Column ID required' });
    const col = await get('SELECT id FROM columns WHERE id=? AND project_id=?', [column_id, req.params.projectId]);
    if (!col) return res.status(400).json({ error: 'Invalid column' });
    const maxPos = await get('SELECT MAX(position) as mp FROM tasks WHERE column_id=?', [column_id]);
    const tid = uuid();
    await run(
      `INSERT INTO tasks (id,title,description,priority,tags,due_date,position,column_id,project_id,assignee_id,creator_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [tid, title.trim(), description||'', priority||'medium', JSON.stringify(tags||[]),
       due_date||null, (maxPos?.mp??-1)+1, column_id, req.params.projectId, assignee_id||null, req.user.id]);
    const task = await taskWithComments(tid);
    const p = await get('SELECT name FROM projects WHERE id=?', [req.params.projectId]);
    await notify(req.params.projectId, req.user.id, 'created',
      `${req.user.name} created "${title}" in ${p?.name}`, tid);
    if (assignee_id && assignee_id !== req.user.id) {
      await run('INSERT INTO notifications (id,type,message,user_id,actor_id,task_id,project_id) VALUES (?,?,?,?,?,?,?)',
        [uuid(),'assign',`${req.user.name} assigned you to "${title}"`,assignee_id,req.user.id,tid,req.params.projectId]);
    }
    res.status(201).json({ task });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Failed to create task' }); }
};

exports.update = async (req, res) => {
  try {
    const { title, description, priority, tags, due_date, column_id, assignee_id } = req.body;
    const existing = await get('SELECT * FROM tasks WHERE id=? AND project_id=?',
      [req.params.taskId, req.params.projectId]);
    if (!existing) return res.status(404).json({ error: 'Task not found' });
    await run(
      `UPDATE tasks SET title=COALESCE(?,title),description=COALESCE(?,description),
       priority=COALESCE(?,priority),tags=COALESCE(?,tags),due_date=?,
       column_id=COALESCE(?,column_id),assignee_id=?,
       updated_at=strftime('%s','now')*1000 WHERE id=?`,
      [title||null, description||null, priority||null,
       tags ? JSON.stringify(tags) : null, due_date !== undefined ? (due_date||null) : existing.due_date,
       column_id||null, assignee_id !== undefined ? (assignee_id||null) : existing.assignee_id,
       req.params.taskId]);
    const task = await taskWithComments(req.params.taskId);
    if (column_id && column_id !== existing.column_id) {
      const col = await get('SELECT name FROM columns WHERE id=?', [column_id]);
      await notify(req.params.projectId, req.user.id, 'moved',
        `${req.user.name} moved "${task.title}" → ${col?.name}`, req.params.taskId);
    }
    if (assignee_id && assignee_id !== existing.assignee_id && assignee_id !== req.user.id) {
      await run('INSERT INTO notifications (id,type,message,user_id,actor_id,task_id,project_id) VALUES (?,?,?,?,?,?,?)',
        [uuid(),'assign',`${req.user.name} assigned you to "${task.title}"`,assignee_id,req.user.id,req.params.taskId,req.params.projectId]);
    }
    res.json({ task });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Failed to update task' }); }
};

exports.move = async (req, res) => {
  try {
    const { column_id, position } = req.body;
    await run('UPDATE tasks SET column_id=?,position=?,updated_at=strftime(\'%s\',\'now\')*1000 WHERE id=?',
      [column_id, position, req.params.taskId]);
    res.json({ ok: true });
  } catch { res.status(500).json({ error: 'Failed to move task' }); }
};

exports.delete = async (req, res) => {
  try {
    await run('DELETE FROM tasks WHERE id=? AND project_id=?', [req.params.taskId, req.params.projectId]);
    res.json({ message: 'Deleted' });
  } catch { res.status(500).json({ error: 'Failed to delete task' }); }
};

// Comments
exports.addComment = async (req, res) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ error: 'Comment text required' });
    const task = await get('SELECT * FROM tasks WHERE id=? AND project_id=?',
      [req.params.taskId, req.params.projectId]);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    const cid = uuid();
    await run('INSERT INTO comments (id,text,task_id,user_id) VALUES (?,?,?,?)',
      [cid, text.trim(), req.params.taskId, req.user.id]);
    const comment = await get(
      `SELECT c.*,u.name as user_name,u.avatar_color FROM comments c
       JOIN users u ON u.id=c.user_id WHERE c.id=?`, [cid]);
    await notify(req.params.projectId, req.user.id, 'comment',
      `${req.user.name} commented on "${task.title}"`, req.params.taskId);
    res.status(201).json({ comment });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Failed to add comment' }); }
};

exports.deleteComment = async (req, res) => {
  try {
    const c = await get('SELECT user_id FROM comments WHERE id=?', [req.params.commentId]);
    if (!c) return res.status(404).json({ error: 'Comment not found' });
    if (c.user_id !== req.user.id) return res.status(403).json({ error: 'Not yours' });
    await run('DELETE FROM comments WHERE id=?', [req.params.commentId]);
    res.json({ message: 'Deleted' });
  } catch { res.status(500).json({ error: 'Failed to delete comment' }); }
};
