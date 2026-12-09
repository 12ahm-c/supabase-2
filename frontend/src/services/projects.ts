import { apiClient } from './apiClient';
import {createProjectSchema,projectPatchSchema,settingsSchema} from './schemas';
export const projectsService={
  list:()=>apiClient.request<any[]>('/projects'),
  get:(id:string)=>apiClient.request<any>(`/projects/${encodeURIComponent(id)}`),
  getForSessionSetup:(id:string)=>apiClient.request<any>(`/projects/${encodeURIComponent(id)}/session-setup`),
  analyze:(id:string,forceRerun=false)=>apiClient.request<any>(`/projects/${encodeURIComponent(id)}/analyze`,{method:'POST',body:JSON.stringify({forceRerun})}),
  update:(id:string,body:unknown)=>apiClient.request<any>(`/projects/${encodeURIComponent(id)}`,{method:'PATCH',body:JSON.stringify(projectPatchSchema.parse(body))}),
  limits:()=>apiClient.request<any>('/config/limits'),
  createText:(body:unknown)=>apiClient.request<any>('/projects',{method:'POST',body:JSON.stringify(createProjectSchema.parse(body))}),
  createFile:(form:FormData)=>apiClient.request<any>('/projects',{method:'POST',body:form}),
  settings:()=>apiClient.request<any>('/users/me/settings'),
  saveSettings:(body:unknown)=>apiClient.request<any>('/users/me/settings',{method:'PUT',body:JSON.stringify(settingsSchema.parse(body))})
};
