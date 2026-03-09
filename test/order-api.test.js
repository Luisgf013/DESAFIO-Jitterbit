const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { createDatabase } = require('../src/db');
const { createApp } = require('../src/app');

function samplePayload() {
  return {
    numeroPedido: 'v10089015vdb-01',
    valorTotal: 10000,
    dataCriacao: '2023-07-19T12:24:11.5299601+00:00',
    items: [{ idItem: '2434', quantidadeItem: 1, valorItem: 1000 }],
  };
}

test('CRUD completo de pedidos', async () => {
  const db = createDatabase(':memory:');
  const server = createServer(createApp(db));
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  const createRes = await fetch(`${base}/order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(samplePayload()),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.equal(created.orderId, 'v10089015vdb-01');
  assert.equal(created.items[0].productId, 2434);

  const getRes = await fetch(`${base}/order/v10089015vdb-01`);
  assert.equal(getRes.status, 200);
  const got = await getRes.json();
  assert.equal(got.value, 10000);

  const updatePayload = {
    valorTotal: 5000,
    dataCriacao: '2024-01-01T10:00:00.000Z',
    items: [{ idItem: '888', quantidadeItem: 3, valorItem: 200 }],
  };
  const putRes = await fetch(`${base}/order/v10089015vdb-01`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updatePayload),
  });
  assert.equal(putRes.status, 200);
  const updated = await putRes.json();
  assert.equal(updated.value, 5000);
  assert.equal(updated.items[0].productId, 888);

  const listRes = await fetch(`${base}/order/list`);
  assert.equal(listRes.status, 200);
  const list = await listRes.json();
  assert.equal(list.length, 1);

  const deleteRes = await fetch(`${base}/order/v10089015vdb-01`, { method: 'DELETE' });
  assert.equal(deleteRes.status, 204);

  const notFoundRes = await fetch(`${base}/order/v10089015vdb-01`);
  assert.equal(notFoundRes.status, 404);

  await new Promise((resolve) => server.close(resolve));
});
