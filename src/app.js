const path = require('node:path');
const express = require('express');
const { createAuthMiddleware } = require('./middleware/auth');
const { createAuthRouter } = require('./routes/auth');
const { createProductsRouter } = require('./routes/products');
const { createCartRouter } = require('./routes/cart');
const { createOrdersRouter } = require('./routes/orders');
const { createAdminRouter } = require('./routes/admin');
const { createDocsRouter } = require('./routes/docs');
const { errorMiddleware, AppError } = require('./utils/errors');

function createApp(db) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const auth = createAuthMiddleware(db);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'kht-laptop-store',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', createAuthRouter(db, auth));
  app.use('/api/products', createProductsRouter(db, auth));
  app.use('/api/cart', createCartRouter(db, auth));
  app.use('/api/orders', createOrdersRouter(db, auth));
  app.use('/api/admin', createAdminRouter(db, auth));
  app.use('/api/docs', createDocsRouter());

  app.use('/api', (_req, _res, next) => {
    next(new AppError(404, 'ENDPOINT_NOT_FOUND', 'Không tìm thấy endpoint API yêu cầu'));
  });

  const publicDir = path.join(__dirname, '..', 'public');
  app.use(express.static(publicDir, { dotfiles: 'allow' }));

  app.get('/favicon.ico', (_req, res) => res.status(204).end());

  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'), { dotfiles: 'allow' });
  });

  app.use(errorMiddleware);
  return app;
}

module.exports = { createApp };
