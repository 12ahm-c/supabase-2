import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().int().positive(), NODE_ENV: z.enum(['development', 'test', 'staging', 'production']),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  GROQ_API_KEY: z.string().default(''), GROQ_MODEL: z.string(), GROQ_BASE_URL: z.string(),
  AI_ADMIN_USER_IDS: z.string().default(''),
  SUPABASE_URL: z.string().url(), SUPABASE_ANON_KEY: z.string().min(1), SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  MAX_FILE_SIZE_MB: z.coerce.number().positive(), MAX_DOCUMENT_PAGES: z.coerce.number().int().positive(), MAX_QUESTIONS_PER_SESSION: z.coerce.number().int().positive()
});
const parsed = schema.safeParse(process.env);
if (!parsed.success) throw new Error(`Invalid server environment: ${parsed.error.issues.map(x => x.path.join('.') + ' ' + x.message).join('; ')}`);
export const env = parsed.data;
