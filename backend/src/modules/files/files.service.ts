import type { SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '../../lib/errors.js';

// Keep file access owner-scoped; generated URLs expire after two minutes.
export async function createProjectFileUrl(client:SupabaseClient,userId:string,projectId:string){
  const {data:project,error}=await client.from('projects').select('original_file_path').eq('id',projectId).eq('user_id',userId).maybeSingle();
  if(error)throw error;
  if(!project)throw new AppError(404,'NOT_FOUND','Project not found.');
  if(!project.original_file_path)throw new AppError(404,'NOT_FOUND','Project file not found.');
  const {data,error:storageError}=await client.storage.from('project-documents').createSignedUrl(project.original_file_path,120);
  if(storageError)throw storageError;
  return data.signedUrl;
}
