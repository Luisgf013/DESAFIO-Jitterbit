# Desafio Jitterbit - API de Pedidos

API REST em Node.js (JavaScript) para criação, leitura, atualização e remoção de pedidos, com persistência em SQLite.

## Como executar

```bash
node src/server.js
```

Servidor padrão: `http://localhost:3000`

## Endpoints

- `POST /order` - Criar pedido
- `GET /order/:orderId` - Buscar pedido por número
- `GET /order/list` - Listar todos os pedidos
- `PUT /order/:orderId` - Atualizar pedido
- `DELETE /order/:orderId` - Deletar pedido

## JSON de entrada (`POST /order`)

```json
{
  "numeroPedido": "v10089015vdb-01",
  "valorTotal": 10000,
  "dataCriacao": "2023-07-19T12:24:11.5299601+00:00",
  "items": [
    {
      "idItem": "2434",
      "quantidadeItem": 1,
      "valorItem": 1000
    }
  ]
}
```

## JSON transformado e salvo no banco

```json
{
  "orderId": "v10089015vdb-01",
  "value": 10000,
  "creationDate": "2023-07-19T12:24:11.529Z",
  "items": [
    {
      "productId": 2434,
      "quantity": 1,
      "price": 1000
    }
  ]
}
```

## Estrutura do banco SQLite

### Tabela `Order`
- `orderId`
- `value`
- `creationDate`

### Tabela `Items`
- `orderId`
- `productId`
- `quantity`
- `price`

## Testes

```bash
node --test
```
