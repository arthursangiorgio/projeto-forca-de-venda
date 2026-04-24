import { randomUUID } from 'node:crypto';
import { pool } from '../db/pool.js';
import type { SaleDetails, SaleHeader, SaleItem, SalePaymentEntry, SalePaymentSummary } from '../types/index.js';
import type { PoolClient } from 'pg';

type CreateSaleItemInput = {
  productId: number;
  quantity: number;
  unitPrice?: number;
};

type CreateSaleInput = {
  customerId: number;
  vendorId: number;
  companyId?: number | null;
  notes?: string | null;
  items: CreateSaleItemInput[];
};

type CloseSalePaymentInput = {
  paymentMethodId: number;
  amount: number;
  discount?: number;
  installments?: number;
};

type CloseSaleInput = {
  payments: CloseSalePaymentInput[];
  status?: string;
};

type AddSaleItemInput = {
  productId: number;
  quantity: number;
  unitPrice?: number;
};

type UpdateSaleItemInput = {
  quantity: number;
  unitPrice: number;
};

type ListSalesFilters = {
  status?: string;
  customer?: string;
  dateFrom?: string;
  dateTo?: string;
};

function onlyDigits(value: string | null | undefined) {
  return (value ?? '').replace(/\D/g, '');
}

function normalizeCustomerDocument(value: string | null | undefined) {
  const digits = onlyDigits(value);
  return digits ? digits.slice(0, 14) : null;
}

function normalizePhone(value: string | null | undefined) {
  const digits = onlyDigits(value);
  return digits ? digits.slice(0, 20) : null;
}

export async function listOpenSales(filters: ListSalesFilters = {}): Promise<SaleHeader[]> {
  const result = await pool.query<SaleHeader>(
    `
      SELECT
        cab.id AS "id",
        cab.id_pessoa AS "customerId",
        COALESCE(NULLIF(pes.fantasia, ''), pes.razao_social, cab.nome_destinatario) AS "customerName",
        COALESCE(NULLIF(pes.cpf, ''), cab.cpf_cnpj_destinatario) AS "customerDocument",
        cab.data_pv::text AS "createdAt",
        cab.hora_pv AS "createdTime",
        cab.situacao AS "status",
        COALESCE(COUNT(det.id), 0)::int AS "totalItems",
        COALESCE(cab.valor, 0)::numeric AS "totalAmount",
        COALESCE(cab.subtotal, 0)::numeric AS "subtotalAmount",
        COALESCE(cab.desconto, 0)::numeric AS "discountAmount",
        COALESCE(cab.acrescimo, 0)::numeric AS "increaseAmount",
        COALESCE(cab.troco, 0)::numeric AS "changeAmount"
      FROM bal_pre_venda_cabecalho cab
      LEFT JOIN bal_pre_venda_detalhe det ON det.id_pre_venda_cabecalho = cab.id AND COALESCE(det.cancelado, 'N') <> 'S'
      LEFT JOIN pes_pessoa pes ON pes.id_pessoa = cab.id_pessoa
      WHERE
        ($1::text IS NULL OR cab.situacao = $1)
        AND (
          $2::text IS NULL
          OR COALESCE(NULLIF(pes.fantasia, ''), pes.razao_social, cab.nome_destinatario) ILIKE '%' || $2 || '%'
        )
        AND ($3::date IS NULL OR cab.data_pv >= $3::date)
        AND ($4::date IS NULL OR cab.data_pv <= $4::date)
      GROUP BY cab.id, cab.id_pessoa, pes.fantasia, pes.razao_social, pes.cpf, cab.nome_destinatario, cab.cpf_cnpj_destinatario, cab.data_pv, cab.hora_pv, cab.situacao, cab.valor, cab.subtotal, cab.desconto, cab.acrescimo, cab.troco
      ORDER BY cab.id DESC
      LIMIT 50
    `,
    [filters.status ?? null, filters.customer ?? null, filters.dateFrom ?? null, filters.dateTo ?? null]
  );

  return result.rows;
}

