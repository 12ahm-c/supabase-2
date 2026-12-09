export type AIResult<T> = { value:T; usage:{ inputTokens:number; outputTokens:number }; model:string; latencyMs:number };
export interface AIProvider { generate<T>(input:unknown, validate:(value:unknown)=>T):Promise<AIResult<T>>; }
