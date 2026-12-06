const { createDatabase } = require('./db/database');
const { seedDatabase } = require('./db/seed');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT || 3000);
const db = createDatabase();
seedDatabase(db);

const app = createApp(db);
const server = app.listen(PORT, () => {
  console.log(`KHT Laptop Store đang chạy tại: http://localhost:${PORT}`);
  console.log(`Tài liệu OpenAPI JSON:          http://localhost:${PORT}/api/docs/openapi.json`);
});

process.on('SIGINT', () => {
  server.close(() => {
    db.close();
    process.exit(0);
  });
});