export async function getSaleHeader(saleId: number): Promise<SaleHeader | null> {
  const result = await pool.query<SaleHeader>(
    `
      SELECT
        cab.id AS "id",
        cab.id_pessoa AS "customerId",
        COALESCE(NULLIF(pes.fantasia, ''), pes.razao_social, cab.nome_destinatario) AS "customerName",
        COALESCE(NULLIF(pes.cpf, ''), cab.cpf_cnpj_destinatario) AS "customerDocument",
        cab.data_pv::text AS "createdAt",
        cab.hora_pv AS "createdTime",
        cab.situacao AS "status",
        COALESCE(COUNT(det.id), 0)::int AS "totalItems",
        COALESCE(cab.valor, 0)::numeric AS "totalAmount",
        COALESCE(cab.subtotal, 0)::numeric AS "subtotalAmount",
        COALESCE(cab.desconto, 0)::numeric AS "discountAmount",
        COALESCE(cab.acrescimo, 0)::numeric AS "increaseAmount",
        COALESCE(cab.troco, 0)::numeric AS "changeAmount"
      FROM bal_pre_venda_cabecalho cab
      LEFT JOIN bal_pre_venda_detalhe det ON det.id_pre_venda_cabecalho = cab.id AND COALESCE(det.cancelado, 'N') <> 'S'
      LEFT JOIN pes_pessoa pes ON pes.id_pessoa = cab.id_pessoa
      WHERE cab.id = $1
      GROUP BY cab.id, cab.id_pessoa, pes.fantasia, pes.razao_social, pes.cpf, cab.nome_destinatario, cab.cpf_cnpj_destinatario, cab.data_pv, cab.hora_pv, cab.situacao, cab.valor, cab.subtotal, cab.desconto, cab.acrescimo, cab.troco
    `,
    [saleId]
  );

  return result.rows[0] ?? null;
}

export async function getSaleDetails(saleId: number): Promise<SaleDetails> {
  const [header, items, paymentSummary, paymentEntries] = await Promise.all([
    getSaleHeader(saleId),
    getSaleItems(saleId),
    getSalePaymentSummary(saleId),
    getSalePaymentEntries(saleId)
  ]);

  return {
    header,
    items,
    paymentSummary,
    paymentEntries
  };
}

