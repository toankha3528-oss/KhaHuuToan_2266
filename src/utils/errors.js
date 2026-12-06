class AppError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function errorMiddleware(err, _req, res, _next) {
  if (err instanceof AppError) {
    const payload = { error: { code: err.code, message: err.message } };
    if (err.details !== undefined) payload.error.details = err.details;
    return res.status(err.status).json(payload);
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'Dữ liệu JSON không hợp lệ' },
    });
  }
  console.error('[UnhandledError]', err);
  return res.status(500).json({
    error: { code: 'INTERNAL_SERVER_ERROR', message: 'Đã xảy ra lỗi hệ thống' },
  });
}

module.exports = { AppError, errorMiddleware };
