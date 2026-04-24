import Fastify from 'fastify';
import cors from '@fastify/cors';
import { customersRoute } from './routes/customers-route.js';
import { healthRoute } from './routes/health-route.js';
import { productsRoute } from './routes/products-route.js';
import { salesRoute } from './routes/sales-route.js';
import { vendorsRoute } from './routes/vendors-route.js';

export function buildApp() {
  const app = Fastify({
    logger: true
  });

  app.register(cors, {
    origin: true
  });

  app.register(healthRoute, { prefix: '/api' });
  app.register(customersRoute, { prefix: '/api' });
  app.register(productsRoute, { prefix: '/api' });
  app.register(salesRoute, { prefix: '/api' });
  app.register(vendorsRoute, { prefix: '/api' });

  return app;
}
