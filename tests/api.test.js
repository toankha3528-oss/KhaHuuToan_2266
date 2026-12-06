const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createDatabase } = require('../src/db/database');
const { seedDatabase } = require('../src/db/seed');
const { createApp } = require('../src/app');

describe('KHT Laptop Store — Integration API Test Suite (SCRUM-26)', () => {
  let db;
  let server;
  let baseUrl;
  let customerToken;
  let adminToken;
  let createdProductId;
  let placedOrderId;

  async function request(path, options = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = null; }
    return { status: res.status, body: json };
  }

  before(async () => {
    db = createDatabase(':memory:');
    seedDatabase(db);
    const app = createApp(db);
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  it('TC01: GET /api/health returns service ok', async () => {
    const res = await request('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  it('TC02: GET /api/docs/openapi.json returns OpenAPI 3.0 spec', async () => {
    const res = await request('/api/docs/openapi.json');
    assert.equal(res.status, 200);
    assert.equal(res.body.openapi, '3.0.3');
    assert.ok(res.body.paths['/api/products']);
  });

  it('TC03: GET /api/products returns paginated seeded laptops (SCRUM-9, SCRUM-19)', async () => {
    const res = await request('/api/products?page=1&pageSize=8');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 8);
    assert.equal(res.body.pagination.totalItems, 16);
    assert.equal(res.body.pagination.totalPages, 2);
  });

  it('TC04: GET /api/products supports search by keyword (SCRUM-10)', async () => {
    const res = await request('/api/products?search=MacBook');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 2);
    assert.ok(res.body.data.every((p) => p.brand === 'Apple'));
  });

  it('TC05: GET /api/products supports category, brand, maxPrice filter & sorting', async () => {
    const res = await request('/api/products?category=gaming&maxPrice=35000000&sortBy=priceAsc');
    assert.equal(res.status, 200);
    assert.ok(res.body.data.length >= 3);
    for (let i = 1; i < res.body.data.length; i += 1) {
      assert.ok(res.body.data[i].price >= res.body.data[i - 1].price);
    }
  });

  it('TC06: GET /api/products/:id returns full specs & related items (SCRUM-11)', async () => {
    const res = await request('/api/products/1');
    assert.equal(res.status, 200);
    assert.ok(res.body.data.specs.cpu);
    assert.ok(Array.isArray(res.body.reviews));
  });

  it('TC07: GET /api/products/9999 returns 404 consistent error schema', async () => {
    const res = await request('/api/products/9999');
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, 'PRODUCT_NOT_FOUND');
  });

  it('TC08: POST /api/auth/register validates input & returns 422 on invalid payload', async () => {
    const res = await request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName: 'A', email: 'invalid-email', password: '123' }),
    });
    assert.equal(res.status, 422);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  });

  it('TC09: POST /api/auth/register creates new customer account (SCRUM-15, SCRUM-20)', async () => {
    const res = await request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Trần Gia Huy',
        email: 'huy.test@khtlaptop.vn',
        phone: '0988777666',
        password: 'Password123',
      }),
    });
    assert.equal(res.status, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.user.role, 'customer');
    customerToken = res.body.token;
  });

  it('TC10: POST /api/auth/register rejects duplicate email with 409', async () => {
    const res = await request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName: 'Dup', email: 'huy.test@khtlaptop.vn', password: 'Password123' }),
    });
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'EMAIL_EXISTS');
  });

  it('TC11: POST /api/auth/login rejects wrong password with 401', async () => {
    const res = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@khtlaptop.vn', password: 'WrongPassword' }),
    });
    assert.equal(res.status, 401);
  });

  it('TC12: POST /api/auth/login succeeds for seeded admin (SCRUM-16, SCRUM-20)', async () => {
    const res = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@khtlaptop.vn', password: 'Admin@123456' }),
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.role, 'admin');
    adminToken = res.body.token;
  });

  it('TC13: GET /api/auth/me & PATCH /api/auth/me update profile', async () => {
    const res = await request('/api/auth/me', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({ address: '200 Võ Văn Ngân, TP. Thủ Đức, TP.HCM' }),
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.address, '200 Võ Văn Ngân, TP. Thủ Đức, TP.HCM');
  });

  it('TC14: Cart flow — add, update quantity, reject over-stock (SCRUM-12, SCRUM-13)', async () => {
    const add = await request('/api/cart/items', {
      method: 'POST',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({ productId: 1, quantity: 1 }),
    });
    assert.equal(add.status, 201);
    assert.equal(add.body.summary.totalQuantity, 1);

    const upd = await request('/api/cart/items/1', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({ quantity: 2 }),
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.body.summary.totalQuantity, 2);

    const overflow = await request('/api/cart/items/1', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({ quantity: 999 }),
    });
    assert.equal(overflow.status, 409);
    assert.equal(overflow.body.error.code, 'OUT_OF_STOCK');
  });

  it('TC15: POST /api/orders deducts stock atomically & honors Idempotency-Key (SCRUM-14, SCRUM-21)', async () => {
    const beforeProd = await request('/api/products/1');
    const stockBefore = beforeProd.body.data.stock;

    const payload = {
      customerName: 'Trần Gia Huy',
      customerPhone: '0988777666',
      shippingAddress: '200 Võ Văn Ngân, TP. Thủ Đức, TP.HCM',
      paymentMethod: 'COD',
      note: 'Giao buổi sáng',
    };

    const first = await request('/api/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${customerToken}`, 'Idempotency-Key': 'idem-test-001' },
      body: JSON.stringify(payload),
    });
    assert.equal(first.status, 201);
    placedOrderId = first.body.data.id;

    // Replay with same Idempotency-Key returns same order without double deduction
    const replay = await request('/api/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${customerToken}`, 'Idempotency-Key': 'idem-test-001' },
      body: JSON.stringify(payload),
    });
    assert.equal(replay.status, 201);
    assert.equal(replay.body.data.orderCode, first.body.data.orderCode);

    // Different payload with reused key fails with 422
    const mismatch = await request('/api/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${customerToken}`, 'Idempotency-Key': 'idem-test-001' },
      body: JSON.stringify({ ...payload, note: 'Khác nội dung' }),
    });
    assert.equal(mismatch.status, 422);
    assert.equal(mismatch.body.error.code, 'IDEMPOTENCY_KEY_REUSED');

    const afterProd = await request('/api/products/1');
    assert.equal(afterProd.body.data.stock, stockBefore - 2);
  });

  it('TC16: PATCH /api/orders/:id/cancel cancels PENDING order and restores stock', async () => {
    const beforeProd = await request('/api/products/1');
    const stockBefore = beforeProd.body.data.stock;

    const cancel = await request(`/api/orders/${placedOrderId}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(cancel.status, 200);
    assert.equal(cancel.body.data.status, 'CANCELLED');

    const afterProd = await request('/api/products/1');
    assert.equal(afterProd.body.data.stock, stockBefore + 2);
  });

  it('TC17: RBAC rejects customer access to /api/admin/stats with 403', async () => {
    const res = await request('/api/admin/stats', {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'FORBIDDEN');
  });

  it('TC18: Admin can view dashboard statistics (SCRUM-17)', async () => {
    const res = await request('/api/admin/stats', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.totalProducts, 16);
    assert.ok(res.body.data.totalRevenue > 0);
  });

  it('TC19: Admin CRUD products — create, update, delete (SCRUM-17, SCRUM-19)', async () => {
    const created = await request('/api/admin/products', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'Lenovo ThinkBook 14 G6 Test',
        brand: 'Lenovo',
        categoryId: 2,
        price: 17990000,
        stock: 8,
        cpu: 'Intel Core i5-13420H',
        ram: '16GB DDR5',
        storage: '512GB SSD',
      }),
    });
    assert.equal(created.status, 201);
    createdProductId = created.body.data.id;

    const updated = await request(`/api/admin/products/${createdProductId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ price: 16990000, stock: 12 }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.price, 16990000);
    assert.equal(updated.body.data.stock, 12);

    const deleted = await request(`/api/admin/products/${createdProductId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(deleted.status, 204);
  });

  it('TC20: Admin can update order status (SCRUM-17, SCRUM-21)', async () => {
    const orders = await request('/api/admin/orders', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(orders.status, 200);
    const target = orders.body.data.find((o) => o.status === 'CONFIRMED');
    assert.ok(target);

    const res = await request(`/api/admin/orders/${target.id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'SHIPPING' }),
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'SHIPPING');
  });
});