export async function createSale(input: CreateSaleInput): Promise<SaleDetails> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const customer = await loadCustomer(client, input.customerId);
    if (!customer) {
      throw new Error('Cliente nao encontrado.');
    }

    const customerDocument = normalizeCustomerDocument(customer.document);
    const customerPhone = normalizePhone(customer.phone);

    if (input.items.length === 0) {
      throw new Error('Informe pelo menos um item para criar a pre-venda.');
    }

    const products = await loadProducts(client, input.items.map((item) => item.productId));
    const missingProduct = input.items.find((item) => !products.has(item.productId));
    if (missingProduct) {
      throw new Error(`Produto ${missingProduct.productId} nao encontrado.`);
    }

    const normalizedItems = input.items.map((item, index) => {
      const product = products.get(item.productId)!;
      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unitPrice ?? product.unitPrice);
      const totalPrice = quantity * unitPrice;

      return {
        index,
        quantity,
        unitPrice,
        totalPrice,
        product
      };
    });

    const subtotal = normalizedItems.reduce((sum, item) => sum + item.totalPrice, 0);
    const createdAt = new Date();
    const datePart = createdAt.toISOString().slice(0, 10);
    const timePart = createdAt.toTimeString().slice(0, 8);
    const guid = randomUUID().replace(/-/g, '').toUpperCase();

    const insertedHeader = await client.query<{ id: number }>(
      `
        INSERT INTO bal_pre_venda_cabecalho (
          id_vendedor,
          id_pessoa,
          id_empresa,
          data_pv,
          hora_pv,
          situacao,
          valor,
          nome_destinatario,
          cpf_cnpj_destinatario,
          subtotal,
          desconto,
          acrescimo,
          taxa_acrescimo,
          taxa_desconto,
          id_parceiro,
          idtipopagamento,
          clientetel,
          observacao,
          usa_entrega,
          entregue,
          valor_pago_credito,
          guid,
          condicional,
          troco,
          id_cliente_dependentes
        )
        VALUES (
          $1, $2, $3, $4, $5, 'P', $6, $7, $8, $6, 0, 0, 0, 0, 0, NULL, $9, $10, 'N', 'N', 0, $11, 'N', 0, 0
        )
        RETURNING id
      `,
      [
        input.vendorId,
        input.customerId,
        input.companyId ?? 1,
        datePart,
        timePart,
        subtotal,
        customer.name,
        customerDocument,
        customerPhone,
        input.notes ?? '',
        guid
      ]
    );

    const saleId = insertedHeader.rows[0].id;

    for (const item of normalizedItems) {
      await client.query(
        `
          INSERT INTO bal_pre_venda_detalhe (
            id_pre_venda_cabecalho,
            id_produto,
            cod_produto,
            item,
            quantidade,
            valor_unitario,
            valor_total,
            cancelado,
            gtin_produto,
            nome_produto,
            unidade_produto,
            desconto,
            acrescimo,
            quant_entregue,
            saldo_restante,
            cod_referencia,
            devolucao,
            guid,
            condicional,
            valor_unitario_rateio,
            marca
          )
          VALUES (
            $1, $2, $3, $4, $5, $6, $7, 'N', $8, $9, NULL, 0, 0, $5, 0, $10, 'N', $11, 'N', $6, NULL
          )
        `,
        [
          saleId,
          item.product.id,
          item.product.code,
          item.index + 1,
          item.quantity,
          item.unitPrice,
          item.totalPrice,
          item.product.barcode,
          item.product.description,
          item.product.reference,
          randomUUID().replace(/-/g, '').toUpperCase()
        ]
      );
    }

    await client.query(
      `
        UPDATE bal_pre_venda_cabecalho
        SET numero_pv = id::text
        WHERE id = $1
      `,
      [saleId]
    );

    await client.query('COMMIT');
    return await getSaleDetails(saleId);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function closeSale(saleId: number, input: CloseSaleInput): Promise<SaleDetails> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const header = await loadSaleHeaderRow(client, saleId);
    if (!header) {
      throw new Error('Pre-venda nao encontrada.');
    }

    if (input.payments.length === 0) {
      throw new Error('Informe pelo menos um pagamento para fechar a venda.');
    }

    const paymentMethods = await loadPaymentMethods(client, input.payments.map((payment) => payment.paymentMethodId));
    const missingMethod = input.payments.find((payment) => !paymentMethods.has(payment.paymentMethodId));
    if (missingMethod) {
      throw new Error(`Forma de pagamento ${missingMethod.paymentMethodId} nao encontrada.`);
    }

    await client.query('DELETE FROM bal_total_pagamento WHERE id_dav_pre_venda = $1', [saleId]);

    let paidAmount = 0;
    let totalDiscount = 0;

    for (const [index, payment] of input.payments.entries()) {
      paidAmount += Number(payment.amount);
      totalDiscount += Number(payment.discount ?? 0);

      await client.query(
        `
          INSERT INTO bal_total_pagamento (
            id_dav_pre_venda,
            id_tipo_pagamento,
            valor,
            quant_parcelas,
            indice,
            tipo,
            desconto
          )
          VALUES ($1, $2, $3, $4, $5, 'P', $6)
        `,
        [
          saleId,
          payment.paymentMethodId,
          payment.amount,
          payment.installments ?? 0,
          index + 1,
          payment.discount ?? 0
        ]
      );
    }

    const saleTotal = Number(header.valor ?? 0);
    const changeAmount = Math.max(paidAmount - saleTotal, 0);
    const normalizedPaid = Math.min(paidAmount, saleTotal);
    const status = input.status ?? (normalizedPaid >= saleTotal ? 'E' : 'P');

    await client.query(
      `
        UPDATE bal_pre_venda_cabecalho
        SET
          situacao = $2,
          idtipopagamento = $3,
          troco = $4
        WHERE id = $1
      `,
      [saleId, status, input.payments[0].paymentMethodId, changeAmount]
    );

    await recalculateSaleTotals(client, saleId, totalDiscount);

    await client.query('COMMIT');
    return await getSaleDetails(saleId);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function addSaleItem(saleId: number, input: AddSaleItemInput): Promise<SaleDetails> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const saleHeader = await loadSaleHeaderRow(client, saleId);
    if (!saleHeader) {
      throw new Error('Pre-venda nao encontrada.');
    }

    const product = (await loadProducts(client, [input.productId])).get(input.productId);
    if (!product) {
      throw new Error('Produto nao encontrado.');
    }

    const itemResult = await client.query<{ nextItem: number }>(
      `
        SELECT COALESCE(MAX(item), 0) + 1 AS "nextItem"
        FROM bal_pre_venda_detalhe
        WHERE id_pre_venda_cabecalho = $1
      `,
      [saleId]
    );

    const quantity = Number(input.quantity);
    const unitPrice = Number(input.unitPrice ?? product.unitPrice);
    const totalPrice = quantity * unitPrice;

    await client.query(
      `
        INSERT INTO bal_pre_venda_detalhe (
          id_pre_venda_cabecalho,
          id_produto,
          cod_produto,
          item,
          quantidade,
          valor_unitario,
          valor_total,
          cancelado,
          gtin_produto,
          nome_produto,
          unidade_produto,
          desconto,
          acrescimo,
          quant_entregue,
          saldo_restante,
          cod_referencia,
          devolucao,
          guid,
          condicional,
          valor_unitario_rateio,
          marca
        )
        VALUES (
          $1, $2, $3, $4, $5, $6, $7, 'N', $8, $9, NULL, 0, 0, $5, 0, $10, 'N', $11, 'N', $6, NULL
        )
      `,
      [
        saleId,
        product.id,
        product.code,
        itemResult.rows[0].nextItem,
        quantity,
        unitPrice,
        totalPrice,
        product.barcode,
        product.description,
        product.reference,
        randomUUID().replace(/-/g, '').toUpperCase()
      ]
    );

    await recalculateSaleTotals(client, saleId);
    await client.query('COMMIT');
    return await getSaleDetails(saleId);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function cancelSaleItem(saleId: number, itemId: number): Promise<SaleDetails> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const result = await client.query(
      `
        UPDATE bal_pre_venda_detalhe
        SET cancelado = 'S'
        WHERE id = $1
          AND id_pre_venda_cabecalho = $2
      `,
      [itemId, saleId]
    );

    if (result.rowCount === 0) {
      throw new Error('Item nao encontrado para esta pre-venda.');
    }

    await recalculateSaleTotals(client, saleId);
    await client.query('COMMIT');
    return await getSaleDetails(saleId);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function updateSaleItem(saleId: number, itemId: number, input: UpdateSaleItemInput): Promise<SaleDetails> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const quantity = Number(input.quantity);
    const unitPrice = Number(input.unitPrice);
    const totalPrice = quantity * unitPrice;

    const result = await client.query(
      `
        UPDATE bal_pre_venda_detalhe
        SET
          quantidade = $3,
          valor_unitario = $4,
          valor_total = $5,
          valor_unitario_rateio = $4
        WHERE id = $1
          AND id_pre_venda_cabecalho = $2
          AND COALESCE(cancelado, 'N') <> 'S'
      `,
      [itemId, saleId, quantity, unitPrice, totalPrice]
    );

    if (result.rowCount === 0) {
      throw new Error('Item nao encontrado para atualizacao.');
    }

    await recalculateSaleTotals(client, saleId);
    await client.query('COMMIT');
    return await getSaleDetails(saleId);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function loadCustomer(client: PoolClient, customerId: number) {
  const result = await client.query<{ id: number; name: string; document: string | null; phone: string | null }>(
    `
      SELECT
        id_pessoa AS "id",
        COALESCE(NULLIF(fantasia, ''), razao_social) AS "name",
        NULLIF(cpf, '') AS "document",
        COALESCE(NULLIF(celular, ''), NULLIF(fone1, '')) AS "phone"
      FROM pes_pessoa
      WHERE id_pessoa = $1
    `,
    [customerId]
  );

  return result.rows[0] ?? null;
}

