const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_PORT === '465',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    return transporter;
  }
  return null;
}

function generateOTP() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function sendOTP(email, name, code) {
  const t = getTransporter();
  if (!t) {
    // Dev mode — print to console
    console.log(`\n📧 OTP for ${email}: ${code}\n`);
    return { success: true, dev: true };
  }
  try {
    await t.sendMail({
      from: process.env.EMAIL_FROM || 'ProjectFlow <noreply@projectflow.io>',
      to: email,
      subject: `${code} — Your ProjectFlow verification code`,
      html: `
        <div style="font-family:Inter,system-ui,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#f9fafb;border-radius:12px">
          <div style="background:#4f46e5;width:44px;height:44px;border-radius:10px;display:flex;align-items:center;justify-content:center;margin-bottom:20px">
            <span style="color:#fff;font-size:20px">⬡</span>
          </div>
          <h1 style="font-size:22px;font-weight:700;color:#111827;margin:0 0 8px">Verify your email</h1>
          <p style="font-size:14px;color:#6b7280;margin:0 0 24px">Hi ${name}, here is your one-time verification code:</p>
          <div style="background:#fff;border:2px solid #e0e7ff;border-radius:10px;padding:20px;text-align:center;margin-bottom:24px">
            <span style="font-size:36px;font-weight:800;letter-spacing:8px;color:#4f46e5">${code}</span>
          </div>
          <p style="font-size:13px;color:#9ca3af;margin:0">This code expires in <strong>10 minutes</strong>. Never share it with anyone.</p>
        </div>
      `,
    });
    return { success: true };
  } catch (err) {
    console.error('Email send error:', err);
    return { success: false, error: err.message };
  }
}

module.exports = { generateOTP, sendOTP };
