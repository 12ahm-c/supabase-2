import {z} from 'zod';
import {SourceRefSchema} from '../documents/schemas.js';

export const ItemTypeSchema=z.enum(['claim','evidence','assumption','risk_constraint','dependency','contradiction','unknown']);
export const EpistemicStatusSchema=z.enum(['documented','user_asserted','inferred','unsupported','contradicted','unknown']);
export const TestTypeSchema=z.enum(['evidence_challenge','assumption_challenge','what_if_challenge','dependency_challenge','alternative_challenge','consistency_challenge','execution_challenge','counter_scenario']);
const refs=z.array(SourceRefSchema).max(30);
const base=z.object({text:z.string().min(1).max(3000),epistemicStatus:EpistemicStatusSchema,confidence:z.number().min(0).max(1),importance:z.number().int().min(1).max(5),classificationRationale:z.string().min(1).max(1500),sourceRefs:refs});
export const MapCandidateSchema=z.object({
  claims:z.array(base.extend({claimType:z.enum(['problem','solution','audience','outcome','figure','market','technical','impact','feasibility'])})).max(100),
  evidence:z.array(base.extend({evidenceType:z.string().max(100).nullable()})).max(150),
  assumptions:z.array(base.extend({})).max(100),
  risks:z.array(z.object({text:z.string().min(1).max(3000),severity:z.enum(['low','medium','high','critical']),confidence:z.number().min(0).max(1),importance:z.number().int().min(1).max(5),classificationRationale:z.string().min(1).max(1500),recommendedAction:z.string().min(1).max(1500),relatedItemTexts:z.array(z.string().min(1).max(3000)).max(10),sourceRefs:refs}).strict()).max(100),
  contradictions:z.array(z.object({text:z.string().min(1).max(3000),severity:z.enum(['low','medium','high','critical']),confidence:z.number().min(0).max(1),importance:z.number().int().min(1).max(5),classificationRationale:z.string().min(1).max(1500),recommendedAction:z.string().min(1).max(1500),sideAText:z.string().min(1).max(3000),sideBText:z.string().min(1).max(3000),sourceRefs:refs}).strict()).max(50),
  unknowns:z.array(z.object({text:z.string().min(1).max(3000),severity:z.enum(['low','medium','high','critical']),confidence:z.number().min(0).max(1),importance:z.number().int().min(1).max(5),classificationRationale:z.string().min(1).max(1500),recommendedAction:z.string().min(1).max(1500),relatedItemTexts:z.array(z.string().min(1).max(3000)).max(10),sourceRefs:refs}).strict()).max(100),
  dependencies:z.array(z.object({sourceText:z.string().min(1).max(3000),targetText:z.string().min(1).max(3000),text:z.string().min(1).max(1500),epistemicStatus:EpistemicStatusSchema,confidence:z.number().min(0).max(1),importance:z.number().int().min(1).max(5),classificationRationale:z.string().min(1).max(1500),sourceRefs:refs}).strict()).max(150),
  claimEvidenceLinks:z.array(z.object({claimText:z.string().min(1).max(3000),evidenceText:z.string().min(1).max(3000),relationType:z.enum(['supported_by','contradicts']),sufficiencyNote:z.string().max(1000).nullable()}).strict()).max(300)
}).strict();
export const ClaimExtractionSchema=z.object({claims:MapCandidateSchema.shape.claims}).strict();
export const EvidenceMappingSchema=z.object({evidence:MapCandidateSchema.shape.evidence}).strict();
export const AssumptionAnalysisSchema=z.object({assumptions:MapCandidateSchema.shape.assumptions}).strict();
export const RiskAnalysisSchema=z.object({risks:MapCandidateSchema.shape.risks}).strict();
export const ContradictionAnalysisSchema=z.object({contradictions:MapCandidateSchema.shape.contradictions}).strict();
export const UnknownAnalysisSchema=z.object({unknowns:MapCandidateSchema.shape.unknowns}).strict();
export const IntegrityMapBuildSchema=z.object({dependencies:MapCandidateSchema.shape.dependencies,claimEvidenceLinks:MapCandidateSchema.shape.claimEvidenceLinks}).strict();
export const MapItemSchema=z.object({id:z.string().uuid(),projectId:z.string().uuid(),type:ItemTypeSchema,text:z.string(),epistemicStatus:EpistemicStatusSchema,confidence:z.number().min(0).max(1),importance:z.number().int().min(1).max(5),classificationRationale:z.string(),sourceRefs:refs,claimType:z.string().nullable(),evidenceType:z.string().nullable(),sufficiency:z.enum(['sufficient','insufficient','unknown']).nullable(),relatedItems:z.array(z.object({type:ItemTypeSchema,id:z.string().uuid(),relation:z.string()})),createdAt:z.string(),updatedAt:z.string(),bothSides:z.object({sideA:refs,sideB:refs}).optional()}).strict();
export const MapRelationSchema=z.object({from:z.object({type:ItemTypeSchema,id:z.string().uuid()}),to:z.object({type:ItemTypeSchema,id:z.string().uuid()}),relation:z.string(),note:z.string().optional()}).strict();
export const MapSnapshotSchema=z.object({counts:z.record(z.string(),z.number().int().nonnegative()),items:z.array(MapItemSchema),relations:z.array(MapRelationSchema)}).strict();
export const MapPatchSchema=z.object({itemId:z.string().uuid(),itemType:ItemTypeSchema,changeSource:z.enum(['user_correction','user_clarification']),changes:z.object({text:z.string().min(1).max(3000).optional(),epistemicStatus:EpistemicStatusSchema.optional(),importance:z.number().int().min(1).max(5).optional(),note:z.string().max(500).optional()}).strict().optional(),clarification:z.object({text:z.string().max(2000).optional(),sourceRef:SourceRefSchema}).strict().optional()}).strict().refine(v=>Boolean(v.changes||v.clarification),{message:'Provide a correction or clarification.'}).refine(v=>v.changeSource===(v.clarification?'user_clarification':'user_correction'),{message:'Change source must match the submitted change.'});
export const StressCandidateSchema=z.object({tests:z.array(z.object({testType:TestTypeSchema,selectionRationale:z.string().min(1).max(1500),targetedItems:z.array(z.object({type:ItemTypeSchema,id:z.string().uuid()})).min(1).max(20),hypothesis:z.string().min(1).max(3000),sourceInputs:z.array(z.string().min(1).max(2000)).max(30),result:z.string().min(1).max(5000),confidence:z.number().min(0).max(1),resultRationale:z.string().min(1).max(2000),missingInformation:z.array(z.string().min(1).max(1000)).max(30),requiresExternalVerification:z.boolean(),nextStatus:z.string().min(1).max(500)})).min(1).max(16)});
export type MapItem=z.infer<typeof MapItemSchema>;
export type MapSnapshot=z.infer<typeof MapSnapshotSchema>;
export type TestCandidate=z.infer<typeof StressCandidateSchema>['tests'][number];
