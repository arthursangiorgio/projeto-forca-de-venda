import { pool } from '../db/pool.js';
import type { PaymentMethod } from '../types/index.js';

export async function listPaymentMethods(): Promise<PaymentMethod[]> {
  const result = await pool.query<PaymentMethod>(
    `
      SELECT
        id_forma AS "id",
        cod_forma AS "code",
        desc_forma AS "description",
        ativar AS "active"
      FROM cad_forma_pagamento
      ORDER BY desc_forma
    `
  );

  return result.rows;
}

export async function getSalePayments(saleId: number) {
  const totalResult = await pool.query(
    `
      SELECT
        pag.*,
        fp.desc_forma
      FROM bal_total_pagamento pag
      LEFT JOIN cad_forma_pagamento fp ON fp.id_forma = pag.id_tipo_pagamento
      WHERE pag.id_dav_pre_venda = $1
      ORDER BY pag.id DESC
    `,
    [saleId]
  );

  return {
    totals: totalResult.rows,
    entries: totalResult.rows
  };
}
