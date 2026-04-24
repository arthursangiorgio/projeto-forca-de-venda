import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().default(3333),
  HOST: z.string().default('0.0.0.0'),
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().default(5432),
  DB_NAME: z.string().default('sincdata'),
  DB_USER: z.string().default('brajan'),
  DB_PASSWORD: z.string().default('orple'),
  DB_SSL: z
    .string()
    .default('false')
    .transform((value) => value === 'true')
});

export const env = envSchema.parse(process.env);
