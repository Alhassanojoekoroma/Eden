"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { encodePcm,decodePcm,pcmRate } from "@/lesson/live-audio";
import { send } from "./api";

export type LiveStatus="off"|"connecting"|"listening"|"thinking"|"speaking";
type Target={id:string;label:string};
type Ticket={signedUrl:string;lessonTitle:string;lessonPrompt:string;targets:Target[];maxSeconds:number};
type Session={
  controller:AbortController; socket?:WebSocket; stream?:MediaStream; audio?:AudioContext;
  mic?:AudioWorkletNode; sources:Set<AudioBufferSourceNode>; frame:number; timer?:ReturnType<typeof setTimeout>;
  nextTime:number; meter?:AnalyserNode; inputRate?:number; outputRate?:number;
};
const emitLevel=(level:number)=>window.dispatchEvent(new CustomEvent("eden-speech-level",{detail:level}));
function transmit(s:Session,data:object){
  if(s.socket?.readyState===WebSocket.OPEN)s.socket.send(JSON.stringify(data));
}
function clearOutput(s:Session){
  for(const node of s.sources){try{node.stop();}catch{/* already ended */}node.disconnect();}
  s.sources.clear();s.nextTime=s.audio?.currentTime??0;emitLevel(0);
}
export function LiveTutorCall({attemptId,lessonId,question,targets,feedback,passed,enabled,onStatus,onBegin,onPoint,onClear}:{
  attemptId:string;lessonId:string;question:string;targets:Target[];feedback?:"correct"|"incorrect";passed:boolean;
  enabled:boolean;onStatus:(s:LiveStatus)=>void;onBegin:()=>void;
  onPoint:(id:string)=>boolean;onClear:()=>void;
}){
  const [status,setStatus]=useState<LiveStatus>("off"),[notice,setNotice]=useState(""),[caption,setCaption]=useState("");
  const [consent,setConsent]=useState(false);
  const session=useRef<Session|null>(null);
  const currentLesson=useRef(lessonId);
  const handlers=useRef({onStatus,onPoint,onClear});
  useEffect(()=>{handlers.current={onStatus,onPoint,onClear};},[onStatus,onPoint,onClear]);
  const point=(id:string)=>handlers.current.onPoint(id);
  const clear=()=>handlers.current.onClear();
  const report=(s:LiveStatus)=>{setStatus(s);handlers.current.onStatus(s);};
  const close=useCallback((reason="")=>{
    const s=session.current;session.current=null;
    if(s){
      s.controller.abort();clearTimeout(s.timer);cancelAnimationFrame(s.frame);
      s.mic?.disconnect();s.stream?.getTracks().forEach(t=>t.stop());
      clearOutput(s);if(s.socket){s.socket.onclose=null;s.socket.onmessage=null;s.socket.onerror=null;s.socket.close();}
      void s.audio?.close().catch(()=>{});
    }
    setStatus("off");handlers.current.onStatus("off");handlers.current.onClear();setNotice(reason);
  },[]);
  const end=close;
  useEffect(()=>{
    const hidden=()=>{if(document.hidden)end("Call ended when the tab was hidden.");};
    document.addEventListener("visibilitychange",hidden);
    return()=>{document.removeEventListener("visibilitychange",hidden);end();};
  },[end]);
  useEffect(()=>{if(!enabled)end();},[enabled,end]);
  const lastFeedback=useRef<string|undefined>(undefined);
  useEffect(()=>{
    const s=session.current;
    if(!s||s.socket?.readyState!==WebSocket.OPEN||!s.inputRate)return;
    if(currentLesson.current!==lessonId){
      currentLesson.current=lessonId;
      lastFeedback.current=undefined;
      clearOutput(s);handlers.current.onClear();
      transmit(s,{type:"contextual_update",text:"The learner advanced. Current exercise: "+question+". Available scene targets: "+JSON.stringify(targets)});
      transmit(s,{type:"user_message",text:"Please introduce this next exercise and guide me without giving the answer."});
    }else if(feedback&&lastFeedback.current!==feedback){
      lastFeedback.current=feedback;
      transmit(s,{type:"contextual_update",text:feedback==="correct"?"The learner answered correctly. Encourage and wait for the next exercise.":"The learner's submitted answer was incorrect. Offer a small helpful hint, then ask what they think."});
      transmit(s,{type:"user_message",text:feedback==="correct"?"I got this question correct.":"I tried, but got it wrong. Help me understand the next step."});
    }else if(!feedback)lastFeedback.current=undefined;
  },[lessonId,question,targets,feedback]);
  async function start(){
    if(!consent||!enabled||session.current||passed)return;
    onBegin();setCaption("");setNotice("");setStatus("connecting");onStatus("connecting");
    const s:Session={controller:new AbortController(),sources:new Set(),frame:0,nextTime:0};session.current=s;
    try{
      const audio=s.audio=new AudioContext();
      await audio.resume();
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});
      if(session.current!==s){stream.getTracks().forEach(t=>t.stop());return;}
      s.stream=stream;
      await audio.audioWorklet.addModule("/eden-live-mic.js");
      if(session.current!==s)return;
      const ticket=await send<Ticket>("/api/v1/attempts/"+attemptId+"/live",{adultReviewConsent:true},"POST",s.controller.signal);
      if(session.current!==s)return;
      currentLesson.current=lessonId;
      lastFeedback.current=feedback;
      const socket=s.socket=new WebSocket(ticket.signedUrl);
      const analyser=s.meter=audio.createAnalyser();analyser.fftSize=256;analyser.connect(audio.destination);
      const mic=s.mic=new AudioWorkletNode(audio,"eden-live-mic");
      const silent=audio.createGain();silent.gain.value=0;mic.connect(silent);silent.connect(audio.destination);
      audio.createMediaStreamSource(stream).connect(mic);
      mic.port.onmessage=(event:MessageEvent<Float32Array>)=>{
        if(session.current!==s||!s.inputRate||socket.readyState!==WebSocket.OPEN)return;
        if(socket.bufferedAmount>256000){end("Connection too slow for live audio. Call ended.");return;}
        transmit(s,{user_audio_chunk:encodePcm(event.data,audio.sampleRate,s.inputRate)});
      };
      const wave=new Float32Array(analyser.fftSize);
      const meter=()=>{
        if(session.current!==s)return;
        analyser.getFloatTimeDomainData(wave);
        let sum=0;for(const n of wave)sum+=n*n;
        emitLevel(Math.min(100,Math.sqrt(sum/wave.length)*320));
        s.frame=requestAnimationFrame(meter);
      };
      s.frame=requestAnimationFrame(meter);
      socket.onopen=()=>{
        transmit(s,{type:"conversation_initiation_client_data",dynamic_variables:{
          lesson_title:ticket.lessonTitle,lesson_prompt:ticket.lessonPrompt,scene_targets:JSON.stringify(ticket.targets)
        }});
      };
      socket.onmessage=(event)=>{
        if(session.current!==s||typeof event.data!=="string")return;
        try{
          const data=JSON.parse(event.data);
          switch(data.type){
            case "conversation_initiation_metadata": {
              const info=data.conversation_initiation_metadata_event;
              s.inputRate=pcmRate(info?.user_input_audio_format);
              s.outputRate=pcmRate(info?.agent_output_audio_format);
              if(!s.inputRate||!s.outputRate){end("Set the ElevenLabs agent's input and output to PCM audio.");return;}
              clearTimeout(s.timer);s.timer=setTimeout(()=>end("Five-minute review limit reached."),Math.min(300,ticket.maxSeconds)*1000);
              report("listening");break;
            }
            case "ping":transmit(s,{type:"pong",event_id:data.ping_event?.event_id});break;
            case "user_transcript":report("thinking");break;
            case "agent_response":setCaption(String(data.agent_response_event?.agent_response??"").slice(0,800));break;
            case "agent_response_correction":setCaption(String(data.agent_response_correction_event?.corrected_agent_response??"").slice(0,800));break;
            case "audio":{
              if(!s.outputRate||typeof data.audio_event?.audio_base_64!=="string")break;
              const samples=decodePcm(data.audio_event.audio_base_64);
              if(!samples.length)break;
              if(s.sources.size>120){end("Audio connection fell behind.");return;}
              const buffer=audio.createBuffer(1,samples.length,s.outputRate);buffer.getChannelData(0).set(samples);
              const node=audio.createBufferSource();node.buffer=buffer;node.connect(analyser);
              s.nextTime=Math.max(audio.currentTime+.025,s.nextTime);
              node.start(s.nextTime);s.nextTime+=buffer.duration;s.sources.add(node);report("speaking");
              node.onended=()=>{s.sources.delete(node);node.disconnect();if(session.current===s&&!s.sources.size){emitLevel(0);report("listening");clear();}};
              break;
            }
            case "interruption":clearOutput(s);clear();report("listening");break;
            case "client_tool_call":{
              const tool=data.client_tool_call;
              const ok=tool?.tool_name==="point_at"&&typeof tool.parameters?.target_id==="string"&&point(tool.parameters.target_id);
              transmit(s,{type:"client_tool_result",tool_call_id:tool?.tool_call_id,result:ok?"Highlighted the requested scene target.":"That target is not available. Continue with spoken guidance.",is_error:!ok});
              break;
            }
            case "guardrail_triggered":end("The provider ended the session for safety.");break;
          }
        }catch{end("The live audio connection could not be processed.");}
      };
      socket.onerror=()=>end("ElevenLabs live connection failed.");
      socket.onclose=()=>{if(session.current===s)end("Live call disconnected. Start another if needed.");};
      s.timer=setTimeout(()=>end("Live connection timed out."),15000);
    }catch(error){
      if(session.current===s)close(error instanceof DOMException&&error.name==="NotAllowedError"?"Microphone permission is required.":error instanceof Error?error.message:"Unable to start the call.");
    }
  }
  if(!enabled&&status==="off")return null;
  return <section className="live-call" aria-label="Live tutor conversation">
    <div className="actions"><strong>Live conversation</strong><span role="status">{status==="off"?"Call off":status==="connecting"?"Connecting…":status==="thinking"?"Buddy is thinking…":status==="speaking"?"Buddy is speaking…":"Listening · speak naturally"}</span></div>
    {status==="off"?<>
      <label className="checkline"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> Adult local review only. My live microphone audio is sent to ElevenLabs; provider retention settings apply.</label>
      <button type="button" className="outline-button" disabled={!consent||passed} onClick={()=>void start()}>Start live call</button>
    </>:<button type="button" className="outline-button" onClick={()=>close("Call ended.")}>End live call</button>}
    {caption&&<p role="status">{caption}</p>}{notice&&<p role="status">{notice}</p>}
    <small>Five minutes per call. Three starts per day. No microphone recording is saved by EDEN.</small>
  </section>;
}
