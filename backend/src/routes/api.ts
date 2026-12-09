import { Router } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { z } from 'zod';
import { env } from '../config.js';
import { AppError, ok } from '../lib/errors.js';
import { auth } from '../middleware/auth.js';
import { creationLimit } from '../middleware/limits.js';
import { allowedMimeTypes, sniffMime } from '../lib/file-type.js';
import { jobRunner } from '../jobs/runner.js';
import { assertAnalysisReady, assertDocumentExtractionReady, processAnalysis } from '../modules/documents/analyzer.service.js';
import { adminClient } from '../lib/supabase.js';
import { getMap,buildIntegrityMap,patchMap } from '../modules/integrity-map/integrity-map.service.js';
import { listIssues,listStressTests,runStressTests,stressRequestSchema } from '../modules/stress-tests/stress-tests.service.js';
import { TestTypeSchema,ItemTypeSchema,EpistemicStatusSchema,MapPatchSchema } from '../modules/integrity-map/schemas.js';
import { answerSchema,createSession,createSessionSchema,finishSchema,finishSession,getReadinessReport,getSession,listProjectSessions,nextQuestion,nextSchema,startSession,submitAnswer } from '../modules/sessions/sessions.service.js';
import { getRemediationsForIssues,recordRemediation,remediationRequestSchema,recoverPendingRemediations } from '../modules/remediation/remediation.service.js';
import { getIntegrityReport,getUserProgress } from '../modules/reports/reports.service.js';
import {addGroqKey,groqBalancerStats,listGroqKeys,updateGroqKey} from '../ai/groq-key-manager.js';

