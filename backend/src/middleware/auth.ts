import type { RequestHandler } from 'express';
import { AppError } from '../lib/errors.js';
import { adminClient, userClient } from '../lib/supabase.js';
export const auth: RequestHandler = async (req, _res, next) => {
  try {
    const match = req.header('authorization')?.match(/^Bearer\s+(.+)$/i);
    if (!match) throw new AppError(401, 'AUTH_REQUIRED', 'Sign in to continue.');
    const client = userClient(match[1]); const { data, error } = await client.auth.getUser();
    if (error || !data.user) throw new AppError(401, 'TOKEN_INVALID', 'Your session is invalid. Please sign in again.');
    req.user = { id: data.user.id, email: data.user.email, appRole: typeof data.user.app_metadata?.role==='string'?data.user.app_metadata.role:undefined }; req.userSupabase = client;
    const { error: profileError } = await adminClient.from('profiles').upsert({ id: data.user.id }, { onConflict: 'id', ignoreDuplicates: true });
    if (profileError) {
      if (profileError.code === 'PGRST205' || profileError.code === '42P01') throw new AppError(503,'DATABASE_SCHEMA_NOT_READY','Supabase tables are missing. Apply the project migrations with npm run db:migrate.');
      console.error(JSON.stringify({level:'error',requestId:req.requestId,code:'PROFILE_BOOTSTRAP_FAILED',databaseCode:profileError.code}));
      throw new Error('Profile bootstrap failed');
    }
    next();
  } catch (e) { next(e); }
};
