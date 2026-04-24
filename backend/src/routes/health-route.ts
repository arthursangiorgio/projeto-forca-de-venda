import type { FastifyInstance } from 'fastify';
import { pool } from '../db/pool.js';

export async function healthRoute(app: FastifyInstance) {
  app.get('/health', async () => {
    const dbCheck = await pool.query('SELECT 1');

    return {
      status: 'ok',
      database: dbCheck.rowCount === 1 ? 'connected' : 'unknown'
    };
  });
}
