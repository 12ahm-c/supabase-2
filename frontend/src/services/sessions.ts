import { z } from 'zod';
import { apiClient } from './apiClient';

export const SessionSchema=z.object({id:z.string().uuid(),projectId:z.string().uuid(),context:z.string(),difficulty:z.string(),language:z.enum(['ar','fr','en']),questionCount:z.number(),trainingMode:z.enum(['critique_after_each_answer','continuous_simulation_then_review']),panelRoles:z.array(z.string()),status:z.enum(['created','in_progress','finished']),startedAt:z.string().nullable(),finishedAt:z.string().nullable(),readinessScore:z.number().nullable(),createdAt:z.string()});
export const QuestionSchema=z.object({id:z.string().uuid(),sessionId:z.string().uuid(),index:z.number(),total:z.number(),panelRole:z.string(),questionText:z.string(),testType:z.string().nullable(),targetedItem:z.object({type:z.string(),id:z.string().uuid(),summary:z.string()}),sourceRefs:z.array(z.any()),audio:z.object({available:z.boolean(),url:z.string().nullable()})});
export const EvaluationSchema=z.object({id:z.string().uuid(),answerId:z.string().uuid(),scores:z.record(z.string(),z.number().nullable()),weights:z.record(z.string(),z.number()),overallEstimate:z.number(),quality:z.enum(['supported','partially_supported','generic','unaddressed']),rationale:z.string(),selectionRationale:z.string(),skillOrEvidenceAssessed:z.string(),strongAnswerIndicators:z.array(z.string()),missingEvidence:z.array(z.string()),potentialContradictions:z.array(z.object({description:z.string(),refs:z.array(z.any())})),unknownsAcknowledged:z.boolean(),references:z.array(z.any()),createdAt:z.string()});
export const SessionDetailSchema=z.object({session:SessionSchema,progress:z.object({currentIndex:z.number(),totalCount:z.number(),answeredCount:z.number()}),currentQuestion:QuestionSchema.nullable(),lastEvaluation:EvaluationSchema.nullable(),history:z.array(z.object({question:QuestionSchema,answer:z.any().nullable(),evaluation:EvaluationSchema.nullable(),issueLinks:z.array(z.object({issueId:z.string().uuid(),relationType:z.enum(['addressed','partially_addressed','unchanged','worsened'])})).default([])}))});
export type Session= z.infer<typeof SessionSchema>;
export type SessionDetail=z.infer<typeof SessionDetailSchema>;
export const sessionsService={
  async create(input:{projectId:string;context:string;difficulty:string;language:'ar'|'fr'|'en';questionCount:4;trainingMode:'critique_after_each_answer'|'continuous_simulation_then_review';panelRoles:string[]}){return SessionSchema.parse((await apiClient.request<unknown>('/sessions',{method:'POST',body:JSON.stringify(input)})).data);},
  async get(id:string){return SessionDetailSchema.parse((await apiClient.request<unknown>(`/sessions/${id}`)).data);},
  async start(id:string){return (await apiClient.request<{session:Session;question: z.infer<typeof QuestionSchema>}>(`/sessions/${id}/start`,{method:'POST',body:'{}'})).data;},
  async answer(id:string,input:{questionId:string;answerText:string}){return (await apiClient.request<{answer:any;evaluation:z.infer<typeof EvaluationSchema>|null;issueLinks:any[];mapUpdated:boolean}>(`/sessions/${id}/answer`,{method:'POST',body:JSON.stringify(input)})).data;},
  async next(id:string,afterAnswerId?:string){return (await apiClient.request<{decision:string;question:z.infer<typeof QuestionSchema>|null;progress:any}>(`/sessions/${id}/next`,{method:'POST',body:JSON.stringify(afterAnswerId?{afterAnswerId}:{})})).data;},
  async finish(id:string,reason:'completed'|'user_ended'='user_ended'){return (await apiClient.request<any>(`/sessions/${id}/finish`,{method:'POST',body:JSON.stringify({reason})})).data;},
  async report(id:string){return (await apiClient.request<any>(`/sessions/${id}/readiness-report`)).data;},
  async limits(){return (await apiClient.request<any>('/config/limits')).data;},
  async settings(){return (await apiClient.request<any>('/users/me/settings')).data;}
};
