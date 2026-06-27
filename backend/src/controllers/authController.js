const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { run, get, all } = require('../models/db');
const { generateOTP, sendOTP } = require('../utils/email');

const sign = id => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

const safe = u => { const { password, ...rest } = u; return rest; };

// POST /auth/register — create unverified account, send OTP
exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Name is required' });
    if (!email?.includes('@')) return res.status(400).json({ error: 'Valid email required' });
    if (!password || password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });

    const existing = await get('SELECT id,verified FROM users WHERE email=?', [email.toLowerCase()]);
    if (existing?.verified) return res.status(409).json({ error: 'Email already in use' });

    const hash = await bcrypt.hash(password, 12);
    const id = existing?.id || uuidv4();
    const color = Math.floor(Math.random() * 8);

    if (existing) {
      await run('UPDATE users SET name=?,password=?,avatar_color=? WHERE id=?', [name.trim(), hash, color, id]);
    } else {
      await run('INSERT INTO users (id,name,email,password,avatar_color,verified) VALUES (?,?,?,?,?,0)',
        [id, name.trim(), email.toLowerCase(), hash, color]);
    }

    const code = generateOTP();
    const expires = Date.now() + 10 * 60 * 1000;
    await run('INSERT OR REPLACE INTO otp_codes (email,code,expires_at,attempts) VALUES (?,?,?,0)',
      [email.toLowerCase(), code, expires]);

    const emailResult = await sendOTP(email, name.split(' ')[0], code);

    res.status(201).json({
      message: 'OTP sent. Check your email.',
      dev: emailResult.dev ? { code } : undefined,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed' });
  }
};

// POST /auth/verify-otp — verify OTP, return token
exports.verifyOTP = async (req, res) => {
  try {
    const { email, code } = req.body;
    if (!email || !code) return res.status(400).json({ error: 'Email and code required' });

    const otpRow = await get('SELECT * FROM otp_codes WHERE email=?', [email.toLowerCase()]);
    if (!otpRow) return res.status(400).json({ error: 'No OTP found. Request a new one.' });
    if (Date.now() > otpRow.expires_at) {
      await run('DELETE FROM otp_codes WHERE email=?', [email.toLowerCase()]);
      return res.status(400).json({ error: 'OTP expired. Request a new one.' });
    }
    if (otpRow.attempts >= 5) return res.status(429).json({ error: 'Too many attempts. Request a new code.' });
    if (otpRow.code !== String(code)) {
      await run('UPDATE otp_codes SET attempts=attempts+1 WHERE email=?', [email.toLowerCase()]);
      return res.status(400).json({ error: 'Incorrect code', attemptsLeft: 5 - otpRow.attempts - 1 });
    }

    await run('DELETE FROM otp_codes WHERE email=?', [email.toLowerCase()]);
    await run('UPDATE users SET verified=1 WHERE email=?', [email.toLowerCase()]);

    const user = await get('SELECT * FROM users WHERE email=?', [email.toLowerCase()]);
    const token = sign(user.id);
    res.json({ token, user: safe(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Verification failed' });
  }
};

// POST /auth/resend-otp
exports.resendOTP = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await get('SELECT * FROM users WHERE email=?', [email?.toLowerCase()]);
    if (!user) return res.status(404).json({ error: 'No account with that email' });

    const code = generateOTP();
    await run('INSERT OR REPLACE INTO otp_codes (email,code,expires_at,attempts) VALUES (?,?,?,0)',
      [email.toLowerCase(), code, Date.now() + 10 * 60 * 1000]);

    const result = await sendOTP(email, user.name.split(' ')[0], code);
    res.json({ message: 'New OTP sent', dev: result.dev ? { code } : undefined });
  } catch (err) {
    res.status(500).json({ error: 'Failed to resend OTP' });
  }
};

// POST /auth/login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

    const user = await get('SELECT * FROM users WHERE email=?', [email.toLowerCase()]);
    if (!user) return res.status(401).json({ error: 'No account found with that email' });

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ error: 'Incorrect password' });

    if (!user.verified) {
      // Send OTP for unverified account
      const code = generateOTP();
      await run('INSERT OR REPLACE INTO otp_codes (email,code,expires_at,attempts) VALUES (?,?,?,0)',
        [email.toLowerCase(), code, Date.now() + 10 * 60 * 1000]);
      const result = await sendOTP(email, user.name.split(' ')[0], code);
      return res.status(403).json({
        error: 'Email not verified',
        requiresOTP: true,
        dev: result.dev ? { code } : undefined,
      });
    }

    const token = sign(user.id);
    res.json({ token, user: safe(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed' });
  }
};

// GET /auth/me
exports.me = (req, res) => res.json({ user: req.user });
