import { z } from 'zod';
import { supabase } from '../lib/supabase';
const envelope=z.object({success:z.boolean(),data:z.unknown(),error:z.any(),meta:z.any()});
const apiBase=import.meta.env.VITE_API_BASE_URL||'http://localhost:5000/api';
const mockLimits={maxFileSizeMB:20,maxDocumentPages:200,maxQuestionsPerSession:4,allowedFileTypes:['application/pdf','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain'],questionCountOptions:[4],defaultQuestionCount:4,voiceEnabled:false};
const mockSettings={language:'en',audioAutoplay:false,audioEnabled:false};
const mockKey='hiwar:phase2:mockProjects';
const readMockProjects=():any[]=>{try{return JSON.parse(sessionStorage.getItem(mockKey)||'[]')}catch{return []}};
const writeMockProjects=(items:any[])=>sessionStorage.setItem(mockKey,JSON.stringify(items));
const mockAnalysis=()=>({summary:null,excerptCount:0,excerpts:[],extractedPages:0,readablePages:0,unreadablePages:0,unreadableNote:null});
async function mocked<T>(path:string,init:RequestInit={}):Promise<{data:T;meta:any}> {
  init={...init,method:(init.method||'GET').toUpperCase()};
  if(path==='/config/limits')return {data:mockLimits as T,meta:null};
  if(path==='/users/me/settings'&&init.method==='PUT')return {data:{...mockSettings,...JSON.parse(String(init.body||'{}'))} as T,meta:null};
  if(path==='/users/me/settings')return {data:mockSettings as T,meta:null};
  const setupMatch=path.match(/^\/projects\/([^/]+)\/session-setup$/);
  if(setupMatch){const item=readMockProjects().find((p:any)=>p.id===decodeURIComponent(setupMatch[1]));if(!item)throw new Error('Project not found.');return {data:{project:{id:item.id,title:item.title,language:item.language??null}} as T,meta:null};}
  if(path==='/projects'&&init.method==='POST'){const input=init.body instanceof FormData?init.body:JSON.parse(String(init.body||'{}'));const now=new Date().toISOString();const item={id:crypto.randomUUID(),userId:'00000000-0000-4000-8000-000000000001',title:input.get?.('title')??input.title,description:input.get?.('description')??input.description??null,sourceType:init.body instanceof FormData?'file':'text',fileType:null,originalFileName:init.body instanceof FormData?(input.get('file') as File)?.name??null:null,processingStatus:'received',processingError:null,hasExtractedText:init.body instanceof FormData?false:true,extractedText:init.body instanceof FormData?'':input.projectText,analysis:null,mapSnapshot:null,stressTests:[],issues:[],language:null,createdAt:now,updatedAt:now};writeMockProjects([item,...readMockProjects()]);return {data:item as T,meta:null};}
  const op=path.match(/^\/projects\/([^/]+)\/(integrity-map|stress-test|stress-tests|issues)$/);
  if(op){const id=decodeURIComponent(op[1]);const items=readMockProjects();const index=items.findIndex((p:any)=>p.id===id);if(index<0)throw new Error('Project not found.');const item=items[index];const endpoint=op[2];
    if(endpoint==='integrity-map'&&init.method==='POST'){const body=JSON.parse(String(init.body||'{}'));if(body.mode==='create'&&item.mapSnapshot)throw new Error('An integrity map already exists. Use rebuild mode.');const next={...item,processingStatus:'map_building',processingError:null,mapSnapshot:{revision:{revisionNumber:1,changeSummary:'Illustrative empty map snapshot.',sourceType:'ai_build',createdAt:new Date().toISOString()},counts:{claim:0,evidence:0,assumption:0,risk_constraint:0,dependency:0,contradiction:0,unknown:0},items:[],relations:[]}};items[index]=next;writeMockProjects(items);return {data:{operation:'build_integrity_map',processingStatus:'map_building',projectId:id} as T,meta:null};}
    if(endpoint==='integrity-map'&&init.method==='GET')return {data:(item.mapSnapshot||{revision:null,counts:{},items:[],relations:[]}) as T,meta:null};
    if(endpoint==='integrity-map'&&init.method==='PATCH')throw new Error('There are no illustrative map items to update.');
    if(endpoint==='stress-test'&&init.method==='POST'){if(!item.mapSnapshot)throw new Error('Build an integrity map before running stress tests.');items[index]={...item,processingStatus:'testing',processingError:null};writeMockProjects(items);return {data:{operation:'stress_test',processingStatus:'testing',projectId:id} as T,meta:null};}
    if(endpoint==='stress-tests'&&init.method==='GET')return {data:(item.stressTests||[]) as T,meta:{page:1,limit:20,total:(item.stressTests||[]).length}};
    if(endpoint==='issues'&&init.method==='GET')return {data:(item.issues||[]) as T,meta:{page:1,limit:20,total:(item.issues||[]).length}};
  }
  const match=path.match(/^\/projects\/([^/]+)(?:\/(analyze))?$/);
  if(match){const id=decodeURIComponent(match[1]);const items=readMockProjects();const index=items.findIndex((p:any)=>p.id===id);if(index<0)throw new Error('Project not found.');const item=items[index];
    if(match[2]&&init.method==='POST'){const next={...item,processingStatus:'extracting',processingError:null,updatedAt:new Date().toISOString()};items[index]=next;writeMockProjects(items);return {data:{operation:'analyze',processingStatus:'extracting',projectId:id} as T,meta:null};}
    if(!match[2]&&init.method==='PATCH'){const body=JSON.parse(String(init.body||'{}'));const next={...item,...(body.title?{title:body.title}:{}),...(body.description!==undefined?{description:body.description}:{}),...(body.extractedTextCorrection?{extractedText:body.extractedTextCorrection.correctedText}:{}) ,updatedAt:new Date().toISOString()};items[index]=next;writeMockProjects(items);return {data:next as T,meta:null};}
    if(!match[2]){if(item.processingStatus==='extracting'){items[index]={...item,processingStatus:'analyzed',processingError:null,analysis:mockAnalysis(),updatedAt:new Date().toISOString()};writeMockProjects(items);}else if(item.processingStatus==='map_building'||item.processingStatus==='testing'){items[index]={...item,processingStatus:'map_ready',processingError:null,updatedAt:new Date().toISOString()};writeMockProjects(items);}const current=items[index];return {data:{project:{...current,mapReady:current.processingStatus==='map_ready'},analysis:current.analysis,mapRevision:current.mapSnapshot?.revision??null,sessions:[],issueCounts:{open:0,in_progress:0,provisionally_resolved:0,needs_external_verification:0,resolved:0}} as T,meta:null};}
  }
  if(path==='/projects'){const items=readMockProjects();return {data:items.map(({extractedText,analysis,...p}:any)=>({...p,mapReady:false})) as T,meta:{page:1,limit:20,total:items.length}};}
  throw new Error('This action is unavailable in the Phase 2 mock transport.');
}
async function live<T>(path:string,init:RequestInit={}):Promise<{data:T;meta:any}> {
  const run=async()=>{const session=await supabase?.auth.getSession();const token=session?.data.session?.access_token;const headers=new Headers(init.headers);if(!(init.body instanceof FormData))headers.set('Content-Type','application/json');if(token)headers.set('Authorization',`Bearer ${token}`);return fetch(`${apiBase}${path}`,{...init,headers});};
  let response=await run();
  if(response.status===401&&supabase){await supabase.auth.refreshSession();response=await run();}
  const parsed=envelope.parse(await response.json());
  if(!response.ok||!parsed.success)throw new Error(parsed.error?.message||'Request failed.');
  return {data:parsed.data as T,meta:parsed.meta};
}
const mocks=import.meta.env.VITE_USE_MOCKS==='true';
export const apiClient={
  request:<T>(path:string,init?:RequestInit)=>mocks?mocked<T>(path,init):live<T>(path,init),
  useMocks:mocks
};
