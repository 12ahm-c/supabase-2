import type { RequestHandler } from 'express';
import { AppError } from '../lib/errors.js';
// Initial in-process calibration point; revisit against staging traffic and cost (OQ-8).
const windowMs=60*60*1000; const maxCreations=10;
const windows=new Map<string,{start:number;count:number}>();
export const creationLimit:RequestHandler=(req,_res,next)=>{
  const userId=req.user?.id; if(!userId)return next(new AppError(401,'AUTH_REQUIRED','Sign in to continue.'));
  const now=Date.now(); const current=windows.get(userId);
  if(!current||now-current.start>=windowMs){windows.set(userId,{start:now,count:1});return next();}
  if(current.count>=maxCreations)return next(new AppError(429,'RATE_LIMITED','Project creation limit reached. Try again later.'));
  current.count++; next();
};
