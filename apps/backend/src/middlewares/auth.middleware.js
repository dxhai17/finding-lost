const jwt = require('jsonwebtoken');
const pool = require('../config/db');

// Lưu tạm danh sách token đã đăng xuất để từ chối nếu dùng lại (phục vụ test TC01)
const revokedTokens = new Set();

const revokeToken = (token) => {
  if (token) {
    revokedTokens.add(token);
  }
};

const isTokenRevoked = (token) => revokedTokens.has(token);

// Vai trò và trạng thái luôn đọc lại từ DB thay vì tin vào JWT: tài khoản vừa được Admin
// nâng lên MODERATOR (hoặc bị hạ quyền / khóa) có hiệu lực ngay, không phải đăng nhập lại.
const loadCurrentUser = async (decoded) => {
  const result = await pool.query(
    'SELECT id, email, full_name, role, status FROM users WHERE id = $1',
    [decoded.id]
  );
  if (result.rows.length === 0) return null;
  const user = result.rows[0];
  return {
    id: Number(user.id),
    email: user.email,
    role: user.role,
    fullName: user.full_name,
    status: user.status,
  };
};

/**
 * Middleware bắt buộc xác thực JWT Token
 */
const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHENTICATED',
        message: 'Vui lòng đăng nhập để thực hiện thao tác này (thiếu Bearer token)',
      },
    });
  }

  const token = authHeader.split(' ')[1];

  if (!token || isTokenRevoked(token)) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHENTICATED',
        message: 'Phiên đăng nhập không hợp lệ hoặc đã đăng xuất',
      },
    });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHENTICATED',
        message: 'Token không hợp lệ hoặc đã hết hạn',
      },
    });
  }

  try {
    const currentUser = await loadCurrentUser(decoded);
    if (!currentUser) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHENTICATED',
          message: 'Tài khoản không còn tồn tại',
        },
      });
    }
    if (currentUser.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        error: {
          code: 'ACCOUNT_SUSPENDED',
          message: 'Tài khoản của bạn đã bị tạm khóa. Vui lòng liên hệ quản trị viên',
        },
      });
    }

    req.user = currentUser;
    req.token = token;
    return next();
  } catch (error) {
    console.error('verifyToken error:', error);
    return res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Lỗi hệ thống khi xác thực tài khoản',
      },
    });
  }
};

/**
 * Middleware xác thực không bắt buộc (dành cho endpoint public cần biết thêm quyền nếu có đăng nhập)
 */
const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }

  const token = authHeader.split(' ')[1];
  if (!token || isTokenRevoked(token)) {
    req.user = null;
    return next();
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const currentUser = await loadCurrentUser(decoded);
    // Tài khoản bị khóa / không còn tồn tại thì xem như khách
    req.user = currentUser && currentUser.status === 'ACTIVE' ? currentUser : null;
    req.token = req.user ? token : undefined;
  } catch (error) {
    req.user = null;
  }

  return next();
};

/**
 * Middleware kiểm tra phân quyền theo Role (VD: requireRole('ADMIN', 'MODERATOR'))
 */
const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHENTICATED',
          message: 'Vui lòng đăng nhập trước khi kiểm tra quyền',
        },
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Bạn không có quyền truy cập chức năng này',
        },
      });
    }

    return next();
  };
};

module.exports = {
  verifyToken,
  optionalAuth,
  requireRole,
  revokeToken,
  isTokenRevoked,
};
