import {apiClient} from './apiClient';
export const integrityMapService={
  build:(projectId:string,mode:'create'|'rebuild',forceRerun=false)=>apiClient.request<any>(`/projects/${encodeURIComponent(projectId)}/integrity-map`,{method:'POST',body:JSON.stringify({mode,forceRerun})}),
  get:(projectId:string,query:Record<string,string|number|boolean|undefined>={})=>{const params=new URLSearchParams();for(const [key,value] of Object.entries(query))if(value!==undefined&&value!=='')params.set(key,String(value));const suffix=params.toString()?`?${params}`:'';return apiClient.request<any>(`/projects/${encodeURIComponent(projectId)}/integrity-map${suffix}`);},
  patch:(projectId:string,body:unknown)=>apiClient.request<any>(`/projects/${encodeURIComponent(projectId)}/integrity-map`,{method:'PATCH',body:JSON.stringify(body)})
};
