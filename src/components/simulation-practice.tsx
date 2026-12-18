"use client";
import { useEffect, useRef, useState } from "react";
import { type EngineType, type ExamLevel, type SimulationState, type TutorResponse } from "@/lesson/simulation/contracts";
import { evaluateSimulation, graphPoints } from "@/lesson/simulation";
import { checkRemediation } from "@/lesson/simulation/tutor";
import { type BuddyMode } from "@/lesson/buddy";
import { BuddyFace } from "./buddy-face";
import { deviceSpeech, providerSpeech, speechNotice, type SpeechOutput, type SpeechSource } from "./speech";
import { send } from "./api";

const options: {id:EngineType; title:string; subject:"Mathematics"|"Physics"|"IntegratedScience"}[]=[
 {id:"pulley",title:"Pulley systems",subject:"Physics"},
 {id:"hydraulic_jack",title:"Hydraulic jack",subject:"Physics"},
 {id:"lever_moments",title:"Lever and moments",subject:"IntegratedScience"},
 {id:"ohms_circuit",title:"Electric circuits",subject:"Physics"},
 {id:"algebra_area",title:"Algebra area",subject:"Mathematics"},
 {id:"coordinate_graph",title:"Coordinate transformations",subject:"Mathematics"},
 {id:"token_slot",title:"Arrange scientific tokens",subject:"IntegratedScience"},
];
type Control={key:string;label:string;min:number;max:number;step:number};
const controls:Record<EngineType,Control[]>={
 pulley:[{key:"effortForceN",label:"Effort (N)",min:0,max:1000,step:.1},{key:"ropeDisplacementM",label:"Rope travel (m)",min:0,max:10,step:.1}],
 hydraulic_jack:[{key:"pumpForceN",label:"Pump force (N)",min:0,max:500,step:.1},{key:"smallDisplacementM",label:"Small piston travel (m)",min:0,max:2,step:.1}],
 lever_moments:[{key:"effortForceN",label:"Effort (N)",min:0,max:500,step:.1},{key:"effortDistanceM",label:"Effort arm (m)",min:1,max:4,step:.1}],
 ohms_circuit:[{key:"targetResistanceOhms",label:"Equivalent resistance (Ω)",min:0,max:20,step:.01}],
 algebra_area:[{key:"linearCoefficient",label:"Coefficient of z",min:0,max:20,step:1},{key:"constant",label:"Constant",min:0,max:40,step:1}],
 coordinate_graph:[{key:"h",label:"Horizontal position",min:-6,max:6,step:1},{key:"k",label:"Vertical position",min:-6,max:6,step:1},{key:"r",label:"Radius",min:1,max:6,step:1}],
 token_slot:[],
};
function Diagram({state,highlight}:{state:SimulationState;highlight:boolean}){
 const p=state.parameters,s=state.studentState;
 const n=(k:string)=>Number(s[k]??0), f=(k:string)=>Number(p[k]??0);
 const metrics=evaluateSimulation(state).metrics;
 const clamp=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x));
 const label=(x:number,y:number,t:string)=> <text x={x} y={y} fill="currentColor" fontSize="12" textAnchor="middle">{t}</text>;
 const parts=()=>{
 switch(state.engineType){
 case "pulley":{const y=130-clamp(metrics.loadDisplacementM*12,0,70), count=f("velocityRatio");return <>
 <path d="M60 18H260" stroke="currentColor" strokeWidth="5"/>
 {Array.from({length:count},(_,i)=><g key={i}><circle cx={90+i*30} cy="40" r="12" fill="none" stroke="currentColor"/><path d={"M"+(90+i*30)+" 52 V"+y} stroke="var(--accent)" strokeWidth="2"/></g>)}
 <rect x="85" y={y} width={Math.max(65,count*30)} height="25" rx="4" fill="var(--accent)" opacity=".35"/>
 {label(160,y+17,metrics.loadN+" N")}{label(270,80,n("effortForceN")+" N")}
 <path d="M270 38V65" stroke="var(--accent)" strokeWidth="3"/></>}
 case "hydraulic_jack":{const y=80-clamp(metrics.largeDisplacementM*90,0,45);return <>
 <path d="M35 82V155H285V82H210V130H95V82Z" fill="var(--accent)" opacity=".15" stroke="currentColor"/>
 <path d="M40 86H90M60 40V86" stroke="currentColor" strokeWidth="5"/><path d={"M205 "+y+"H285 M245 "+(y-25)+"V"+y} stroke="var(--accent)" strokeWidth="6"/>
 {label(65,30,n("pumpForceN")+" N")}{label(245,y-33,Math.round(metrics.outputForceN)+" N")}{label(160,148,"Fluid pressure")}</>}
 case "lever_moments":{const tilt=clamp((metrics.clockwiseMomentNm-metrics.anticlockwiseMomentNm)/8,-25,25);return <>
 <path d="M160 92L138 145H182Z" fill="currentColor" opacity=".4"/>
 <g transform={"rotate("+tilt+" 160 92)"}><path d="M28 92H292" stroke="currentColor" strokeWidth="5"/>
 <rect x={160-f("loadDistanceM")*25-15} y="62" width="30" height="30" fill="var(--accent)" opacity=".5"/><path d={"M"+(160+n("effortDistanceM")*25)+" 40V88"} stroke="var(--accent)" strokeWidth="3"/></g>
 {label(70,25,f("loadForceN")+" N")}{label(250,25,n("effortForceN")+" N")}{label(160,165,"Pivot")}</>}
 case "ohms_circuit":{const series=p.topology==="series",rs=p.resistorsOhms as number[];return <>
 <path d={series?"M40 35H280V135H40Z":"M40 35H280V135H40Z M40 85H280"} fill="none" stroke="currentColor" strokeWidth="2"/>
 {rs.map((res,i)=><g key={i}><rect x={series?85+i*100:125} y={series?25:25+i*50} width="60" height="20" fill="var(--accent)" stroke="currentColor"/>{label(series?115+i*100:155,series?19:19+i*50,res+" Ω")}</g>)}
 {label(160,155,f("supplyVoltageV")+" V · "+p.topology)}{label(160,119,n("targetResistanceOhms")+" Ω selected")}</>}
 case "algebra_area":{const a=f("a"),b=f("b"),w=65+b*10,h=65+a*10;return <>
 <rect x="55" y="20" width={w} height={h} stroke="currentColor" fill="none"/><rect x="55" y="20" width="65" height="65" fill="var(--accent)" opacity=".35"/><path d={"M120 20V"+(20+h)+" M55 85H"+(55+w)} stroke="currentColor"/>
 {label(87,55,"z²")}{label(120+b*5,55,b+"z")}{label(87,85+a*5+4,a+"z")}{label(120+b*5,85+a*5+4,"ab")}
 {label(240,70,"z² + "+n("linearCoefficient")+"z")}{label(240,90,"+ "+n("constant"))}</>}
 case "coordinate_graph":{const points=graphPoints(p,s);return <>
 {Array.from({length:13},(_,i)=><path key={i} d={"M"+(160+(i-6)*12)+" 10V166 M88 "+(88+(i-6)*12)+"H232"} stroke="currentColor" opacity=".12"/>)}
 <path d="M88 88H232 M160 10V166" stroke="currentColor"/>
 <polyline points={points.map(q=>(160+q.x*12)+","+(88-q.y*12)).join(" ")} stroke="var(--accent)" strokeWidth="2" fill="none"/>
 {label(45,25,"y")}{label(248,90,"x")}</>}
 case "token_slot":return <>{[0,1,2].map(i=><g key={i}><rect x={12+i*104} y="60" width="96" height="50" rx="6" stroke="currentColor" fill="none"/>{label(60+i*104,90,String(s.tokens??"").split(",")[i]||"Slot "+(i+1))}</g>)}</>;
 }};
 return <svg data-scene="focus-region" role="img" aria-label={state.engineType.replaceAll("_"," ")+" diagram"} viewBox="0 0 320 180" width="100%" style={{maxHeight:250,outline:highlight?"2px solid var(--accent)":undefined}}>{parts()}</svg>;
}
export function SimulationPractice({owner,examLevel,buddyMode,audioEnabled,photoReview=false,remoteVoice=false,subjectFilter}:{owner?:string;examLevel:ExamLevel;buddyMode:BuddyMode;audioEnabled:boolean;photoReview?:boolean;remoteVoice?:boolean;subjectFilter?:"Physics"}){
 const topics=subjectFilter ? options.filter(option=>option.subject===subjectFilter) : options;
 const [engine,setEngine]=useState<EngineType>(subjectFilter ? "ohms_circuit" : "lever_moments");
 const [state,setState]=useState<SimulationState>();
 const [reply,setReply]=useState<TutorResponse>();
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[voice,setVoice]=useState(audioEnabled),[speaking,setSpeaking]=useState(false);
 const [drillDone,setDrillDone]=useState(false),[drillNotice,setDrillNotice]=useState("");
 const [image,setImage]=useState<File>(),[consent,setConsent]=useState(false),[photoResult,setPhotoResult]=useState<TutorResponse>();
 const request=useRef<AbortController|null>(null);
 const output=useRef<SpeechOutput|undefined>(undefined);
 const [voiceSource,setVoiceSource]=useState<SpeechSource>();
 useEffect(()=>()=>{request.current?.abort();output.current?.stop();},[]);
 const speak=(text:string,question:SimulationState,mode:"question"|"check"|"hint"|"why"|"remediate")=>{output.current?.stop();setVoiceSource(undefined);if(!voice||buddyMode==="OFF"){setSpeaking(false);return;}const player=remoteVoice?providerSpeech("/api/tutor/speech",{simulationState:question,mode},question.questionId+"/"+mode+"/"+text,undefined,setVoiceSource):deviceSpeech();output.current=player;if(player){player.speak(text,()=>setSpeaking(false),()=>setSpeaking(false),()=>setSpeaking(true));}};
 async function generate(){
  if(busy)return;setBusy(true);setNotice("");setReply(undefined);setDrillDone(false);setDrillNotice("");output.current?.stop();setSpeaking(false);
  const selected=topics.find(x=>x.id===engine)!;const controller=new AbortController();request.current=controller;
  try{const q=await send<SimulationState>("/api/generate-question",{examLevel,subject:examLevel==="NPSE"&&selected.subject==="Physics"?"IntegratedScience":selected.subject,topic:selected.title,engineType:engine},"POST",controller.signal);if(!controller.signal.aborted){setState(q);if(buddyMode==="GUIDED")speak(q.promptText,q,"question");}}catch(e){if(!controller.signal.aborted)setNotice((e as Error).message);}finally{if(!controller.signal.aborted)setBusy(false);}
 }
 function change(key:string,value:number|string){if(busy||!state)return;output.current?.stop();setSpeaking(false);setReply(undefined);setState({...state,studentState:{...state.studentState,[key]:value},lastAction:"edit"});}
 async function ask(mode:"check"|"hint"|"why"|"remediate"){
  if(!state||busy)return;if(state.attemptCount>=100&&mode==="check"){setNotice("Generate a new question to keep practicing.");return;}setBusy(true);setNotice("");setDrillNotice("");
  const next={...state,attemptCount:state.attemptCount+(mode==="check"?1:0),lastAction:mode};
  const controller=new AbortController();request.current=controller;
  try{let result=await send<TutorResponse>("/api/tutor",{simulationState:next,mode},"POST",controller.signal);if(controller.signal.aborted)return;if(drillDone&&mode!=="remediate")result={...result,remediationDrill:null};setState(next);setReply(result);if(buddyMode==="GUIDED"||mode!=="check"||result.isCorrect)speak(result.speechText,next,mode);}catch(e){if(!controller.signal.aborted)setNotice((e as Error).message);}finally{if(!controller.signal.aborted)setBusy(false);}
 }
 async function review(){
  if(!state||!image||!consent||busy)return;
  if(image.size>1000000||!["image/jpeg","image/png"].includes(image.type)){setNotice("Choose a PNG or JPEG under 1 MB.");return;}
  setBusy(true);setNotice("");setPhotoResult(undefined);
  const controller=new AbortController();request.current=controller;
  try{
    const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error("Could not read the photo."));reader.readAsDataURL(image);});
    if(controller.signal.aborted)return;
    const result=await send<TutorResponse>("/api/tutor",{simulationState:state,mode:"homework_review",imageBase64:data,photoConsent:true},"POST",controller.signal);
    if(!controller.signal.aborted){setPhotoResult(result);setImage(undefined);setConsent(false);}
  }catch(e){if(!controller.signal.aborted)setNotice((e as Error).message);}finally{if(!controller.signal.aborted)setBusy(false);}
 }
 const drill=reply?.remediationDrill&&!drillDone?reply.remediationDrill:null;
 const tokens=String(state?.studentState.tokens??"").split(",").filter(Boolean);
 const mood=busy?"thinking":speaking?"speaking":reply?.mood??"idle";
 return <section className="section-line">
  <div className="form-stack"><label>Choose a topic<select value={engine} disabled={busy} onChange={e=>setEngine(e.target.value as EngineType)}>{topics.map(o=><option key={o.id} value={o.id}>{o.title}</option>)}</select></label>
  <button className="button" type="button" disabled={busy} onClick={()=>void generate()}>{busy?"Preparing…":"Generate question"}</button></div>
  {notice&&<p role="alert">{notice}</p>}
  {state&&<div className="section-line">
    {buddyMode!=="OFF"&&<div className="buddy-controls"><BuddyFace mood={mood} pointDir={reply?.pointDir}/><label className="checkline"><input type="checkbox" checked={voice} onChange={e=>{const next=e.target.checked;setVoice(next);if(owner)void send("/api/v1/me/settings",{owner,audioEnabled:next},"PATCH").catch((err:Error)=>setNotice(err.message));if(!next){output.current?.stop();setSpeaking(false);}}}/>Tutor voice</label></div>}
    {remoteVoice&&speechNotice(voiceSource)&&<small role="status">{speechNotice(voiceSource)}</small>}
    <h2>{state.promptText}</h2>
    <Diagram state={state} highlight={!!reply?.canvasHighlight}/>
    <div className="form-stack">{controls[state.engineType].map(c=><label key={c.key}>{c.label}: <span>{Number(state.studentState[c.key]??c.min)}</span><input aria-label={c.label} type="range" min={c.min} max={c.max} step={c.step} value={Number(state.studentState[c.key]??c.min)} disabled={busy||!!drill||!!reply?.isCorrect} onChange={e=>change(c.key,Number(e.target.value))}/></label>)}
    {state.engineType==="token_slot"&&<div>{["gravity","force","mass"].map(token=><button className="outline-button" key={token} disabled={busy||!!drill||tokens.includes(token)||!!reply?.isCorrect} onClick={()=>change("tokens",[...tokens,token].join(","))}>{token}</button>)} <button className="text-button" disabled={busy||!!drill||!tokens.length||!!reply?.isCorrect} onClick={()=>change("tokens",tokens.slice(0,-1).join(","))}>Undo</button></div>}
    </div>
    {reply&&<p role="status">{reply.speechText}</p>}
    {drill?<div className="form-stack"><h3>One smaller step</h3><p>{drill.prompt}</p>{drill.options.map(option=><button className="outline-button" key={option} onClick={()=>{if(checkRemediation(state.engineType,option)){setDrillDone(true);setDrillNotice("Good work. Return to the original question.");setReply(undefined);}else setDrillNotice("Try another option.");}}>{option}</button>)}</div>:
    <div className="filter-row">{!reply?.isCorrect&&<button className="button" disabled={busy} onClick={()=>void ask("check")}>Check</button>}
    {buddyMode!=="OFF"&&(reply?.isCorrect?<button className="text-button" disabled={busy} onClick={()=>void ask("why")}>Why?</button>:<><button className="text-button" disabled={busy} onClick={()=>void ask("hint")}>Hint</button><button className="text-button" disabled={busy} onClick={()=>void ask("remediate")}>This is too hard</button></>)}</div>}
    {drillNotice&&<p role="status">{drillNotice}</p>}
    {photoReview&&buddyMode!=="OFF"&&<details><summary>Review handwritten working</summary><div className="form-stack">
      <small>Local adult review only. Crop out names, faces and personal information. The selected photo is sent to the configured AI provider, whose retention terms apply.</small>
      <label>Photo (PNG or JPEG, up to 1 MB)<input type="file" accept="image/png,image/jpeg" disabled={busy} onChange={e=>{setImage(e.target.files?.[0]);setPhotoResult(undefined);setConsent(false);}}/></label>
      <label className="checkline"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>I consent to send this cropped photo for review.</label>
      <button className="outline-button" disabled={busy||!consent||!image} onClick={()=>void review()}>Review photo</button>
      {photoResult&&<><p role="status">{photoResult.speechText}</p>{photoResult.reviewObservations?.map((line,i)=><p key={i}>{line}</p>)}<button className="text-button" disabled={busy} onClick={()=>void ask("hint")}>Review concept</button><button className="text-button" disabled={busy} onClick={()=>void ask("remediate")}>Work on a problem I missed</button></>}
    </div></details>}
    <small>Generated practice is separate from your saved syllabus progress.</small>
  </div>}
 </section>;
}
