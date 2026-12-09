import {useEffect,useState} from 'react';
import {Link,useNavigate,useParams,useSearchParams} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {projectsService} from './services/projects';
import {integrityMapService} from './services/integrityMap';
import {apiClient} from './services/apiClient';
import {stressTestsService} from './services/stressTests';
import {WorkActivity} from './WorkActivity';

type AnalysisSection={id:string;title:string;items:string[]};
const reportSections=[
 {id:'overall',title:'Overall assessment',matches:['overall assessment','assessment']},
 {id:'claims',title:'Claims and objectives',matches:['claims and objectives','claims','objectives']},
 {id:'evidence',title:'Evidence actually present',matches:['evidence actually present','evidence in the document','evidence']},
 {id:'assumptions',title:'Assumptions',matches:['assumptions']},
 {id:'risks',title:'Risks and weaknesses',matches:['risks and weaknesses','risks','weak points']},
 {id:'contradictions',title:'Contradictions to resolve',matches:['contradictions to resolve','contradictions']},
 {id:'questions',title:'Questions still open',matches:['questions still open','open questions','questions']}
];
function parseAnalysis(text:string):AnalysisSection[]{
 const sections=reportSections.map(item=>({...item,items:[] as string[]}));let current=sections[0];
 for(const raw of text.split(/\r?\n/)){const line=raw.trim();if(!line)continue;const heading=line.replace(/^#{1,3}\s*/,'').replace(/^\*\*(.+)\*\*:?$/,'$1').replace(/:$/,'').trim().toLowerCase();const match=sections.find(section=>section.matches.includes(heading));if(match){current=match;continue;}const cleaned=line.replace(/^(?:[-*•]|\d+[.)])\s*/,'').trim();if(cleaned)current.items.push(cleaned);}
 return sections;
}
function AnalysisCard({section,className=''}:{section:AnalysisSection;className?:string}){
 return <section className={`analysis-result-card ${className}`}><header><h2>{section.title}</h2><span>{section.id==='overall'?'HIGH-LEVEL CONCEPT':section.id==='evidence'?'SOURCE REVIEW':section.id==='assumptions'?'NEEDS VALIDATION':section.id==='questions'?`${String(section.items.length).padStart(2,'0')} TO INVESTIGATE`:''}</span></header>
  {section.items.length?<ul>{section.items.map((item,index)=><li key={`${section.id}-${index}`}>{item}</li>)}</ul>:<p className="analysis-result-empty">No specific points were identified from the supplied project text.</p>}
 </section>
}
function ActivitySkeleton(){return <div className="analysis-loading-grid" aria-hidden="true">{[0,1,2,3].map(item=><div className="analysis-loading-card" key={item}><i/><i/><i/></div>)}</div>}
export default function ProjectAnalysisPage(){
 const{id=''}=useParams();const[params]=useSearchParams();const{t}=useTranslation();const navigate=useNavigate();const sessionId=params.get('sessionId');
 const[detail,setDetail]=useState<any>(null),[map,setMap]=useState<any>(null),[loading,setLoading]=useState(true),[phase,setPhase]=useState('Loading project details'),[error,setError]=useState(''),[retry,setRetry]=useState(0),[challengeState,setChallengeState]=useState<'idle'|'preparing'|'ready'|'failed'>('idle'),[challengeError,setChallengeError]=useState(''),[challengeRetry,setChallengeRetry]=useState(0);
 useEffect(()=>{let active=true;let timer:number|undefined;let extractionStarted=false;let mapStarted=false;
  const poll=async()=>{try{const result=await projectsService.get(id);if(!active)return;const current=result.data;setDetail(current);const project=current.project;const status=project.processingStatus;
   if(sessionId&&(status==='received'||(status==='failed'&&!current.analysis))&&!extractionStarted){extractionStarted=true;setPhase('Reading the uploaded project');setError('');await projectsService.analyze(id);if(active){setDetail((old:any)=>({...old,project:{...old.project,processingStatus:'extracting',processingError:null}}));timer=window.setTimeout(poll,500)}return;}
   if(status==='extracting'){setPhase('Reading the uploaded project');timer=window.setTimeout(poll,1400);return;}
   if(sessionId&&(status==='analyzed'||(status==='failed'&&current.analysis&&!project.mapReady))&&!mapStarted){mapStarted=true;setPhase('Analyzing claims, evidence, and assumptions');setError('');await integrityMapService.build(id,'create');if(active){setDetail((old:any)=>({...old,project:{...old.project,processingStatus:'map_building',processingError:null}}));timer=window.setTimeout(poll,500)}return;}
   if(status==='map_building'){setPhase('Organizing the project analysis');timer=window.setTimeout(poll,1400);return;}
   if(project.mapReady||status==='map_ready'){if(current.analysis?.projectAnalysis){if(active){setMap({analysisReport:current.analysis.projectAnalysis});setPhase('');setError('')}return;}const resultMap=await integrityMapService.get(id);if(active){setMap(resultMap.data);setPhase('');setError('')}return;}
   if(status==='failed'){setPhase('');setError(project.processingError||'Project analysis failed. Retry to continue.');return;}
   if(status==='analyzed'&&!sessionId){setPhase('Project text is ready. Configure a session to continue.');return;}
   setPhase('');
  }catch(e:any){if(active){setPhase('');setError(e.message||t('error'))}}finally{if(active)setLoading(false)}};
  setLoading(true);void poll();return()=>{active=false;if(timer)window.clearTimeout(timer)};
 },[id,sessionId,retry,t]);
 useEffect(()=>{if(!sessionId||!map?.analysisReport)return;let active=true;let timer:number|undefined;let started=false;let checks=0;const schedule=()=>{if(active)timer=window.setTimeout(()=>void inspect(),1200)};const inspect=async()=>{try{const [projectResult,testResult]=await Promise.all([projectsService.get(id),stressTestsService.list(id)]);if(!active)return;const project=projectResult.data.project;const tests=(testResult.data||[]).filter((item:any)=>item.sessionId===sessionId);if(tests.length&&project.processingStatus!=='testing'){setChallengeState('ready');setChallengeError('');return;}if(project.processingStatus==='testing'){setChallengeState('preparing');schedule();return;}if(project.processingStatus==='failed'&&started){setChallengeState('failed');setChallengeError(project.processingError||'Project pressure tests could not be prepared.');return;}if(!['map_ready','failed'].includes(project.processingStatus)){setChallengeState('preparing');schedule();return;}if(!started){started=true;setChallengeState('preparing');setChallengeError('');await stressTestsService.run(id,{mode:'auto',sessionId});schedule();return;}checks++;if(checks<20){setChallengeState('preparing');schedule();return;}setChallengeState('failed');setChallengeError('The project pressure tests were not returned. Retry preparation to continue.');}catch(e:any){if(!active)return;setChallengeState('failed');setChallengeError(e.message||t('error'));}};setChallengeState('preparing');setChallengeError('');void inspect();return()=>{active=false;if(timer)window.clearTimeout(timer)};},[id,sessionId,Boolean(map?.analysisReport),challengeRetry,t]);
 const retryPipeline=()=>{setError('');setMap(null);setLoading(true);setPhase('Retrying project analysis');setRetry(value=>value+1)};
 const openNextStage=()=>{if(!sessionId){navigate(`/projects/${id}/sessions/new`);return}if(challengeState!=='ready')return;navigate(`/sessions/${sessionId}`,{state:{autoStart:true}})};
 const report=map?.analysisReport;const parsed=report?.text?parseAnalysis(report.text):[];const sourceGroups=Object.entries(((detail?.analysis?.excerpts||[]) as any[]).reduce((groups:any,excerpt:any)=>{const label=excerpt.sourceRef?.page?`Page ${excerpt.sourceRef.page}`:excerpt.sourceRef?.slide?`Slide ${excerpt.sourceRef.slide}`:'Project text';(groups[label]??=[]).push(excerpt);return groups;},{} as Record<string,any[]>));
 const activeStep=phase.toLowerCase().includes('reading')?0:phase.toLowerCase().includes('analyz')?1:2;
 const reportIsReady=Boolean(map);const title=detail?.project?.title||'Project';
 return <section className="project-analysis-workflow">
  {apiClient.useMocks&&<p className="notice">Mock mode</p>}
  <div className="workflow-top"><div className="workflow-breadcrumb"><Link to="/dashboard">Projects</Link><span>/</span><span>{title}</span><span>/</span><span>Project analysis</span></div><div className="workflow-progress"><b>STEP 3 OF 4</b><div aria-label="Step 3 of 4"><i className="complete"/><i className="complete"/><i className="current"/><i/></div></div></div>
  <div className="analysis-page-heading"><div><span className="analysis-kicker">PROJECT ANALYSIS</span><h1>See what your project rests on.</h1><p>Your project's claims, evidence, assumptions and open questions — analyzed in one place.</p></div><div className="analysis-page-actions"><a className="analysis-review-link" href="#extracted-details"><span aria-hidden="true">▤</span>Review extracted details</a>{reportIsReady&&sessionId&&challengeState==='ready'?<button className="analysis-run-button" onClick={openNextStage}><span aria-hidden="true">✦</span>Start defense session <b>→</b></button>:reportIsReady&&!sessionId?<button className="analysis-run-button" onClick={openNextStage}><span aria-hidden="true">✦</span>Configure session <b>→</b></button>:<span className="analysis-run-button is-disabled"><span aria-hidden="true">✦</span>{challengeState==='preparing'?'Preparing defense session…':'Start defense session'} <b>→</b></span>}</div></div>
  <div className="analysis-meta-row"><span className="analysis-source-chip">{title.toUpperCase()}</span><span>{reportIsReady?'Analysis based on the full extracted document text':detail?.analysis?.summary||'Analysis is being prepared from the project source'}</span><small>✦ &nbsp;{reportIsReady?'Analysis complete':'Analysis in progress'}{detail?.analysis?.readablePages?` · ${detail.analysis.readablePages} readable pages`:''}</small></div>
  {phase&&sessionId&&!error&&<WorkActivity title={phase} detail="Your project stays on this page while the analysis is prepared." activeStep={activeStep} steps={['Read source text','Assess claims and evidence','Organize the analysis']}/>}{phase&&!sessionId&&detail?.project?.processingStatus==='analyzed'&&<p className="analysis-ready-note">{phase}</p>}
  {error&&<div className="notice error analysis-error" role="alert"><p>{error}</p><button onClick={retryPipeline}>Retry analysis</button></div>}
  {sessionId&&reportIsReady&&challengeState==='preparing'&&<WorkActivity title="Pressure-testing claims, assumptions and risks" detail="These project-grounded findings will guide the panel's questions." steps={['Review project findings','Check evidence and assumptions','Prepare panel questions']} activeStep={1}/>}
  {sessionId&&challengeState==='failed'&&<div className="notice error analysis-error" role="alert"><p>{challengeError}</p><button onClick={()=>{setChallengeError('');setChallengeState('preparing');setChallengeRetry(value=>value+1)}}>Retry preparation</button></div>}
  {reportIsReady&&report?.text&&<div className="analysis-result-grid">
   <AnalysisCard section={parsed[0]||{id:'overall',title:'Overall assessment',items:[]}} className="analysis-overall-card"/>
   <AnalysisCard section={parsed[2]||{id:'evidence',title:'Evidence actually present',items:[]}} className="analysis-evidence-card"/>
   <AnalysisCard section={parsed[1]||{id:'claims',title:'Claims and objectives',items:[]}}/>
   <AnalysisCard section={parsed[3]||{id:'assumptions',title:'Assumptions',items:[]}}/>
   <AnalysisCard section={parsed[4]||{id:'risks',title:'Risks and weaknesses',items:[]}}/>
   <AnalysisCard section={parsed[5]||{id:'contradictions',title:'Contradictions to resolve',items:[]}}/>
   <AnalysisCard section={parsed[6]||{id:'questions',title:'Questions still open',items:[]}} className="analysis-questions-card"/>
  </div>}
  {!reportIsReady&&!error&&!(detail?.project?.processingStatus==='analyzed'&&!sessionId)&&<ActivitySkeleton/>}
  {reportIsReady&&!report?.text&&<section className="analysis-result-grid">{reportSections.slice(1).map(section=>{const items=(report?.[section.id]||report?.[section.id==='claims'?'claims':section.id==='assumptions'?'assumptions':section.id==='questions'?'openQuestions':section.id]||[]) as string[];return <AnalysisCard key={section.id} section={{...section,items}}/>})}</section>}
  {detail?.analysis?.excerpts?.length>0&&<details className="workflow-extracted" id="extracted-details"><summary>Review extracted details</summary><p>{detail.analysis.summary}</p>{sourceGroups.map(([label,excerpts]:any)=><article className="analysis-source-group" key={label}><h3>{label}</h3>{excerpts.map((excerpt:any)=><blockquote key={excerpt.excerptId}>{excerpt.text}<small>{excerpt.sourceRef?.page?`Page ${excerpt.sourceRef.page}`:excerpt.sourceRef?.slide?`Slide ${excerpt.sourceRef.slide}`:'Project text'}</small></blockquote>)}</article>)}</details>}
  {!reportIsReady&&detail?.project?.processingStatus==='analyzed'&&!sessionId&&<div className="analysis-page-actions analysis-continue-action"><button className="analysis-run-button" onClick={()=>navigate(`/projects/${id}/sessions/new`)}>Configure session <b>→</b></button></div>}
 </section>
}
