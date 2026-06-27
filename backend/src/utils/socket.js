const jwt = require('jsonwebtoken');
const { get } = require('../models/db');

const setupSocket = (io) => {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('No token'));
      const { id } = jwt.verify(token, process.env.JWT_SECRET);
      const user = await get('SELECT id,name,email,avatar_color FROM users WHERE id=?', [id]);
      if (!user) return next(new Error('User not found'));
      socket.user = user;
      next();
    } catch { next(new Error('Invalid token')); }
  });

  io.on('connection', (socket) => {
    console.log(`🔌 ${socket.user.name} connected`);

    socket.on('join:project', pid => {
      socket.join(`proj:${pid}`);
      socket.to(`proj:${pid}`).emit('presence:join', { user: socket.user });
    });

    socket.on('leave:project', pid => {
      socket.leave(`proj:${pid}`);
      socket.to(`proj:${pid}`).emit('presence:leave', { userId: socket.user.id });
    });

    socket.on('join:notifications', () => socket.join(`user:${socket.user.id}`));

    socket.on('typing:comment', ({ taskId, projectId }) => {
      socket.to(`proj:${projectId}`).emit('typing:comment', { taskId, user: socket.user });
    });

    socket.on('drag:start', ({ taskId, projectId }) => {
      socket.to(`proj:${projectId}`).emit('drag:start', { taskId, user: socket.user });
    });

    socket.on('drag:end', ({ taskId, projectId }) => {
      socket.to(`proj:${projectId}`).emit('drag:end', { taskId });
    });

    socket.on('disconnect', () => console.log(`🔌 ${socket.user.name} disconnected`));
  });
};

const emitToProject = (io, pid, event, data) => io.to(`proj:${pid}`).emit(event, data);
const emitToUser    = (io, uid, event, data) => io.to(`user:${uid}`).emit(event, data);

module.exports = { setupSocket, emitToProject, emitToUser };
