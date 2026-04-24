import type { FastifyInstance } from 'fastify';
import { searchVendors } from '../services/vendors-service.js';

export async function vendorsRoute(app: FastifyInstance) {
  app.get<{ Querystring: { search?: string } }>('/vendors', async (request) => {
    return {
      items: await searchVendors(request.query.search)
    };
  });
}
