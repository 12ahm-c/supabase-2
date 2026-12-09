import {z} from 'zod';
export const createProjectSchema=z.object({title:z.string().trim().min(2).max(200),description:z.string().max(2000).optional(),projectText:z.string().min(200),language:z.enum(['ar','fr','en']).optional()});
export const settingsSchema=z.object({language:z.enum(['ar','fr','en']).optional(),audioAutoplay:z.boolean().optional()}).strict();
export const projectPatchSchema=z.object({title:z.string().trim().min(2).max(200).optional(),description:z.string().max(2000).optional(),extractedTextCorrection:z.object({correctedText:z.string(),changeSource:z.literal('user_correction'),note:z.string().max(500).optional()}).strict().optional()}).strict().refine(v=>Object.keys(v).length>0);
