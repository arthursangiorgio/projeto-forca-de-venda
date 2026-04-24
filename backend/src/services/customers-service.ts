import { pool } from '../db/pool.js';
import type { Customer } from '../types/index.js';

export async function searchCustomers(search?: string): Promise<Customer[]> {
  const result = await pool.query<Customer>(
    `
      SELECT
        id_pessoa AS "id",
        COALESCE(NULLIF(fantasia, ''), razao_social) AS "name",
        NULLIF(cpf, '') AS "document",
        COALESCE(NULLIF(celular, ''), NULLIF(fone1, '')) AS "phone"
      FROM pes_pessoa
      WHERE ($1::text IS NULL OR COALESCE(NULLIF(fantasia, ''), razao_social) ILIKE '%' || $1 || '%')
      ORDER BY COALESCE(NULLIF(fantasia, ''), razao_social)
      LIMIT 30
    `,
    [search ?? null]
  );

  return result.rows;
}
