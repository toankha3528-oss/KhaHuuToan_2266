const express = require('express');

const OPENAPI_SPEC = {
  openapi: '3.0.3',
  info: {
    title: 'KHT Laptop Store REST API',
    version: '1.0.0',
    description: 'Tài liệu đặc tả REST API hệ thống Website thương mại điện tử bán Laptop (Jira SCRUM-19, SCRUM-20, SCRUM-21).',
  },
  servers: [{ url: 'http://localhost:3000', description: 'Local Development Server' }],
  paths: {
    '/api/health': { get: { summary: 'Kiểm tra trạng thái hệ thống', tags: ['System'] } },
    '/api/auth/register': { post: { summary: 'Đăng ký tài khoản mới (SCRUM-15, SCRUM-20)', tags: ['Auth'] } },
    '/api/auth/login': { post: { summary: 'Đăng nhập & cấp JWT Token (SCRUM-16, SCRUM-20)', tags: ['Auth'] } },
    '/api/auth/me': {
      get: { summary: 'Xem hồ sơ người dùng hiện tại', tags: ['Auth'] },
      patch: { summary: 'Cập nhật thông tin cá nhân', tags: ['Auth'] },
    },
    '/api/products': { get: { summary: 'Danh sách, lọc, tìm kiếm & phân trang laptop (SCRUM-9, SCRUM-10, SCRUM-19)', tags: ['Products'] } },
    '/api/products/meta/categories': { get: { summary: 'Lấy danh sách danh mục và thương hiệu', tags: ['Products'] } },
    '/api/products/{idOrSlug}': { get: { summary: 'Xem chi tiết thông số kỹ thuật laptop (SCRUM-11)', tags: ['Products'] } },
    '/api/cart': {
      get: { summary: 'Lấy giỏ hàng hiện tại (SCRUM-13)', tags: ['Cart'] },
      delete: { summary: 'Xóa toàn bộ giỏ hàng', tags: ['Cart'] },
    },
    '/api/cart/items': { post: { summary: 'Thêm laptop vào giỏ hàng (SCRUM-12)', tags: ['Cart'] } },
    '/api/cart/items/{productId}': {
      patch: { summary: 'Cập nhật số lượng trong giỏ (SCRUM-13)', tags: ['Cart'] },
      delete: { summary: 'Xóa 1 sản phẩm khỏi giỏ', tags: ['Cart'] },
    },
    '/api/orders': {
      post: { summary: 'Đặt hàng (hỗ trợ Idempotency-Key, trừ tồn kho nguyên tử) (SCRUM-14, SCRUM-21)', tags: ['Orders'] },
      get: { summary: 'Xem lịch sử đơn hàng của người dùng', tags: ['Orders'] },
    },
    '/api/orders/{id}/cancel': { patch: { summary: 'Hủy đơn hàng đang chờ xác nhận & hoàn tồn kho', tags: ['Orders'] } },
    '/api/admin/stats': { get: { summary: 'Thống kê doanh thu, đơn hàng, tồn kho (SCRUM-17)', tags: ['Admin'] } },
    '/api/admin/products': { post: { summary: 'Admin thêm laptop mới (SCRUM-17)', tags: ['Admin'] } },
    '/api/admin/products/{id}': {
      patch: { summary: 'Admin cập nhật thông tin laptop (SCRUM-17)', tags: ['Admin'] },
      delete: { summary: 'Admin xóa laptop (SCRUM-17)', tags: ['Admin'] },
    },
    '/api/admin/orders': { get: { summary: 'Admin xem danh sách toàn bộ đơn hàng', tags: ['Admin'] } },
    '/api/admin/orders/{id}/status': { patch: { summary: 'Admin cập nhật trạng thái đơn hàng', tags: ['Admin'] } },
  },
};

function createDocsRouter() {
  const router = express.Router();
  router.get('/openapi.json', (_req, res) => {
    res.json(OPENAPI_SPEC);
  });
  return router;
}

module.exports = { createDocsRouter, OPENAPI_SPEC };
