import 'express';
declare global { namespace Express { interface Request { requestId: string; user?: { id: string; email?: string; appRole?: string }; userSupabase?: import('@supabase/supabase-js').SupabaseClient; validated?: any; } } }
