import type { FastifyInstance } from 'fastify';
import { searchProducts } from '../services/products-service.js';

export async function productsRoute(app: FastifyInstance) {
  app.get<{ Querystring: { search?: string } }>('/products', async (request) => {
    return {
      items: await searchProducts(request.query.search)
    };
  });
}
