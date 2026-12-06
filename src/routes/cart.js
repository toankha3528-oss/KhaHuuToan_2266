const express = require('express');
const { AppError } = require('../utils/errors');

function getCartSnapshot(db, userId) {
  const items = db.prepare(`
    SELECT
      ci.id,
      ci.product_id AS productId,
      ci.quantity,
      p.sku,
      p.name,
      p.slug,
      p.brand,
      p.price,
      p.original_price AS originalPrice,
      p.stock,
      p.image_url AS imageUrl,
      p.cpu,
      p.ram,
      p.storage
    FROM cart_items ci
    JOIN products p ON p.id = ci.product_id
    WHERE ci.user_id = ?
    ORDER BY ci.id DESC
  `).all(userId);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const shippingFee = subtotal === 0 || subtotal >= 15000000 ? 0 : 50000;
  return {
    items: items.map((item) => ({ ...item, lineTotal: item.price * item.quantity })),
    summary: {
      itemCount: items.length,
      totalQuantity,
      subtotal,
      shippingFee,
      totalAmount: subtotal + shippingFee,
    },
  };
}

function createCartRouter(db, { requireAuth }) {
  const router = express.Router();
  router.use(requireAuth);

  // GET /api/cart (SCRUM-13, SCRUM-25)
  router.get('/', (req, res) => {
    res.json(getCartSnapshot(db, req.user.id));
  });

  // POST /api/cart/items (SCRUM-12)
  router.post('/items', (req, res, next) => {
    try {
      const productId = Number(req.body?.productId);
      const quantity = Number(req.body?.quantity ?? 1);
      if (!Number.isInteger(productId) || productId <= 0 || !Number.isInteger(quantity) || quantity <= 0) {
        throw new AppError(422, 'VALIDATION_ERROR', 'Mã sản phẩm và số lượng phải là số nguyên dương');
      }

      const product = db.prepare('SELECT id, name, stock FROM products WHERE id = ?').get(productId);
      if (!product) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Sản phẩm không tồn tại');
      }

      const existing = db.prepare('SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ?')
        .get(req.user.id, productId);
      const nextQty = (existing ? existing.quantity : 0) + quantity;
      if (nextQty > product.stock) {
        throw new AppError(409, 'OUT_OF_STOCK', `Sản phẩm "${product.name}" chỉ còn ${product.stock} máy trong kho`);
      }

      if (existing) {
        db.prepare("UPDATE cart_items SET quantity = ?, updated_at = datetime('now', '+7 hours') WHERE id = ?")
          .run(nextQty, existing.id);
      } else {
        db.prepare('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)')
          .run(req.user.id, productId, nextQty);
      }

      res.status(201).json(getCartSnapshot(db, req.user.id));
    } catch (err) {
      next(err);
    }
  });

  // PATCH /api/cart/items/:productId (SCRUM-13)
  router.patch('/items/:productId', (req, res, next) => {
    try {
      const productId = Number(req.params.productId);
      const quantity = Number(req.body?.quantity);
      if (!Number.isInteger(quantity)) {
        throw new AppError(422, 'VALIDATION_ERROR', 'Số lượng không hợp lệ');
      }

      if (quantity <= 0) {
        db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?')
          .run(req.user.id, productId);
        return res.json(getCartSnapshot(db, req.user.id));
      }

      const product = db.prepare('SELECT id, name, stock FROM products WHERE id = ?').get(productId);
      if (!product) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Sản phẩm không tồn tại');
      }
      if (quantity > product.stock) {
        throw new AppError(409, 'OUT_OF_STOCK', `Chỉ còn ${product.stock} sản phẩm trong kho`);
      }

      const info = db.prepare(`
        UPDATE cart_items SET quantity = ?, updated_at = datetime('now', '+7 hours')
        WHERE user_id = ? AND product_id = ?
      `).run(quantity, req.user.id, productId);

      if (info.changes === 0) {
        throw new AppError(404, 'CART_ITEM_NOT_FOUND', 'Sản phẩm không có trong giỏ hàng');
      }
      res.json(getCartSnapshot(db, req.user.id));
    } catch (err) {
      next(err);
    }
  });

  // DELETE /api/cart/items/:productId (SCRUM-13)
  router.delete('/items/:productId', (req, res) => {
    const productId = Number(req.params.productId);
    db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?')
      .run(req.user.id, productId);
    res.json(getCartSnapshot(db, req.user.id));
  });

  // DELETE /api/cart
  router.delete('/', (req, res) => {
    db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
    res.json(getCartSnapshot(db, req.user.id));
  });

  return router;
}

module.exports = { createCartRouter, getCartSnapshot };
