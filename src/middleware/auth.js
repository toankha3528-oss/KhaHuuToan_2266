const { AppError } = require('../utils/errors');
const { verifyToken } = require('../utils/jwt');

function createAuthMiddleware(db) {
  function requireAuth(req, _res, next) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục'));
    }
    const payload = verifyToken(token);
    if (!payload || !payload.sub) {
      return next(new AppError(401, 'INVALID_TOKEN', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn'));
    }
    const user = db.prepare(`
      SELECT id, full_name AS fullName, email, phone, address, role, is_active AS isActive, created_at AS createdAt
      FROM users WHERE id = ?
    `).get(payload.sub);

    if (!user || !user.isActive) {
      return next(new AppError(401, 'USER_INACTIVE', 'Tài khoản không tồn tại hoặc đã bị khóa'));
    }
    req.user = user;
    return next();
  }

  function requireAdmin(req, _res, next) {
    if (!req.user || req.user.role !== 'admin') {
      return next(new AppError(403, 'FORBIDDEN', 'Bạn không có quyền truy cập khu vực quản trị'));
    }
    return next();
  }

  return { requireAuth, requireAdmin };
}

module.exports = { createAuthMiddleware };