async function loadProducts(client: PoolClient, productIds: number[]) {
  const result = await client.query<{
    id: number;
    code: number | null;
    description: string;
    barcode: string | null;
    reference: string | null;
    unitPrice: number;
  }>(
    `
      SELECT
        id_produto AS "id",
        cod_produto AS "code",
        desc_produto AS "description",
        NULLIF(cod_barra, '') AS "barcode",
        NULLIF(referencia, '') AS "reference",
        COALESCE(preco_venda, 0)::numeric AS "unitPrice"
      FROM est_produto
      WHERE id_produto = ANY($1::int[])
    `,
    [productIds]
  );

  return new Map(result.rows.map((row) => [row.id, row]));
}

async function loadPaymentMethods(client: PoolClient, paymentMethodIds: number[]) {
  const result = await client.query<{ id: number }>(
    `
      SELECT id_forma AS "id"
      FROM cad_forma_pagamento
      WHERE id_forma = ANY($1::int[])
    `,
    [paymentMethodIds]
  );

  return new Map(result.rows.map((row) => [row.id, row]));
}

async function loadSaleHeaderRow(client: PoolClient, saleId: number) {
  const result = await client.query<{ valor: number | null; acrescimo: number | null; desconto: number | null }>(
    `
      SELECT valor, acrescimo, desconto
      FROM bal_pre_venda_cabecalho
      WHERE id = $1
    `,
    [saleId]
  );

  return result.rows[0] ?? null;
}

