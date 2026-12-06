const express = require('express');
const { AppError } = require('../utils/errors');
const { mapProduct } = require('./products');
const { formatOrder } = require('./orders');

const VALID_ORDER_STATUSES = new Set(['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED', 'CANCELLED']);

function slugify(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function createAdminRouter(db, { requireAuth, requireAdmin }) {
  const router = express.Router();
  router.use(requireAuth, requireAdmin);

  // GET /api/admin/stats (SCRUM-17)
  router.get('/stats', (_req, res) => {
    const productStats = db.prepare('SELECT COUNT(*) AS totalProducts, COALESCE(SUM(stock), 0) AS totalStock FROM products').get();
    const userStats = db.prepare("SELECT COUNT(*) AS totalCustomers FROM users WHERE role = 'customer'").get();
    const orderStats = db.prepare(`
      SELECT
        COUNT(*) AS totalOrders,
        COALESCE(SUM(CASE WHEN status != 'CANCELLED' THEN total_amount ELSE 0 END), 0) AS totalRevenue,
        SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) AS pendingOrders,
        SUM(CASE WHEN status = 'DELIVERED' THEN 1 ELSE 0 END) AS deliveredOrders
      FROM orders
    `).get();
    const lowStock = db.prepare('SELECT id, sku, name, brand, stock FROM products WHERE stock <= 6 ORDER BY stock ASC LIMIT 5').all();
    const brandBreakdown = db.prepare(`
      SELECT brand, COUNT(*) AS productCount, COALESCE(SUM(stock), 0) AS stock
      FROM products GROUP BY brand ORDER BY productCount DESC
    `).all();

    res.json({
      data: {
        totalProducts: productStats.totalProducts,
        totalStock: productStats.totalStock,
        totalCustomers: userStats.totalCustomers,
        totalOrders: orderStats.totalOrders,
        totalRevenue: orderStats.totalRevenue,
        pendingOrders: orderStats.pendingOrders || 0,
        deliveredOrders: orderStats.deliveredOrders || 0,
        lowStock,
        brandBreakdown,
      },
    });
  });

  // POST /api/admin/products (SCRUM-17, SCRUM-19)
  router.post('/products', (req, res, next) => {
    try {
      const body = req.body || {};
      const name = String(body.name || '').trim();
      const brand = String(body.brand || '').trim();
      const categoryId = Number(body.categoryId);
      const price = Number(body.price);
      const originalPrice = Number(body.originalPrice || body.price);
      const stock = Number(body.stock ?? 10);
      const cpu = String(body.cpu || '').trim();
      const ram = String(body.ram || '').trim();
      const storage = String(body.storage || '').trim();
      const gpu = String(body.gpu || 'Integrated Graphics').trim();
      const screen = String(body.screen || '14" FHD IPS').trim();

      if (!name || !brand || !Number.isInteger(categoryId) || !Number.isFinite(price) || price < 0 || !cpu || !ram || !storage) {
        throw new AppError(422, 'VALIDATION_ERROR', 'Vui lòng nhập đầy đủ tên, hãng, danh mục, giá, CPU, RAM và SSD');
      }

      const sku = String(body.sku || `KHT-${Date.now().toString().slice(-6)}`).trim().toUpperCase();
      const slug = `${slugify(name)}-${Date.now().toString().slice(-4)}`;
      const imageUrl = String(body.imageUrl || '/assets/laptops/macbook-pro.svg').trim();
      const description = String(body.description || `${name} chính hãng bảo hành 24 tháng tại KHT Laptop Store.`).trim();

      const info = db.prepare(`
        INSERT INTO products (
          sku, name, slug, brand, category_id, price, original_price, stock,
          cpu, ram, storage, gpu, screen, battery, weight, os,
          image_url, badge, description, is_featured
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        sku, name, slug, brand, categoryId, Math.round(price), Math.round(originalPrice), Math.max(0, Math.round(stock)),
        cpu, ram, storage, gpu, screen,
        String(body.battery || '65Wh'),
        String(body.weight || '1.5 kg'),
        String(body.os || 'Windows 11 Home'),
        imageUrl,
        String(body.badge || 'Mới'),
        description,
        body.isFeatured ? 1 : 0
      );

      const created = db.prepare(`
        SELECT p.*, c.name AS category_name, c.slug AS category_slug
        FROM products p JOIN categories c ON c.id = p.category_id
        WHERE p.id = ?
      `).get(Number(info.lastInsertRowid));

      res.status(201).json({ data: mapProduct(created) });
    } catch (err) {
      if (String(err.message || '').includes('UNIQUE')) {
        return next(new AppError(409, 'DUPLICATE_PRODUCT', 'Mã SKU hoặc đường dẫn sản phẩm đã tồn tại'));
      }
      next(err);
    }
  });

  // PATCH /api/admin/products/:id (SCRUM-17, SCRUM-19)
  router.patch('/products/:id', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
      if (!existing) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm cần cập nhật');
      }

      const fieldMap = {
        name: 'name',
        brand: 'brand',
        categoryId: 'category_id',
        price: 'price',
        originalPrice: 'original_price',
        stock: 'stock',
        cpu: 'cpu',
        ram: 'ram',
        storage: 'storage',
        gpu: 'gpu',
        screen: 'screen',
        battery: 'battery',
        weight: 'weight',
        os: 'os',
        imageUrl: 'image_url',
        badge: 'badge',
        description: 'description',
      };

      const updates = [];
      const params = [];
      for (const [jsKey, col] of Object.entries(fieldMap)) {
        if (req.body?.[jsKey] !== undefined) {
          updates.push(`${col} = ?`);
          params.push(req.body[jsKey]);
        }
      }
      if (req.body?.isFeatured !== undefined) {
        updates.push('is_featured = ?');
        params.push(req.body.isFeatured ? 1 : 0);
      }

      if (updates.length > 0) {
        updates.push("updated_at = datetime('now', '+7 hours')");
        params.push(id);
        db.prepare(`UPDATE products SET ${updates.join(', ')} WHERE id = ?`).run(...params);
      }

      const updated = db.prepare(`
        SELECT p.*, c.name AS category_name, c.slug AS category_slug
        FROM products p JOIN categories c ON c.id = p.category_id
        WHERE p.id = ?
      `).get(id);
      res.json({ data: mapProduct(updated) });
    } catch (err) {
      next(err);
    }
  });

  // DELETE /api/admin/products/:id (SCRUM-17, SCRUM-19)
  router.delete('/products/:id', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const usedInOrder = db.prepare('SELECT COUNT(*) AS cnt FROM order_items WHERE product_id = ?').get(id).cnt;
      if (usedInOrder > 0) {
        throw new AppError(409, 'PRODUCT_IN_ORDERS', 'Không thể xóa sản phẩm đã phát sinh đơn hàng (hãy đặt tồn kho = 0)');
      }
      db.prepare('DELETE FROM products WHERE id = ?').run(id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  // GET /api/admin/orders
  router.get('/orders', (req, res) => {
    const status = String(req.query.status || '').trim().toUpperCase();
    const rows = status && VALID_ORDER_STATUSES.has(status)
      ? db.prepare('SELECT * FROM orders WHERE status = ? ORDER BY id DESC').all(status)
      : db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
    res.json({ data: rows.map((row) => formatOrder(db, row)) });
  });

  // PATCH /api/admin/orders/:id/status
  router.patch('/orders/:id/status', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const status = String(req.body?.status || '').trim().toUpperCase();
      if (!VALID_ORDER_STATUSES.has(status)) {
        throw new AppError(422, 'VALIDATION_ERROR', 'Trạng thái đơn hàng không hợp lệ');
      }
      const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
      if (!existing) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng');
      }
      db.prepare("UPDATE orders SET status = ?, updated_at = datetime('now', '+7 hours') WHERE id = ?").run(status, id);
      const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
      res.json({ data: formatOrder(db, updated) });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/admin/users
  router.get('/users', (_req, res) => {
    const users = db.prepare(`
      SELECT id, full_name AS fullName, email, phone, address, role, is_active AS isActive, created_at AS createdAt
      FROM users ORDER BY id ASC
    `).all();
    res.json({ data: users });
  });

  return router;
}

module.exports = { createAdminRouter };
