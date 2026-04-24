import { pool } from '../db/pool.js';

export type Vendor = {
  id: number;
  code: number | null;
  name: string;
  active: string | null;
};

export async function searchVendors(search?: string): Promise<Vendor[]> {
  const result = await pool.query<Vendor>(
    `
      SELECT
        id_pessoa AS "id",
        cod_pessoa AS "code",
        COALESCE(NULLIF(fantasia, ''), razao_social) AS "name",
        sit AS "active"
      FROM pes_pessoa
      WHERE tipo = 'U'
        AND sit = 'A'
        AND COALESCE(fun_vendedor, 'N') = 'S'
        AND (
          $1::text IS NULL
          OR COALESCE(NULLIF(fantasia, ''), razao_social) ILIKE '%' || $1 || '%'
          OR CAST(id_pessoa AS text) ILIKE '%' || $1 || '%'
          OR CAST(cod_pessoa AS text) ILIKE '%' || $1 || '%'
        )
      ORDER BY COALESCE(NULLIF(fantasia, ''), razao_social)
      LIMIT 50
    `,
    [search ?? null]
  );

  return result.rows;
}
