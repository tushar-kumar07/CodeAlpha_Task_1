const r = require('express').Router();
const { auth } = require('../middleware/auth');
const a  = require('../controllers/authController');
const p  = require('../controllers/projectController');
const t  = require('../controllers/taskController');
const c  = require('../controllers/columnController');
const n  = require('../controllers/notifController');

// Auth
r.post('/auth/register',    a.register);
r.post('/auth/verify-otp',  a.verifyOTP);
r.post('/auth/resend-otp',  a.resendOTP);
r.post('/auth/login',       a.login);
r.get ('/auth/me',          auth, a.me);

// Projects
r.get ('/projects',              auth, p.list);
r.post('/projects',              auth, p.create);
r.get ('/projects/:id',          auth, p.get);
r.put ('/projects/:id',          auth, p.update);
r.delete('/projects/:id',        auth, p.delete);
r.post('/projects/:id/invite',   auth, p.invite);
r.delete('/projects/:id/members/:userId', auth, p.removeMember);

// Columns
r.get   ('/projects/:projectId/columns',           auth, c.list);
r.post  ('/projects/:projectId/columns',           auth, c.create);
r.put   ('/projects/:projectId/columns/:columnId', auth, c.update);
r.delete('/projects/:projectId/columns/:columnId', auth, c.delete);

// Tasks
r.get   ('/projects/:projectId/tasks',                auth, t.list);
r.post  ('/projects/:projectId/tasks',                auth, t.create);
r.put   ('/projects/:projectId/tasks/:taskId',        auth, t.update);
r.patch ('/projects/:projectId/tasks/:taskId/move',   auth, t.move);
r.delete('/projects/:projectId/tasks/:taskId',        auth, t.delete);

// Comments
r.post  ('/projects/:projectId/tasks/:taskId/comments',              auth, t.addComment);
r.delete('/projects/:projectId/tasks/:taskId/comments/:commentId',   auth, t.deleteComment);

// Notifications
r.get   ('/notifications',          auth, n.list);
r.patch ('/notifications/read-all', auth, n.markAllRead);
r.patch ('/notifications/:id/read', auth, n.markRead);
r.delete('/notifications/:id',      auth, n.delete);

module.exports = r;
