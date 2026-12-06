const crypto = require('node:crypto');
const express = require('express');
const { AppError } = require('../utils/errors');
const { runInTransaction } = require('../db/database');
const { getCartSnapshot } = require('./cart');

const ALLOWED_PAYMENT = new Set(['COD', 'BANK_TRANSFER', 'VNPAY_SANDBOX']);

function formatOrder(db, orderRow) {
  const items = db.prepare(`
    SELECT id, product_id AS productId, product_name AS productName, product_sku AS productSku,
           unit_price AS unitPrice, quantity, line_total AS lineTotal
    FROM order_items WHERE order_id = ?
  `).all(orderRow.id);
  return {
    id: orderRow.id,
    orderCode: orderRow.order_code,
    userId: orderRow.user_id,
    customerName: orderRow.customer_name,
    customerPhone: orderRow.customer_phone,
    shippingAddress: orderRow.shipping_address,
    paymentMethod: orderRow.payment_method,
    note: orderRow.note,
    subtotal: orderRow.subtotal,
    shippingFee: orderRow.shipping_fee,
    totalAmount: orderRow.total_amount,
    status: orderRow.status,
    createdAt: orderRow.created_at,
    updatedAt: orderRow.updated_at,
    items,
  };
}

function createOrdersRouter(db, { requireAuth }) {
  const router = express.Router();
  router.use(requireAuth);

  // POST /api/orders (SCRUM-14, SCRUM-21) — supports Idempotency-Key
  router.post('/', (req, res, next) => {
    try {
      const customerName = String(req.body?.customerName || req.user.fullName || '').trim();
      const customerPhone = String(req.body?.customerPhone || req.user.phone || '').trim();
      const shippingAddress = String(req.body?.shippingAddress || req.user.address || '').trim();
      const paymentMethod = String(req.body?.paymentMethod || 'COD').trim().toUpperCase();
      const note = String(req.body?.note || '').trim();

      const details = {};
      if (customerName.length < 2) details.customerName = 'Vui lòng nhập họ tên người nhận';
      if (!/^[0-9+\s-]{9,15}$/.test(customerPhone)) details.customerPhone = 'Số điện thoại không hợp lệ';
      if (shippingAddress.length < 8) details.shippingAddress = 'Địa chỉ giao hàng phải chi tiết hơn (tối thiểu 8 ký tự)';
      if (!ALLOWED_PAYMENT.has(paymentMethod)) details.paymentMethod = 'Phương thức thanh toán không hợp lệ';
      if (Object.keys(details).length > 0) {
        throw new AppError(422, 'VALIDATION_ERROR', 'Thông tin đặt hàng chưa hợp lệ', details);
      }

      const idempotencyKey = String(req.headers['idempotency-key'] || '').trim();
      const requestHash = crypto
        .createHash('sha256')
        .update(JSON.stringify({ customerName, customerPhone, shippingAddress, paymentMethod, note, items: req.body?.items || null }))
        .digest('hex');

      if (idempotencyKey) {
        const existingKey = db.prepare('SELECT * FROM idempotency_keys WHERE key = ? AND user_id = ?')
          .get(idempotencyKey, req.user.id);
        if (existingKey) {
          if (existingKey.request_hash !== requestHash) {
            throw new AppError(422, 'IDEMPOTENCY_KEY_REUSED', 'Idempotency-Key đã được dùng cho dữ liệu đơn hàng khác');
          }
          return res.status(existingKey.response_status).json(JSON.parse(existingKey.response_body));
        }
      }

      const orderResult = runInTransaction(db, () => {
        const cart = getCartSnapshot(db, req.user.id);
        if (cart.items.length === 0) {
          throw new AppError(400, 'EMPTY_CART', 'Giỏ hàng đang trống, vui lòng chọn laptop trước khi đặt hàng');
        }

        // Re-verify stock atomically inside transaction
        for (const item of cart.items) {
          const fresh = db.prepare('SELECT stock, name FROM products WHERE id = ?').get(item.productId);
          if (!fresh || fresh.stock < item.quantity) {
            throw new AppError(409, 'OUT_OF_STOCK', `Sản phẩm "${item.name}" không đủ số lượng tồn kho`);
          }
        }

        const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
        const orderCode = `KHT-${datePart}-${randPart}`;

        const inserted = db.prepare(`
          INSERT INTO orders (
            order_code, user_id, customer_name, customer_phone, shipping_address,
            payment_method, note, subtotal, shipping_fee, total_amount, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')
        `).run(
          orderCode,
          req.user.id,
          customerName,
          customerPhone,
          shippingAddress,
          paymentMethod,
          note,
          cart.summary.subtotal,
          cart.summary.shippingFee,
          cart.summary.totalAmount
        );

        const orderId = Number(inserted.lastInsertRowid);
        const insertItem = db.prepare(`
          INSERT INTO order_items (order_id, product_id, product_name, product_sku, unit_price, quantity, line_total)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `);
        const deductStock = db.prepare(`
          UPDATE products SET stock = stock - ?, updated_at = datetime('now', '+7 hours') WHERE id = ?
        `);

        for (const item of cart.items) {
          insertItem.run(orderId, item.productId, item.name, item.sku, item.price, item.quantity, item.lineTotal);
          deductStock.run(item.quantity, item.productId);
        }

        db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);

        const created = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
        const payload = { data: formatOrder(db, created) };

        if (idempotencyKey) {
          db.prepare(`
            INSERT INTO idempotency_keys (key, user_id, request_hash, response_status, response_body)
            VALUES (?, ?, ?, 201, ?)
          `).run(idempotencyKey, req.user.id, requestHash, JSON.stringify(payload));
        }

        return payload;
      });

      res.status(201).json(orderResult);
    } catch (err) {
      next(err);
    }
  });

  // GET /api/orders (SCRUM-14, SCRUM-21)
  router.get('/', (req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(req.query.pageSize, 10) || 10));
    const offset = (page - 1) * pageSize;

    const totalItems = db.prepare('SELECT COUNT(*) AS cnt FROM orders WHERE user_id = ?').get(req.user.id).cnt;
    const rows = db.prepare(`
      SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT ? OFFSET ?
    `).all(req.user.id, pageSize, offset);

    res.json({
      data: rows.map((row) => formatOrder(db, row)),
      pagination: {
        page,
        pageSize,
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / pageSize)),
      },
    });
  });

  // GET /api/orders/:id
  router.get('/:id', (req, res, next) => {
    try {
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(req.params.id));
      if (!order || (order.user_id !== req.user.id && req.user.role !== 'admin')) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng');
      }
      res.json({ data: formatOrder(db, order) });
    } catch (err) {
      next(err);
    }
  });

  // PATCH /api/orders/:id/cancel
  router.patch('/:id/cancel', (req, res, next) => {
    try {
      const orderId = Number(req.params.id);
      const updated = runInTransaction(db, () => {
        const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
        if (!order || (order.user_id !== req.user.id && req.user.role !== 'admin')) {
          throw new AppError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng');
        }
        if (order.status !== 'PENDING') {
          throw new AppError(409, 'CANNOT_CANCEL', 'Chỉ có thể hủy đơn hàng đang ở trạng thái Chờ xác nhận');
        }
        const items = db.prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?').all(orderId);
        const restoreStock = db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?');
        for (const it of items) {
          restoreStock.run(it.quantity, it.product_id);
        }
        db.prepare("UPDATE orders SET status = 'CANCELLED', updated_at = datetime('now', '+7 hours') WHERE id = ?").run(orderId);
        return db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
      });
      res.json({ data: formatOrder(db, updated) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createOrdersRouter, formatOrder };
