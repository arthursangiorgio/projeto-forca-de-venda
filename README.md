# Forca de Venda

Projeto full stack com:

- `backend/`: API em Node.js + TypeScript + Fastify + PostgreSQL
- `frontend/`: interface em React + TypeScript + Vite

## Banco de dados configurado

- Servidor: `localhost`
- Porta: `5432`
- Banco: `sincdata`
- Usuario: `brajan`
- Senha: `orple`

## Tabelas iniciais consideradas

- `bal_pre_venda_cabecalho`
- `bal_pre_venda_detalhe`
- `pes_pessoa`
- `cad_forma_pagamento`
- `bal_total_pagamento`
- `est_produto`

## Endpoints iniciais da API

- `GET /api/health`
- `GET /api/sales`
- `GET /api/sales/:saleId`
- `GET /api/sales/:saleId/items`
- `GET /api/sales/:saleId/payments`
- `GET /api/customers?search=nome`
- `GET /api/products?search=produto`
- `GET /api/payment-methods`

## Observacoes

- O banco `sincdata` foi inspecionado para alinhar as queries com os nomes reais das colunas.
- A tabela `lancamento` nao foi encontrada no schema `public`, entao os pagamentos estao sendo lidos a partir de `bal_total_pagamento`.

## Como rodar

### Backend

1. Copie `backend/.env.example` para `backend/.env`.
2. Instale as dependencias com `npm install`.
3. Rode `npm run dev`.

### Frontend

1. Entre na pasta `frontend`.
2. Instale as dependencias com `npm install`.
3. Rode `npm run dev`.
