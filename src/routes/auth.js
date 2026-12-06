const express = require('express');
const { AppError } = require('../utils/errors');
const { signToken } = require('../utils/jwt');
const { hashPassword, verifyPassword } = require('../db/seed');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createAuthRouter(db, { requireAuth }) {
  const router = express.Router();

  // POST /api/auth/register (SCRUM-15, SCRUM-20)
  router.post('/register', (req, res, next) => {
    try {
      const fullName = String(req.body?.fullName || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const phone = String(req.body?.phone || '').trim();
      const address = String(req.body?.address || '').trim();

      const details = {};
      if (fullName.length < 2) details.fullName = 'Họ tên phải có ít nhất 2 ký tự';
      if (!EMAIL_RE.test(email)) details.email = 'Email không đúng định dạng';
      if (password.length < 6) details.password = 'Mật khẩu phải có ít nhất 6 ký tự';
      if (Object.keys(details).length > 0) {
        throw new AppError(422, 'VALIDATION_ERROR', 'Thông tin đăng ký chưa hợp lệ', details);
      }

      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (existing) {
        throw new AppError(409, 'EMAIL_EXISTS', 'Email này đã được đăng ký trong hệ thống');
      }

      const result = db.prepare(`
        INSERT INTO users (full_name, email, password_hash, phone, address, role)
        VALUES (?, ?, ?, ?, ?, 'customer')
      `).run(fullName, email, hashPassword(password), phone, address);

      const userId = Number(result.lastInsertRowid);
      const user = db.prepare(`
        SELECT id, full_name AS fullName, email, phone, address, role, created_at AS createdAt
        FROM users WHERE id = ?
      `).get(userId);

      const token = signToken({ sub: user.id, role: user.role, email: user.email });
      res.status(201).json({ token, user });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/auth/login (SCRUM-16, SCRUM-20)
  router.post('/login', (req, res, next) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      if (!email || !password) {
        throw new AppError(422, 'VALIDATION_ERROR', 'Vui lòng nhập đầy đủ email và mật khẩu');
      }

      const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      if (!row || !verifyPassword(password, row.password_hash)) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không chính xác');
      }
      if (!row.is_active) {
        throw new AppError(403, 'ACCOUNT_DISABLED', 'Tài khoản đã bị vô hiệu hóa');
      }

      const user = {
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        phone: row.phone,
        address: row.address,
        role: row.role,
        createdAt: row.created_at,
      };
      const token = signToken({ sub: user.id, role: user.role, email: user.email });
      res.json({ token, user });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/auth/me
  router.get('/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  // PATCH /api/auth/me
  router.patch('/me', requireAuth, (req, res, next) => {
    try {
      const updates = [];
      const params = [];
      if (req.body?.fullName !== undefined) {
        const name = String(req.body.fullName).trim();
        if (name.length < 2) {
          throw new AppError(422, 'VALIDATION_ERROR', 'Họ tên phải có ít nhất 2 ký tự');
        }
        updates.push('full_name = ?');
        params.push(name);
      }
      if (req.body?.phone !== undefined) {
        updates.push('phone = ?');
        params.push(String(req.body.phone).trim());
      }
      if (req.body?.address !== undefined) {
        updates.push('address = ?');
        params.push(String(req.body.address).trim());
      }
      if (updates.length > 0) {
        updates.push("updated_at = datetime('now', '+7 hours')");
        params.push(req.user.id);
        db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);
      }
      const user = db.prepare(`
        SELECT id, full_name AS fullName, email, phone, address, role, created_at AS createdAt
        FROM users WHERE id = ?
      `).get(req.user.id);
      res.json({ user });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createAuthRouter };