export const api = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024, files: 1 } });
const signupBody = z.object({ email:z.string().trim().email().max(320), password:z.string().min(8).max(72), fullName:z.string().trim().min(1).max(120) }).strict();
const signupWindows=new Map<string,{start:number;count:number}>();
api.post('/auth/signup',async(req,res,next)=>{
  try {
    const body=signupBody.parse(req.body);
    const key=String(req.ip||'unknown'); const now=Date.now(); const current=signupWindows.get(key);
    if(current&&now-current.start<60*60*1000&&current.count>=5)throw new AppError(429,'RATE_LIMITED','Too many signup attempts. Try again later.');
    if(!current||now-current.start>=60*60*1000)signupWindows.set(key,{start:now,count:1});else current.count++;
    const {data,error}=await adminClient.auth.admin.createUser({email:body.email,password:body.password,email_confirm:true,user_metadata:{full_name:body.fullName}});
    if(error){
      if(error.message.toLowerCase().includes('already'))throw new AppError(409,'ACCOUNT_EXISTS','An account with this email already exists.');
      throw new AppError(400,'SIGNUP_FAILED','The account could not be created. Check the email and password and try again.');
    }
    return ok(res,{userId:data.user.id},201);
  }catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Account details are invalid.'):e);}
});
const uuid = z.string().uuid();
const projectBody = z.object({ title: z.string().trim().min(2).max(200), description: z.string().max(2000).optional(), projectText: z.string().min(200), language: z.enum(['ar','fr','en']).optional() }).strict();
const listQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20), search: z.string().optional(), processingStatus: z.enum(['received','extracting','analyzed','map_building','map_ready','testing','failed']).optional(), sort: z.enum(['createdAt','-createdAt','updatedAt','-updatedAt','title','-title']).default('-createdAt') });
function projectDto(p: any) { const fileType=p.file_type==='application/pdf'?'pdf':p.file_type==='application/vnd.openxmlformats-officedocument.presentationml.presentation'?'pptx':p.file_type==='text/plain'&&p.original_file_path?'txt':null; return { id:p.id, userId:p.user_id, title:p.title, description:p.description, sourceType:p.original_file_path?'file':'text', fileType, originalFileName:p.original_file_name, processingStatus:p.processing_status, processingError:p.processing_error, hasExtractedText:Boolean(p.extracted_text), language:p.language, createdAt:p.created_at, updatedAt:p.updated_at, issueCount:0, sessionCount:0, mapReady:p.processing_status==='map_ready' }; }
api.get('/config/limits', (_req,res) => ok(res, { maxFileSizeMB:env.MAX_FILE_SIZE_MB, maxDocumentPages:env.MAX_DOCUMENT_PAGES, maxQuestionsPerSession:Math.min(env.MAX_QUESTIONS_PER_SESSION,4), allowedFileTypes:allowedMimeTypes, questionCountOptions:[4], defaultQuestionCount:4, voiceEnabled:false }));
api.use(auth);
const requireAiAdmin=(req:any,_res:any,next:any)=>{const allowlist=env.AI_ADMIN_USER_IDS.split(',').map(x=>x.trim()).filter(Boolean);return req.user?.appRole==='admin'||req.user?.appRole==='super_admin'||allowlist.includes(req.user?.id)?next():next(new AppError(403,'FORBIDDEN','Administrator access is required.'));};
const groqKeyBody=z.object({label:z.string().trim().min(2).max(80),key:z.string().min(24).max(256),tpmLimit:z.number().int().positive().max(1_000_000).nullable().default(null),rpmLimit:z.number().int().positive().max(100_000).nullable().default(null)}).strict();
const groqKeyPatch=z.object({status:z.enum(['active','disabled']).optional(),tpmLimit:z.number().int().positive().max(1_000_000).nullable().optional(),rpmLimit:z.number().int().positive().max(100_000).nullable().optional()}).strict().refine(v=>Object.keys(v).length>0);
api.get('/admin/ai/metrics',requireAiAdmin,async(_req,res,next)=>{try{return ok(res,await groqBalancerStats());}catch(e){next(e);}});
api.get('/admin/ai/keys',requireAiAdmin,async(_req,res,next)=>{try{return ok(res,await listGroqKeys());}catch(e){next(e);}});
api.post('/admin/ai/keys',requireAiAdmin,async(req,res,next)=>{try{const input=groqKeyBody.parse(req.body);return ok(res,await addGroqKey({label:input.label,key:input.key,tpmLimit:input.tpmLimit,rpmLimit:input.rpmLimit}),201);}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','API key details are invalid.'):e);}});
api.patch('/admin/ai/keys/:id',requireAiAdmin,async(req,res,next)=>{try{const id=uuid.parse(req.params.id);const input=groqKeyPatch.parse(req.body);return ok(res,await updateGroqKey(id,{status:input.status,tpmLimit:input.tpmLimit,rpmLimit:input.rpmLimit}));}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','API key settings are invalid.'):e);}});
api.post('/projects', creationLimit, (req,res,next) => upload.single('file')(req,res, e => { if (e) return next(e instanceof multer.MulterError && e.code === 'LIMIT_FILE_SIZE' ? new AppError(413,'FILE_TOO_LARGE','The file exceeds the configured size limit.') : e); next(); }), async (req,res,next) => {
  let objectPath: string | undefined;
  try {
    const supa = req.userSupabase!; const file = req.file;
    let body: any;
    if (file) {
      const mime = sniffMime(file.buffer); if (!mime) throw new AppError(415,'UNSUPPORTED_FILE_TYPE','Upload a PDF, PPTX, or TXT file.');
      const title = String(req.body.title || path.basename(file.originalname, path.extname(file.originalname))).trim();
      body = { title, description: req.body.description || null, language: null };
      const parsed = z.object({ title:z.string().min(2).max(200), description:z.string().max(2000).nullable().optional() }).safeParse(body);
      if (!parsed.success) throw new AppError(400,'VALIDATION_ERROR','Project details are invalid.');
      objectPath = `${req.user!.id}/${randomUUID()}`;
      body = { ...parsed.data, language:null, original_file_path:objectPath, original_file_name:file.originalname, file_type:mime, extracted_text:null };
      const [storageResult, projectResult] = await Promise.all([
        supa.storage.from('project-documents').upload(objectPath,file.buffer,{ contentType:mime, upsert:false }),
        supa.from('projects').insert({ ...body, user_id:req.user!.id, processing_status:'received' }).select('*').single()
      ]);
      if(storageResult.error || projectResult.error) {
        await Promise.allSettled([
          storageResult.error ? Promise.resolve() : supa.storage.from('project-documents').remove([objectPath]),
          projectResult.error || !projectResult.data ? Promise.resolve() : supa.from('projects').delete().eq('id',projectResult.data.id).eq('user_id',req.user!.id)
        ]);
        objectPath = undefined;
        throw new Error('Project could not be saved. Please try again.');
      }
      return ok(res,projectDto(projectResult.data),201);
    } else {
      const parsed = projectBody.safeParse(req.body); if(!parsed.success) throw new AppError(400,'VALIDATION_ERROR','Project details are invalid.');
      body = { title:parsed.data.title, description:parsed.data.description ?? null, language:parsed.data.language ?? null, file_type:'text/plain', extracted_text:parsed.data.projectText };
    }
    const { data, error } = await supa.from('projects').insert({ ...body, user_id:req.user!.id, processing_status:'received' }).select('*').single();
    if(error) throw new Error('Project could not be created');
    return ok(res,projectDto(data),201);
  } catch(e) { if(objectPath) await req.userSupabase!.storage.from('project-documents').remove([objectPath]); next(e); }
});
api.get('/projects', async (req,res,next) => {
  try { const q=listQuery.parse(req.query); const asc=!q.sort.startsWith('-'); const column=q.sort.replace('-','').replace(/[A-Z]/g,m=>'_'+m.toLowerCase()); let query=req.userSupabase!.from('projects').select('*',{count:'exact'});
    if(q.search) query=query.ilike('title',`%${q.search.replace(/[%_]/g,'\\$&')}%`); if(q.processingStatus) query=query.eq('processing_status',q.processingStatus);
    const {data,error,count}=await query.order(column,{ascending:asc}).range((q.page-1)*q.limit,q.page*q.limit-1);
    if(error){if(error.code==='PGRST205'||error.code==='42P01')throw new AppError(503,'DATABASE_SCHEMA_NOT_READY','Supabase tables are missing. Apply the project migrations with npm run db:migrate.');throw error;}
    return ok(res,(data||[]).map(projectDto),200,{page:q.page,limit:q.limit,total:count||0});
  } catch(e:any) { next(e instanceof z.ZodError ? new AppError(400,'VALIDATION_ERROR','Query parameters are invalid.') : e); }
});
api.get('/projects/:id/session-setup',async(req,res,next)=>{try{const id=uuid.parse(req.params.id);const {data,error}=await req.userSupabase!.from('projects').select('id,user_id,title,language').eq('id',id).eq('user_id',req.user!.id).maybeSingle();if(error)throw error;if(!data)throw new AppError(404,'NOT_FOUND','Project not found.');return ok(res,{project:{id:data.id,title:data.title,language:data.language}});}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Project ID is invalid.'):e);}});
api.get('/projects/:id', async(req,res,next)=>{ try { const id=uuid.parse(req.params.id); const {data,error}=await req.userSupabase!.from('projects').select('*').eq('id',id).eq('user_id',req.user!.id).maybeSingle(); if(error) throw error; if(!data) throw new AppError(404,'NOT_FOUND','Project not found.'); const [{data:revision,error:revisionError},{data:issues,error:issuesError}]=await Promise.all([req.userSupabase!.from('project_map_revisions').select('revision_number,created_at,snapshot_json').eq('project_id',id).order('revision_number',{ascending:false}).limit(1).maybeSingle(),req.userSupabase!.from('project_issues').select('status').eq('project_id',id)]); if(revisionError) throw revisionError;if(issuesError)throw issuesError;const issueCounts:any={open:0,in_progress:0,provisionally_resolved:0,needs_external_verification:0,resolved:0};for(const issue of issues||[])if(Object.hasOwn(issueCounts,issue.status))issueCounts[issue.status]++; const sessions=await listProjectSessions(id,req.user!.id);return ok(res,{project:{...projectDto(data),mapReady:data.processing_status==='map_ready'||Boolean(revision?.snapshot_json),extractedText:data.extracted_text},analysis:data.analysis_json??null,mapRevision:revision?{revisionNumber:revision.revision_number,updatedAt:revision.created_at}:null,sessions,issueCounts}); } catch(e:any){ next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Project ID is invalid.'):e); } });
const analyzeBody=z.object({forceRerun:z.boolean().default(false)}).strict();
api.post('/projects/:id/analyze',async(req,res,next)=>{try{
  const id=uuid.parse(req.params.id);const body=analyzeBody.parse(req.body??{});const userClient=req.userSupabase!;
  const {data:project,error}=await userClient.from('projects').select('id,user_id,file_type,original_file_path,processing_status,analysis_json').eq('id',id).eq('user_id',req.user!.id).maybeSingle();
  if(error)throw error;if(!project)throw new AppError(404,'NOT_FOUND','Project not found.');
  if(project.processing_status==='extracting')throw new AppError(409,'OPERATION_IN_PROGRESS','Document analysis is already running.');
  if(project.analysis_json&&project.processing_status==='analyzed'&&!body.forceRerun)return ok(res,{operation:'analyze',processingStatus:'analyzed',projectId:id,...project.analysis_json as object},200);
  if(!['received','analyzed','failed'].includes(project.processing_status))throw new AppError(409,'INVALID_STATE','This project cannot be analyzed in its current state.');
  assertDocumentExtractionReady(project.original_file_path?project.file_type:'text/plain');
  const {data:claimed,error:claimError}=await userClient.from('projects').update({processing_status:'extracting',processing_error:null,updated_at:new Date().toISOString()}).eq('id',id).eq('user_id',req.user!.id).eq('processing_status',project.processing_status).select('id').maybeSingle();
  if(claimError)throw claimError;if(!claimed)throw new AppError(409,'OPERATION_IN_PROGRESS','Document analysis is already running.');
  if(body.forceRerun&&project.analysis_json){const {error:revisionError}=await userClient.rpc('record_project_revision',{p_project_id:id,p_change_summary:'Previous analysis superseded by a forced rerun.',p_source_type:'ai_reanalysis',p_snapshot_json:project.analysis_json});if(revisionError){await userClient.from('projects').update({processing_status:project.processing_status}).eq('id',id).eq('user_id',req.user!.id).eq('processing_status','extracting');throw revisionError;}}
  const userId=req.user!.id;jobRunner.enqueue(`analyze:${id}`,async()=>{try{await processAnalysis(id,userId);}catch(e:any){const safe=e instanceof AppError?e.message:'Document analysis failed. Please retry.';await adminClient.from('projects').update({processing_status:'failed',processing_error:safe,updated_at:new Date().toISOString()}).eq('id',id).eq('user_id',userId).eq('processing_status','extracting');console.error(JSON.stringify({level:'error',operation:'analyze',projectId:id,code:e instanceof AppError?e.code:'INTERNAL',outcome:'failed'}));}});
  return ok(res,{operation:'analyze',processingStatus:'extracting',projectId:id},202);
}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Analysis request is invalid.'):e);}});
const mapBuildBody=z.object({mode:z.enum(['create','rebuild']),forceRerun:z.boolean().default(false)}).strict();
api.post('/projects/:id/integrity-map',async(req,res,next)=>{try{
  const id=uuid.parse(req.params.id);const body=mapBuildBody.parse(req.body??{});const client=req.userSupabase!;const {data:p,error}=await client.from('projects').select('id,user_id,processing_status,analysis_json').eq('id',id).eq('user_id',req.user!.id).maybeSingle();if(error)throw error;if(!p)throw new AppError(404,'NOT_FOUND','Project not found.');
  if(['extracting','map_building','testing'].includes(p.processing_status))throw new AppError(409,'OPERATION_IN_PROGRESS','Another project operation is already running.');
  const hasMap=await hasMapSnapshot(client,id);if(!['analyzed','map_ready','failed'].includes(p.processing_status)||(!p.analysis_json&&p.processing_status==='failed'))throw new AppError(409,'INVALID_STATE','Complete document analysis before building the integrity map.');
  if(body.mode==='create'&&hasMap)throw new AppError(409,'INVALID_STATE','An integrity map already exists. Use rebuild mode.');
  if(body.mode==='rebuild'&&!hasMap)throw new AppError(409,'INVALID_STATE','Build an integrity map before rebuilding it.');
  if(body.mode==='rebuild'&&!body.forceRerun&&p.processing_status==='map_ready'){const {data:latest,error:latestError}=await client.from('project_map_revisions').select('source_type').eq('project_id',id).not('snapshot_json','is',null).order('revision_number',{ascending:false}).limit(1).maybeSingle();if(latestError)throw latestError;if(latest?.source_type==='ai_build'){const current=await getMap(id,req.user!.id,{includeRelations:true});return ok(res,{operation:'build_integrity_map',processingStatus:'map_ready',projectId:id,...current},200);}}
  assertAnalysisReady('text/plain');
  const {data:claim,error:claimError}=await client.from('projects').update({processing_status:'map_building',processing_error:null,updated_at:new Date().toISOString()}).eq('id',id).eq('user_id',req.user!.id).eq('processing_status',p.processing_status).select('id').maybeSingle();if(claimError)throw claimError;if(!claim)throw new AppError(409,'OPERATION_IN_PROGRESS','Another project operation is already running.');
  const userId=req.user!.id;jobRunner.enqueue(`integrity-map:${id}`,async()=>{try{await buildIntegrityMap(id,userId);}catch(e:any){const safe=e instanceof AppError?e.message:'The integrity map could not be built. Please retry.';await adminClient.from('projects').update({processing_status:'failed',processing_error:safe,updated_at:new Date().toISOString()}).eq('id',id).eq('user_id',userId).eq('processing_status','map_building');console.error(JSON.stringify({level:'error',operation:'integrity_map.build',projectId:id,code:e instanceof AppError?e.code:'INTERNAL',outcome:'failed'}));}});
  return ok(res,{operation:'build_integrity_map',processingStatus:'map_building',projectId:id},202);
}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Integrity map request is invalid.'):e);}});
const csv=(value:string|undefined)=>value?.split(',').map(x=>x.trim()).filter(Boolean);
async function hasMapSnapshot(client:any,projectId:string){const {data,error}=await client.from('project_map_revisions').select('revision_number').eq('project_id',projectId).not('snapshot_json','is',null).order('revision_number',{ascending:false}).limit(1).maybeSingle();if(error)throw error;return Boolean(data);}
const mapQuery=z.object({revision:z.coerce.number().int().positive().optional(),types:z.string().optional(),epistemicStatus:z.string().optional(),minImportance:z.coerce.number().int().min(1).max(5).optional(),includeRelations:z.enum(['true','false']).default('true')}).strict();
api.get('/projects/:id/integrity-map',async(req,res,next)=>{try{const id=uuid.parse(req.params.id);const q=mapQuery.parse(req.query);const types=csv(q.types),statuses=csv(q.epistemicStatus);if(types?.some(x=>!ItemTypeSchema.safeParse(x).success)||statuses?.some(x=>!EpistemicStatusSchema.safeParse(x).success))throw new AppError(400,'VALIDATION_ERROR','Map filters are invalid.');const result=await getMap(id,req.user!.id,{revision:q.revision,types,epistemicStatus:statuses,minImportance:q.minImportance,includeRelations:q.includeRelations==='true'});return ok(res,result);}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Map query parameters are invalid.'):e);}});
api.patch('/projects/:id/integrity-map',async(req,res,next)=>{try{const id=uuid.parse(req.params.id);const body=MapPatchSchema.parse(req.body);const result=await patchMap(id,req.user!.id,body);return ok(res,result);}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Map changes are invalid.'):e);}});
const stressQuery=z.object({page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(20),issueId:uuid.optional(),testType:z.string().optional(),status:z.string().optional(),sort:z.enum(['createdAt','-createdAt','confidence','-confidence']).default('-createdAt')}).strict();
api.post('/projects/:id/stress-test',async(req,res,next)=>{try{const id=uuid.parse(req.params.id);const body=stressRequestSchema.parse(req.body??{});const client=req.userSupabase!;const {data:p,error}=await client.from('projects').select('id,user_id,processing_status,analysis_json').eq('id',id).eq('user_id',req.user!.id).maybeSingle();if(error)throw error;if(!p)throw new AppError(404,'NOT_FOUND','Project not found.');if(p.processing_status==='testing')throw new AppError(409,'OPERATION_IN_PROGRESS','Stress tests are already running.');if(!p.analysis_json?.projectAnalysis?.text||!['map_ready','failed'].includes(p.processing_status))throw new AppError(409,'INVALID_STATE','Complete project analysis before running stress tests.');assertAnalysisReady('text/plain');const {data:claim,error:claimError}=await client.from('projects').update({processing_status:'testing',processing_error:null,updated_at:new Date().toISOString()}).eq('id',id).eq('user_id',req.user!.id).eq('processing_status',p.processing_status).select('id').maybeSingle();if(claimError)throw claimError;if(!claim)throw new AppError(409,'OPERATION_IN_PROGRESS','Another project operation is already running.');const userId=req.user!.id;jobRunner.enqueue(`stress-test:${id}`,async()=>{try{await runStressTests(id,userId,body);}catch(e:any){const safe=e instanceof AppError?e.message:'Stress tests could not be completed. Please retry.';await adminClient.from('projects').update({processing_status:'failed',processing_error:safe,updated_at:new Date().toISOString()}).eq('id',id).eq('user_id',userId).eq('processing_status','testing');console.error(JSON.stringify({level:'error',operation:'stress_test.run',projectId:id,code:e instanceof AppError?e.code:'INTERNAL',outcome:'failed'}));}});return ok(res,{operation:'stress_test',processingStatus:'testing',projectId:id},202);}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Stress-test request is invalid.'):e);}});
api.get('/projects/:id/stress-tests',async(req,res,next)=>{try{const id=uuid.parse(req.params.id);const q=stressQuery.parse(req.query);const testTypes=csv(q.testType),statuses=csv(q.status);if(testTypes?.some(x=>!TestTypeSchema.safeParse(x).success)||statuses?.some(x=>!['planned','running','completed','failed'].includes(x)))throw new AppError(400,'VALIDATION_ERROR','Stress-test filters are invalid.');const result=await listStressTests(id,req.user!.id,{page:q.page,limit:q.limit,issueId:q.issueId,testType:testTypes,status:statuses,sort:q.sort});return ok(res,result.data,200,result.meta);}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Stress-test query parameters are invalid.'):e);}});
const issueQuery=z.object({page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(20),status:z.string().optional(),issueType:z.string().optional(),severity:z.string().optional(),includeHistory:z.enum(['true','false']).default('true'),sort:z.enum(['severity','confidence','-severity','-confidence','createdAt','-createdAt','-severity,-confidence']).default('-severity,-confidence')}).strict();
api.get('/projects/:id/issues',async(req,res,next)=>{try{const id=uuid.parse(req.params.id);const q=issueQuery.parse(req.query);const statuses=csv(q.status),types=csv(q.issueType),severities=csv(q.severity);if(statuses?.some(x=>!['open','in_progress','provisionally_resolved','needs_external_verification','resolved'].includes(x))||types?.some(x=>!['gap','risk','contradiction','unknown','unsupported_claim'].includes(x))||severities?.some(x=>!['low','medium','high','critical'].includes(x)))throw new AppError(400,'VALIDATION_ERROR','Issue filters are invalid.');const result=await listIssues(id,req.user!.id,{page:q.page,limit:q.limit,status:statuses,issueType:types,severity:severities,includeHistory:false,sort:q.sort});if(q.includeHistory==='true'){const histories=await getRemediationsForIssues(result.data.map((x:any)=>x.id));return ok(res,result.data.map((x:any)=>({...x,remediations:histories.get(x.id)||[]})),200,result.meta);}return ok(res,result.data,200,result.meta);}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Issue query parameters are invalid.'):e);}});
api.post('/issues/:id/remediation',async(req,res,next)=>{try{const issueId=uuid.parse(req.params.id);const body=remediationRequestSchema.parse(req.body);return ok(res,await recordRemediation(issueId,req.user!.id,body),201);}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Remediation details are invalid.'):e);}});
api.get('/projects/:id/integrity-report',async(req,res,next)=>{try{const id=uuid.parse(req.params.id);z.object({refresh:z.enum(['true','false']).optional()}).strict().parse(req.query);return ok(res,await getIntegrityReport(id,req.user!.id));}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Report query parameters are invalid.'):e);}});
api.get('/users/me/progress',async(req,res,next)=>{try{const q=z.object({limit:z.coerce.number().int().min(1).max(50).default(10)}).strict().parse(req.query);return ok(res,await getUserProgress(req.user!.id,q.limit));}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Progress query parameters are invalid.'):e);}});
api.post('/sessions/:id/audio-answer',async(req,res,next)=>{try{uuid.parse(req.params.id);throw new AppError(409,'VOICE_NOT_ENABLED','Voice answers are not enabled. You can submit a text answer instead.');}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Session ID is invalid.'):e);}});
api.post('/sessions',async(req,res,next)=>{try{const body=createSessionSchema.parse(req.body??{});return ok(res,await createSession(req.user!.id,body),201);}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Session settings are invalid.'):e);}});
api.get('/sessions/:id',async(req,res,next)=>{try{return ok(res,await getSession(uuid.parse(req.params.id),req.user!.id));}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Session ID is invalid.'):e);}});
api.post('/sessions/:id/start',async(req,res,next)=>{try{z.object({}).strict().parse(req.body??{});return ok(res,await startSession(uuid.parse(req.params.id),req.user!.id));}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Start request is invalid.'):e);}});
api.post('/sessions/:id/answer',async(req,res,next)=>{try{const body=answerSchema.parse(req.body);return ok(res,await submitAnswer(uuid.parse(req.params.id),req.user!.id,body));}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Answer is invalid.'):e);}});
api.post('/sessions/:id/next',async(req,res,next)=>{try{const body=nextSchema.parse(req.body??{});return ok(res,await nextQuestion(uuid.parse(req.params.id),req.user!.id,body));}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Next-question request is invalid.'):e);}});
api.post('/sessions/:id/finish',async(req,res,next)=>{try{const body=finishSchema.parse(req.body??{});return ok(res,await finishSession(uuid.parse(req.params.id),req.user!.id,body.reason));}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Finish request is invalid.'):e);}});
api.get('/sessions/:id/readiness-report',async(req,res,next)=>{try{return ok(res,await getReadinessReport(uuid.parse(req.params.id),req.user!.id));}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Session ID is invalid.'):e);}});
api.get('/sessions/:id/report',async(req,res,next)=>{try{return ok(res,await getReadinessReport(uuid.parse(req.params.id),req.user!.id));}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Session ID is invalid.'):e);}});
const patchProjectBody=z.object({title:z.string().trim().min(2).max(200).optional(),description:z.string().max(2000).optional(),extractedTextCorrection:z.object({correctedText:z.string(),changeSource:z.literal('user_correction'),note:z.string().max(500).optional()}).strict().optional()}).strict().refine(v=>Object.keys(v).length>0,{message:'Provide at least one project change.'});
api.patch('/projects/:id',async(req,res,next)=>{try{
  const id=uuid.parse(req.params.id);const body=patchProjectBody.parse(req.body);const client=req.userSupabase!;
  const {data:project,error:readError}=await client.from('projects').select('*').eq('id',id).eq('user_id',req.user!.id).maybeSingle();if(readError)throw readError;if(!project)throw new AppError(404,'NOT_FOUND','Project not found.');
  if(body.extractedTextCorrection&&project.processing_status!=='analyzed')throw new AppError(409,'INVALID_STATE','Extraction text can be corrected after analysis is complete.');
  let updated:any;
  if(body.extractedTextCorrection){const {data,error}=await client.rpc('update_project_with_revision',{p_project_id:id,p_title:body.title??null,p_description:body.description??null,p_corrected_text:body.extractedTextCorrection.correctedText,p_change_summary:body.extractedTextCorrection.note??'Owner corrected extracted text.'});if(error)throw error;updated=data;}
  else{const {data,error}=await client.from('projects').update({...body,updated_at:new Date().toISOString()}).eq('id',id).eq('user_id',req.user!.id).select('*').single();if(error)throw error;updated=data;}
  return ok(res,projectDto(updated));
}catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Project changes are invalid.'):e);}});
const preferences = z.object({ language:z.enum(['ar','fr','en']).optional(), audioAutoplay:z.boolean().optional() }).strict();
api.get('/users/me/settings',async(req,res,next)=>{ try { const {data,error}=await req.userSupabase!.from('profiles').select('preferences').eq('id',req.user!.id).single(); if(error) throw error; const p=data.preferences||{}; return ok(res,{language:p.language??'en',audioEnabled:false,audioAutoplay:false}); }catch(e){next(e);} });
api.put('/users/me/settings',async(req,res,next)=>{ try { if(Object.hasOwn(req.body||{},'audioEnabled')) throw new AppError(400,'VALIDATION_ERROR','audioEnabled cannot be changed.'); const parsed=preferences.parse(req.body); if(parsed.audioAutoplay===true) throw new AppError(409,'VOICE_NOT_ENABLED','Audio autoplay is unavailable while voice is disabled.'); const {data:row,error:readError}=await req.userSupabase!.from('profiles').select('preferences').eq('id',req.user!.id).single(); if(readError) throw readError; const merged={...(row.preferences||{}),...parsed,audioAutoplay:false}; const {error}=await req.userSupabase!.from('profiles').update({preferences:merged,updated_at:new Date().toISOString()}).eq('id',req.user!.id); if(error) throw error; return ok(res,{language:merged.language??'en',audioEnabled:false,audioAutoplay:false}); }catch(e:any){next(e instanceof z.ZodError?new AppError(400,'VALIDATION_ERROR','Settings are invalid.'):e);} });


