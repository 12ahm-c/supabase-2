import { z } from 'zod';

const WeightSetSchema=z.object({accuracy:z.number().min(0).max(1),evidence_arguments:z.number().min(0).max(1),project_understanding:z.number().min(0).max(1),clarity:z.number().min(0).max(1),objection_handling:z.number().min(0).max(1),delivery:z.number().min(0).max(1)}).strict().refine(v=>Math.abs(Object.values(v).reduce((a,b)=>a+b,0)-1)<0.00001);
const defaults={accuracy:.25,evidence_arguments:.20,project_understanding:.20,clarity:.15,objection_handling:.10,delivery:.10};
// D-5 keeps weights server-configured by context; contexts can diverge without changing the API.
export const evaluationWeightsByContext=Object.fromEntries(['hackathon','graduation_project','investor','manager_official','research_study','custom'].map(context=>[context,WeightSetSchema.parse(defaults)])) as Record<string,z.infer<typeof WeightSetSchema>>;
export function evaluationWeights(context:string){return evaluationWeightsByContext[context]||evaluationWeightsByContext.custom;}
