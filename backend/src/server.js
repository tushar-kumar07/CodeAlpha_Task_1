require('dotenv').config();
const express = require('express');
const http    = require('http');
const { Server } = require('socket.io');
const cors    = require('cors');
const rateLimit = require('express-rate-limit');
const routes  = require('./routes');
const { setupSocket } = require('./utils/socket');

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, {
  cors: { origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true },
});

// Rate limiting
const limiter = rateLimit({ windowMs: 15*60*1000, max: 200, standardHeaders: true, legacyHeaders: false });
const authLimiter = rateLimit({ windowMs: 15*60*1000, max: 20, message: { error: 'Too many attempts, please wait.' } });

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(limiter);

// Stricter rate limit on auth endpoints
app.use('/api/auth/login',      authLimiter);
app.use('/api/auth/register',   authLimiter);
app.use('/api/auth/verify-otp', authLimiter);

// Attach io to requests
app.use((req, _, next) => { req.io = io; next(); });

// Logging
app.use((req, _, next) => {
  console.log(`${new Date().toISOString().slice(11,19)} ${req.method} ${req.path}`);
  next();
});

// Routes
app.use('/api', routes);

// Health
app.get('/health', (_, res) => res.json({ ok: true, ts: Date.now() }));

// 404 & error handlers
app.use((_, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _, res, __) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

setupSocket(io);

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`\n🚀 ProjectFlow API  →  http://localhost:${PORT}`);
  console.log(`🔌 WebSocket server ready`);
  console.log(`📧 OTP mode: ${process.env.SMTP_HOST ? 'Email (SMTP)' : 'Console (dev)'}\n`);
});
