import type { FastifyInstance } from 'fastify';
import { searchCustomers } from '../services/customers-service.js';

export async function customersRoute(app: FastifyInstance) {
  app.get<{ Querystring: { search?: string } }>('/customers', async (request) => {
    return {
      items: await searchCustomers(request.query.search)
    };
  });
}
