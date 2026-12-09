import {apiClient} from './apiClient';
export const testTypes=['evidence_challenge','assumption_challenge','what_if_challenge','dependency_challenge','alternative_challenge','consistency_challenge','execution_challenge','counter_scenario'] as const;
export const stressTestsService={
  run:(projectId:string,body:{mode:'auto'|'specified';testTypes?:string[];issueId?:string;sessionId?:string})=>apiClient.request<any>(`/projects/${encodeURIComponent(projectId)}/stress-test`,{method:'POST',body:JSON.stringify(body)}),
  list:(projectId:string,query:Record<string,string|number|undefined>={})=>{const params=new URLSearchParams();for(const [key,value] of Object.entries(query))if(value!==undefined&&value!=='')params.set(key,String(value));const suffix=params.toString()?`?${params}`:'';return apiClient.request<any[]>(`/projects/${encodeURIComponent(projectId)}/stress-tests${suffix}`);},
  issues:(projectId:string,query:Record<string,string|number|undefined>={})=>{const params=new URLSearchParams();for(const [key,value] of Object.entries(query))if(value!==undefined&&value!=='')params.set(key,String(value));const suffix=params.toString()?`?${params}`:'';return apiClient.request<any[]>(`/projects/${encodeURIComponent(projectId)}/issues${suffix}`);}
};
