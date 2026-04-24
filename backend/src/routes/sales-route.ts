import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { addSaleItem, cancelSaleItem, closeSale, createSale, getSaleDetails, getSaleItems, listOpenSales, updateSaleItem } from '../services/sales-service.js';
import { getSalePayments, listPaymentMethods } from '../services/payments-service.js';

const createSaleSchema = z.object({
  customerId: z.coerce.number().int(),
  vendorId: z.coerce.number().int(),
  companyId: z.coerce.number().int().optional(),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int(),
        quantity: z.coerce.number().positive(),
        unitPrice: z.coerce.number().positive().optional()
      })
    )
    .min(1)
});

const closeSaleSchema = z.object({
  status: z.string().max(1).optional(),
  payments: z
    .array(
      z.object({
        paymentMethodId: z.coerce.number().int(),
        amount: z.coerce.number().positive(),
        discount: z.coerce.number().min(0).optional(),
        installments: z.coerce.number().int().min(0).optional()
      })
    )
    .min(1)
});

const addSaleItemSchema = z.object({
  productId: z.coerce.number().int(),
  quantity: z.coerce.number().positive(),
  unitPrice: z.coerce.number().positive().optional()
});

const updateSaleItemSchema = z.object({
  quantity: z.coerce.number().positive(),
  unitPrice: z.coerce.number().positive()
});

export async function salesRoute(app: FastifyInstance) {
  app.get<{ Querystring: { status?: string; customer?: string; dateFrom?: string; dateTo?: string } }>('/sales', async (request) => {
    return {
      items: await listOpenSales(request.query)
    };
  });

  app.post('/sales', async (request, reply) => {
    try {
      const input = createSaleSchema.parse(request.body);
      const sale = await createSale(input);
      reply.code(201);
      return sale;
    } catch (error) {
      reply.code(400);
      return {
        message: error instanceof Error ? error.message : 'Nao foi possivel criar a pre-venda.'
      };
    }
  });

  app.get<{ Params: { saleId: string } }>('/sales/:saleId/items', async (request) => {
    return {
      items: await getSaleItems(Number(request.params.saleId))
    };
  });

  app.post<{ Params: { saleId: string } }>('/sales/:saleId/items', async (request, reply) => {
    try {
      const input = addSaleItemSchema.parse(request.body);
      return await addSaleItem(Number(request.params.saleId), input);
    } catch (error) {
      reply.code(400);
      return {
        message: error instanceof Error ? error.message : 'Nao foi possivel adicionar o item.'
      };
    }
  });

  app.delete<{ Params: { saleId: string; itemId: string } }>('/sales/:saleId/items/:itemId', async (request, reply) => {
    try {
      return await cancelSaleItem(Number(request.params.saleId), Number(request.params.itemId));
    } catch (error) {
      reply.code(400);
      return {
        message: error instanceof Error ? error.message : 'Nao foi possivel cancelar o item.'
      };
    }
  });

  app.put<{ Params: { saleId: string; itemId: string } }>('/sales/:saleId/items/:itemId', async (request, reply) => {
    try {
      const input = updateSaleItemSchema.parse(request.body);
      return await updateSaleItem(Number(request.params.saleId), Number(request.params.itemId), input);
    } catch (error) {
      reply.code(400);
      return {
        message: error instanceof Error ? error.message : 'Nao foi possivel atualizar o item.'
      };
    }
  });

  app.get<{ Params: { saleId: string } }>('/sales/:saleId', async (request) => {
    return await getSaleDetails(Number(request.params.saleId));
  });

  app.get<{ Params: { saleId: string } }>('/sales/:saleId/payments', async (request) => {
    return await getSalePayments(Number(request.params.saleId));
  });

  app.post<{ Params: { saleId: string } }>('/sales/:saleId/close', async (request, reply) => {
    try {
      const input = closeSaleSchema.parse(request.body);
      return await closeSale(Number(request.params.saleId), input);
    } catch (error) {
      reply.code(400);
      return {
        message: error instanceof Error ? error.message : 'Nao foi possivel fechar a venda.'
      };
    }
  });

  app.get('/payment-methods', async () => {
    return {
      items: await listPaymentMethods()
    };
  });
}
