const express = require('express');
const { AppError } = require('../utils/errors');

function mapProduct(row) {
  if (!row) return null;
  const discountPercent = row.original_price > row.price
    ? Math.round(((row.original_price - row.price) / row.original_price) * 100)
    : 0;
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    slug: row.slug,
    brand: row.brand,
    categoryId: row.category_id,
    categoryName: row.category_name || '',
    categorySlug: row.category_slug || '',
    price: row.price,
    originalPrice: row.original_price,
    discountPercent,
    stock: row.stock,
    specs: {
      cpu: row.cpu,
      ram: row.ram,
      storage: row.storage,
      gpu: row.gpu,
      screen: row.screen,
      battery: row.battery,
      weight: row.weight,
      os: row.os,
      warrantyMonths: row.warranty_months,
    },
    imageUrl: row.image_url,
    badge: row.badge,
    description: row.description,
    isFeatured: Boolean(row.is_featured),
    rating: row.rating,
    reviewCount: row.review_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function createProductsRouter(db, { requireAuth }) {
  const router = express.Router();

  // GET /api/products/meta/categories
  router.get('/meta/categories', (_req, res) => {
    const categories = db.prepare(`
      SELECT c.id, c.name, c.slug, c.description, COUNT(p.id) AS productCount
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id
      GROUP BY c.id
      ORDER BY c.id ASC
    `).all();
    const brands = db.prepare(`
      SELECT brand, COUNT(*) AS productCount
      FROM products
      GROUP BY brand
      ORDER BY productCount DESC, brand ASC
    `).all();
    res.json({ categories, brands });
  });

  // GET /api/products (SCRUM-9, SCRUM-10, SCRUM-19)
  router.get('/', (req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(req.query.pageSize, 10) || 12));
    const search = String(req.query.search || '').trim();
    const brand = String(req.query.brand || '').trim();
    const category = String(req.query.category || '').trim();
    const ram = String(req.query.ram || '').trim();
    const featured = req.query.featured === 'true' || req.query.featured === '1';
    const minPrice = req.query.minPrice ? parseInt(req.query.minPrice, 10) : null;
    const maxPrice = req.query.maxPrice ? parseInt(req.query.maxPrice, 10) : null;
    const sortBy = String(req.query.sortBy || 'featured');

    const conditions = [];
    const params = [];

    if (search) {
      const q = `%${search.toLowerCase()}%`;
      conditions.push(`(
        LOWER(p.name) LIKE ? OR LOWER(p.brand) LIKE ? OR LOWER(p.cpu) LIKE ?
        OR LOWER(p.gpu) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(p.sku) LIKE ?
      )`);
      params.push(q, q, q, q, q, q);
    }
    if (brand) {
      conditions.push('LOWER(p.brand) = LOWER(?)');
      params.push(brand);
    }
    if (category) {
      conditions.push('(c.slug = ? OR CAST(c.id AS TEXT) = ?)');
      params.push(category, category);
    }
    if (ram) {
      conditions.push('LOWER(p.ram) LIKE LOWER(?)');
      params.push(`%${ram}%`);
    }
    if (featured) {
      conditions.push('p.is_featured = 1');
    }
    if (Number.isFinite(minPrice) && minPrice >= 0) {
      conditions.push('p.price >= ?');
      params.push(minPrice);
    }
    if (Number.isFinite(maxPrice) && maxPrice >= 0) {
      conditions.push('p.price <= ?');
      params.push(maxPrice);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderMap = {
      featured: 'p.is_featured DESC, p.rating DESC, p.id ASC',
      priceAsc: 'p.price ASC, p.id ASC',
      priceDesc: 'p.price DESC, p.id ASC',
      newest: 'p.created_at DESC, p.id DESC',
      rating: 'p.rating DESC, p.review_count DESC',
    };
    const orderClause = orderMap[sortBy] || orderMap.featured;

    const totalItems = db.prepare(`
      SELECT COUNT(*) AS cnt
      FROM products p
      JOIN categories c ON c.id = p.category_id
      ${whereClause}
    `).get(...params).cnt;

    const offset = (page - 1) * pageSize;
    const rows = db.prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug
      FROM products p
      JOIN categories c ON c.id = p.category_id
      ${whereClause}
      ORDER BY ${orderClause}
      LIMIT ? OFFSET ?
    `).all(...params, pageSize, offset);

    res.json({
      data: rows.map(mapProduct),
      pagination: {
        page,
        pageSize,
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / pageSize)),
      },
    });
  });

  // GET /api/products/:idOrSlug (SCRUM-11, SCRUM-19)
  router.get('/:idOrSlug', (req, res, next) => {
    try {
      const key = String(req.params.idOrSlug || '').trim();
      const row = /^\d+$/.test(key)
        ? db.prepare(`
            SELECT p.*, c.name AS category_name, c.slug AS category_slug
            FROM products p JOIN categories c ON c.id = p.category_id
            WHERE p.id = ?
          `).get(Number(key))
        : db.prepare(`
            SELECT p.*, c.name AS category_name, c.slug AS category_slug
            FROM products p JOIN categories c ON c.id = p.category_id
            WHERE p.slug = ?
          `).get(key);

      if (!row) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm laptop yêu cầu');
      }

      const reviews = db.prepare(`
        SELECT r.id, r.rating, r.comment, r.created_at AS createdAt, u.full_name AS authorName
        FROM reviews r JOIN users u ON u.id = r.user_id
        WHERE r.product_id = ?
        ORDER BY r.id DESC
      `).all(row.id);

      const related = db.prepare(`
        SELECT p.*, c.name AS category_name, c.slug AS category_slug
        FROM products p JOIN categories c ON c.id = p.category_id
        WHERE p.category_id = ? AND p.id != ?
        ORDER BY p.is_featured DESC, p.rating DESC
        LIMIT 4
      `).all(row.category_id, row.id).map(mapProduct);

      res.json({
        data: mapProduct(row),
        reviews,
        related,
      });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/products/:id/reviews
  router.post('/:id/reviews', requireAuth, (req, res, next) => {
    try {
      const productId = Number(req.params.id);
      const product = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
      if (!product) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm');
      }
      const rating = Number(req.body?.rating);
      const comment = String(req.body?.comment || '').trim();
      if (!Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length < 5) {
        throw new AppError(422, 'VALIDATION_ERROR', 'Điểm đánh giá từ 1-5 sao và nội dung tối thiểu 5 ký tự');
      }
      const result = db.prepare(`
        INSERT INTO reviews (product_id, user_id, rating, comment)
        VALUES (?, ?, ?, ?)
      `).run(productId, req.user.id, rating, comment);

      const agg = db.prepare(`
        SELECT ROUND(AVG(rating), 1) AS avgRating, COUNT(*) AS cnt
        FROM reviews WHERE product_id = ?
      `).get(productId);
      db.prepare('UPDATE products SET rating = ?, review_count = ? WHERE id = ?')
        .run(agg.avgRating || 5, agg.cnt, productId);

      res.status(201).json({
        id: Number(result.lastInsertRowid),
        rating,
        comment,
        authorName: req.user.fullName,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createProductsRouter, mapProduct };
