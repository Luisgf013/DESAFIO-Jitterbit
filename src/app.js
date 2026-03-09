const { URL } = require('node:url');

function createApp(db) {
  const insertOrderStmt = db.prepare('INSERT INTO "Order" (orderId, value, creationDate) VALUES (?, ?, ?)');
  const insertItemStmt = db.prepare('INSERT INTO Items (orderId, productId, quantity, price) VALUES (?, ?, ?, ?)');
  const getOrderStmt = db.prepare('SELECT orderId, value, creationDate FROM "Order" WHERE orderId = ?');
  const getItemsStmt = db.prepare('SELECT productId, quantity, price FROM Items WHERE orderId = ?');
  const listOrdersStmt = db.prepare('SELECT orderId, value, creationDate FROM "Order" ORDER BY creationDate DESC');
  const deleteItemsStmt = db.prepare('DELETE FROM Items WHERE orderId = ?');
  const updateOrderStmt = db.prepare('UPDATE "Order" SET value = ?, creationDate = ? WHERE orderId = ?');
  const deleteOrderStmt = db.prepare('DELETE FROM "Order" WHERE orderId = ?');

  function sendJson(res, status, payload) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(payload));
  }

  async function parseBody(req) {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString('utf8');
    if (!raw) return {};
    try {
      return JSON.parse(raw);
    } catch {
      const err = new Error('JSON inválido no corpo da requisição.');
      err.status = 400;
      throw err;
    }
  }

  function mapInputToOrder(input) {
    const orderId = input.numeroPedido;
    const value = input.valorTotal;
    const creationDate = input.dataCriacao;
    const items = input.items;

    if (!orderId || typeof orderId !== 'string') {
      throwValidation('Campo "numeroPedido" é obrigatório e deve ser string.');
    }
    if (typeof value !== 'number' || Number.isNaN(value) || value < 0) {
      throwValidation('Campo "valorTotal" é obrigatório e deve ser número não negativo.');
    }
    const parsedDate = new Date(creationDate);
    if (!creationDate || Number.isNaN(parsedDate.getTime())) {
      throwValidation('Campo "dataCriacao" é obrigatório e deve ser data válida (ISO-8601).');
    }
    if (!Array.isArray(items) || items.length === 0) {
      throwValidation('Campo "items" é obrigatório e deve possuir ao menos um item.');
    }

    const mappedItems = items.map((item, index) => {
      const productId = Number(item.idItem);
      if (!Number.isInteger(productId) || productId <= 0) {
        throwValidation(`items[${index}].idItem deve ser inteiro positivo.`);
      }
      if (!Number.isInteger(item.quantidadeItem) || item.quantidadeItem <= 0) {
        throwValidation(`items[${index}].quantidadeItem deve ser inteiro positivo.`);
      }
      if (typeof item.valorItem !== 'number' || item.valorItem < 0) {
        throwValidation(`items[${index}].valorItem deve ser número não negativo.`);
      }

      return {
        productId,
        quantity: item.quantidadeItem,
        price: item.valorItem,
      };
    });

    return {
      orderId,
      value,
      creationDate: parsedDate.toISOString(),
      items: mappedItems,
    };
  }

  function throwValidation(message) {
    const err = new Error(message);
    err.status = 400;
    throw err;
  }

  function buildOrder(orderRow) {
    if (!orderRow) return null;
    return {
      orderId: orderRow.orderId,
      value: orderRow.value,
      creationDate: orderRow.creationDate,
      items: getItemsStmt.all(orderRow.orderId),
    };
  }

  function runTransaction(work) {
    db.exec('BEGIN');
    try {
      work();
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return async function handler(req, res) {
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname;

      if (req.method === 'POST' && path === '/order') {
        const body = await parseBody(req);
        const mapped = mapInputToOrder(body);

        try {
          runTransaction(() => {
            insertOrderStmt.run(mapped.orderId, mapped.value, mapped.creationDate);
            for (const item of mapped.items) {
              insertItemStmt.run(mapped.orderId, item.productId, item.quantity, item.price);
            }
          });
        } catch (error) {
          if (String(error.message).includes('UNIQUE constraint failed')) {
            return sendJson(res, 409, { error: 'Pedido já existe para este numeroPedido.' });
          }
          throw error;
        }

        return sendJson(res, 201, mapped);
      }

      if (req.method === 'GET' && path === '/order/list') {
        const orders = listOrdersStmt.all().map((row) => buildOrder(row));
        return sendJson(res, 200, orders);
      }

      const orderMatch = path.match(/^\/order\/([^/]+)$/);
      if (orderMatch) {
        const orderId = decodeURIComponent(orderMatch[1]);

        if (req.method === 'GET') {
          const order = buildOrder(getOrderStmt.get(orderId));
          if (!order) return sendJson(res, 404, { error: 'Pedido não encontrado.' });
          return sendJson(res, 200, order);
        }

        if (req.method === 'PUT') {
          const body = await parseBody(req);
          const mapped = mapInputToOrder({ ...body, numeroPedido: orderId });

          const exists = getOrderStmt.get(orderId);
          if (!exists) return sendJson(res, 404, { error: 'Pedido não encontrado.' });

          runTransaction(() => {
            updateOrderStmt.run(mapped.value, mapped.creationDate, mapped.orderId);
            deleteItemsStmt.run(mapped.orderId);
            for (const item of mapped.items) {
              insertItemStmt.run(mapped.orderId, item.productId, item.quantity, item.price);
            }
          });

          return sendJson(res, 200, mapped);
        }

        if (req.method === 'DELETE') {
          const result = deleteOrderStmt.run(orderId);
          if (result.changes === 0) return sendJson(res, 404, { error: 'Pedido não encontrado.' });
          return sendJson(res, 204, {});
        }
      }

      return sendJson(res, 404, { error: 'Rota não encontrada.' });
    } catch (error) {
      const status = error.status || 500;
      return sendJson(res, status, { error: error.message || 'Erro interno no servidor.' });
    }
  };
}

module.exports = { createApp };
