import type {ReactNode} from 'react';

export function WorkActivity({title,detail,steps,activeStep=0,children}:{title:string;detail?:string;steps?:string[];activeStep?:number;children?:ReactNode}){
 return <section className="work-activity" role="status" aria-live="polite">
  <span className="work-activity-orbit" aria-hidden="true"><i/><i/><i/></span>
  <div className="work-activity-copy"><strong>{title}<span className="work-activity-ellipsis" aria-hidden="true">...</span></strong>{detail&&<small>{detail}</small>}{children}
   {steps&&<ol className="work-activity-steps">{steps.map((step,index)=><li className={index<activeStep?'done':index===activeStep?'active':''} key={step}><i aria-hidden="true">{index<activeStep?'✓':index+1}</i><span>{step}</span></li>)}</ol>}
   <span className="work-activity-track" aria-hidden="true"><i/></span>
  </div>
 </section>
}
