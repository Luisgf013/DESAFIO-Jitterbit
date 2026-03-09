const { createServer } = require('node:http');
const { createDatabase } = require('./db');
const { createApp } = require('./app');

const db = createDatabase(process.env.DB_FILE || 'orders.db');
const app = createApp(db);
const port = process.env.PORT || 3000;

createServer(app).listen(port, () => {
  console.log(`API de pedidos executando em http://localhost:${port}`);
});
