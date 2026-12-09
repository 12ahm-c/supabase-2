import { env } from '../config.js';
import { AppError } from '../lib/errors.js';
import type { AIProvider, AIResult } from './provider.js';
import {estimateGroqTokens,finishGroqRequest,invalidGroqKey,newGroqRequestId,rateLimitGroqKey,recordGroqFailover,reserveGroqKey,revealGroqKey,updateGroqLimits} from './groq-key-manager.js';
export class GroqProvider implements AIProvider {
  async generate<T>(input:unknown, validate:(value:unknown)=>T):Promise<AIResult<T>> { return this.generateWithSystem('Return a single valid JSON object. Do not include markdown or explanations.',input,validate); }
  async generateWithSystem<T>(system:string,input:unknown,validate:(value:unknown)=>T,maxOutputTokens=2048,outputFormat:'json'|'text'='json'):Promise<AIResult<T>> {
    if(!env.GROQ_MODEL || !env.GROQ_BASE_URL) throw new AppError(503,'PROVIDER_UNAVAILABLE','AI processing is not configured.');
    const started=Date.now();
    let correctionHint='';
    for(let attempt=0;attempt<2;attempt++) try {
      const retryInstruction=attempt
        ? outputFormat==='text'
          ? `\nThe previous response failed validation (${correctionHint||'response must be plain text'}). Return only the requested plain-text content. Do not return JSON, quotes, markdown, a heading, or an explanation. Keep it concise.`
          : `\nThe previous response failed validation. Correct these fields or issues: ${correctionHint||'return valid JSON matching the requested fields'}. Return a corrected JSON object that follows the required shape exactly. Keep it concise.`
        : '';
      const messages=[{role:'system',content:system+retryInstruction},{role:'user',content:JSON.stringify(input)}];
      const estimate=estimateGroqTokens(system+retryInstruction,input,maxOutputTokens);let successful:any;
      for(let failover=0;failover<20;failover++){
        const reservation=await reserveGroqKey(estimate,newGroqRequestId());const key=revealGroqKey(reservation.key);
        let response:Response;
        const body:any={model:env.GROQ_MODEL,messages,max_completion_tokens:maxOutputTokens};if(outputFormat==='json')body.response_format={type:'json_object'};
        try{response=await fetch(`${env.GROQ_BASE_URL.replace(/\/$/,'')}/chat/completions`,{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});}
        catch(e){await finishGroqRequest(reservation.id,'failed');throw e;}
        if(response.status===429){const raw=response.headers.get('retry-after');const reset=response.headers.get('x-ratelimit-reset-tokens');const retrySeconds=Number(raw);const retryDate=raw?Date.parse(raw):NaN;const resetMatch=reset?.match(/(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?/);const resetMs=resetMatch&&resetMatch[0]?((Number(resetMatch[1]||0)*60)+Number(resetMatch[2]||0))*1000:NaN;const wait=Number.isFinite(retrySeconds)&&retrySeconds>0?retrySeconds*1000:Number.isFinite(retryDate)?Math.max(1000,retryDate-Date.now()):Number.isFinite(resetMs)&&resetMs>0?resetMs:30_000;await rateLimitGroqKey(reservation.id,wait);await recordGroqFailover(reservation.key.id);continue;}
        if(response.status===401||response.status===403){await finishGroqRequest(reservation.id,'failed',0,0,response.status);await invalidGroqKey(reservation.key.id);throw new AppError(503,'PROVIDER_AUTH_FAILED','An AI provider key was rejected. An administrator must replace it.');}
        if(!response.ok){await finishGroqRequest(reservation.id,'failed',0,0,response.status);let details:any={};try{details=await response.json()}catch{}const providerCode=typeof details.error?.code==='string'?details.error.code:null;const providerMessage=typeof details.error?.message==='string'?details.error.message.slice(0,500):null;console.error(JSON.stringify({level:'error',operation:'ai.generate',model:env.GROQ_MODEL,status:response.status,providerCode,providerType:typeof details.error?.type==='string'?details.error.type:null,providerMessage,outputFormat,maxCompletionTokens:body.max_completion_tokens,outcome:'http_failure'}));if(response.status===400||response.status===404)throw new AppError(503,'PROVIDER_REQUEST_REJECTED','Groq rejected the analysis request. Check the configured model and request limits.');if(response.status===413)throw new AppError(503,'PROVIDER_INPUT_TOO_LARGE','The extracted document is too large for the configured model.');throw new AppError(503,'PROVIDER_UNAVAILABLE','AI provider is temporarily unavailable.');}
        const json:any=await response.json();const usage=json.usage||{};await finishGroqRequest(reservation.id,'confirmed',usage.prompt_tokens??0,usage.completion_tokens??0,response.status);
        const tokenLimit=Number(response.headers.get('x-ratelimit-limit-tokens'));const requestLimit=Number(response.headers.get('x-ratelimit-limit-requests'));await updateGroqLimits(reservation.key.id,Number.isFinite(tokenLimit)&&tokenLimit>0?tokenLimit:null,Number.isFinite(requestLimit)&&requestLimit>0?requestLimit:null);
        successful={json,usage};break;
      }
      if(!successful)throw new AppError(503,'PROVIDER_CAPACITY','AI provider capacity is temporarily unavailable. Please retry shortly.');
      const choice=successful.json.choices?.[0];if(choice?.finish_reason==='length'){const truncated=new Error('Provider response reached its output limit');(truncated as any).validationHint='response was truncated; return a shorter valid object';throw truncated;}const raw=choice?.message?.content;if(typeof raw!=='string')throw new Error('Invalid provider response');
      const value=validate(outputFormat==='json'?JSON.parse(raw):raw);const usage=successful.usage;
      console.log(JSON.stringify({level:'info',operation:'ai.generate',model:env.GROQ_MODEL,inputTokens:usage.prompt_tokens??0,outputTokens:usage.completion_tokens??0,estimatedCostUsd:null,latencyMs:Date.now()-started,outcome:'success'}));
      return {value,usage:{inputTokens:usage.prompt_tokens??0,outputTokens:usage.completion_tokens??0},model:env.GROQ_MODEL,latencyMs:Date.now()-started};
    } catch(e) { if(e instanceof AppError) throw e;const issues=Array.isArray((e as any)?.issues)?(e as any).issues:[];const issuePaths=issues.map((issue:any)=>Array.isArray(issue.path)?issue.path.join('.'): 'response').slice(0,10);const validationMessages=issues.slice(0,8).map((issue:any)=>String(issue.message||issue.code||'invalid').slice(0,160));if(attempt===0){correctionHint=(e as any)?.validationHint||issues.slice(0,8).map((issue:any)=>`${Array.isArray(issue.path)&&issue.path.length?issue.path.join('.'): 'response'}: ${String(issue.message||issue.code||'invalid')}`).join('; ')||'valid JSON syntax and all required fields';continue;}console.error(JSON.stringify({level:'error',operation:'ai.generate',task:typeof (input as any)?.task==='string'?(input as any).task.slice(0,80):'unspecified',model:env.GROQ_MODEL,latencyMs:Date.now()-started,errorType:e instanceof Error?e.name:'unknown',validationPaths:issuePaths,validationMessages,outcome:'failure'}));throw new AppError(503,'PROVIDER_RESPONSE_INVALID','Groq returned a response that did not match the required format. Retry once.'); }
    throw new AppError(503,'PROVIDER_UNAVAILABLE','AI provider is temporarily unavailable.');
  }
}
