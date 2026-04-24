import { pool } from '../db/pool.js';
import type { Product } from '../types/index.js';

export async function searchProducts(search?: string): Promise<Product[]> {
  const result = await pool.query<Product>(
    `
      SELECT
        id_produto AS "id",
        cod_produto AS "code",
        desc_produto AS "description",
        NULLIF(cod_barra, '') AS "barcode",
        NULLIF(referencia, '') AS "reference",
        COALESCE(preco_venda, 0)::numeric AS "unitPrice",
        COALESCE(estoque, 0)::numeric AS "stock"
      FROM est_produto
      WHERE COALESCE(inativo, 'N') <> 'S'
        AND (
          $1::text IS NULL
          OR desc_produto ILIKE '%' || $1 || '%'
          OR cod_barra ILIKE '%' || $1 || '%'
          OR referencia ILIKE '%' || $1 || '%'
        )
      ORDER BY desc_produto
      LIMIT 40
    `,
    [search ?? null]
  );

  return result.rows;
}