async function recalculateSaleTotals(client: PoolClient, saleId: number, paymentDiscountOverride?: number) {
  const itemsResult = await client.query<{
    subtotal: number | null;
    totalDiscount: number | null;
    totalIncrease: number | null;
  }>(
    `
      SELECT
        COALESCE(SUM(valor_total), 0)::numeric AS "subtotal",
        COALESCE(SUM(desconto), 0)::numeric AS "totalDiscount",
        COALESCE(SUM(acrescimo), 0)::numeric AS "totalIncrease"
      FROM bal_pre_venda_detalhe
      WHERE id_pre_venda_cabecalho = $1
        AND COALESCE(cancelado, 'N') <> 'S'
    `,
    [saleId]
  );

  const header = await loadSaleHeaderRow(client, saleId);
  if (!header) {
    throw new Error('Pre-venda nao encontrada.');
  }

  const subtotal = Number(itemsResult.rows[0]?.subtotal ?? 0);
  const itemDiscount = Number(itemsResult.rows[0]?.totalDiscount ?? 0);
  const itemIncrease = Number(itemsResult.rows[0]?.totalIncrease ?? 0);
  const paymentDiscount =
    paymentDiscountOverride ??
    (
      await client.query<{ total: number | null }>(
        `
          SELECT COALESCE(SUM(desconto), 0)::numeric AS "total"
          FROM bal_total_pagamento
          WHERE id_dav_pre_venda = $1
        `,
        [saleId]
      )
    ).rows[0].total ??
    0;

  const totalDiscount = itemDiscount + Number(paymentDiscount);
  const totalIncrease = itemIncrease + Number(header.acrescimo ?? 0);
  const totalValue = Math.max(subtotal - totalDiscount + totalIncrease, 0);

  await client.query(
    `
      UPDATE bal_pre_venda_cabecalho
      SET
        subtotal = $2,
        desconto = $3,
        acrescimo = $4,
        valor = $5
      WHERE id = $1
    `,
    [saleId, subtotal, totalDiscount, totalIncrease, totalValue]
  );
}

async function getSalePaymentSummary(saleId: number): Promise<SalePaymentSummary> {
  const result = await pool.query<SalePaymentSummary>(
    `
      SELECT
        COALESCE(SUM(pag.valor), 0)::numeric AS "paidAmount",
        COALESCE(MAX(cab.troco), 0)::numeric AS "changeAmount",
        GREATEST(COALESCE(MAX(cab.valor), 0) - COALESCE(SUM(pag.valor), 0), 0)::numeric AS "pendingAmount",
        COALESCE(SUM(pag.desconto), 0)::numeric AS "discountAmount"
      FROM bal_pre_venda_cabecalho cab
      LEFT JOIN bal_total_pagamento pag ON pag.id_dav_pre_venda = cab.id
      WHERE cab.id = $1
    `,
    [saleId]
  );

  return (
    result.rows[0] ?? {
      paidAmount: 0,
      changeAmount: 0,
      pendingAmount: 0,
      discountAmount: 0
    }
  );
}

async function getSalePaymentEntries(saleId: number): Promise<SalePaymentEntry[]> {
  const result = await pool.query<SalePaymentEntry>(
    `
      SELECT
        pag.id AS "id",
        pag.id_tipo_pagamento AS "paymentMethodId",
        fp.desc_forma AS "paymentMethodDescription",
        COALESCE(pag.valor, 0)::numeric AS "amount",
        cab.data_pv::text AS "createdAt"
      FROM bal_total_pagamento pag
      LEFT JOIN cad_forma_pagamento fp ON fp.id_forma = pag.id_tipo_pagamento
      LEFT JOIN bal_pre_venda_cabecalho cab ON cab.id = pag.id_dav_pre_venda
      WHERE pag.id_dav_pre_venda = $1
      ORDER BY pag.id DESC
    `,
    [saleId]
  );

  return result.rows;
}

export async function getSaleItems(saleId: number): Promise<SaleItem[]> {
  const result = await pool.query<SaleItem>(
    `
      SELECT
        det.id AS "id",
        det.id_pre_venda_cabecalho AS "saleId",
        det.id_produto AS "productId",
        COALESCE(NULLIF(det.nome_produto, ''), 'Produto sem descricao') AS "productDescription",
        COALESCE(det.quantidade, 0)::numeric AS "quantity",
        COALESCE(det.valor_unitario, 0)::numeric AS "unitPrice",
        COALESCE(det.valor_total, 0)::numeric AS "totalPrice"
      FROM bal_pre_venda_detalhe det
      WHERE det.id_pre_venda_cabecalho = $1
        AND COALESCE(det.cancelado, 'N') <> 'S'
      ORDER BY det.item, det.id
    `,
    [saleId]
  );

  return result.rows;
}
