import { AppError } from "./errors";

type VoiceRequest = { url: string; headers: Record<string,string>; payload: (text:string) => object };
export function voiceRequest(env: Record<string,string|undefined> = process.env): VoiceRequest | null {
  if(env.EDEN_TTS_MODE!=="provider") return null;
  if(env.EDEN_TTS_PROVIDER==="elevenlabs"){
    const key=env.ELEVENLABS_API_KEY, voice=env.ELEVENLABS_VOICE_ID;
    if(!key||!voice||!/^[A-Za-z0-9_-]{1,100}$/.test(voice))return null;
    return {url:"https://api.elevenlabs.io/v1/text-to-speech/"+encodeURIComponent(voice)+"?output_format=mp3_22050_32",
      headers:{"xi-api-key":key,"Content-Type":"application/json",Accept:"audio/mpeg"},
      payload:(text:string)=>({text,model_id:env.ELEVENLABS_MODEL_ID||"eleven_flash_v2_5"})};
  }
  if(!env.TTS_ENDPOINT||!env.TTS_API_KEY||!env.TTS_MODEL||!env.TTS_VOICE)return null;
  try{if(new URL(env.TTS_ENDPOINT).protocol!=="https:")return null;}catch{return null;}
  return {url:env.TTS_ENDPOINT,headers:{Authorization:"Bearer "+env.TTS_API_KEY,"Content-Type":"application/json",Accept:"audio/mpeg"},
    payload:(text:string)=>({model:env.TTS_MODEL,voice:env.TTS_VOICE,input:text,response_format:"mp3"})};
}
export async function synthesizeVoice(text:string,signal:AbortSignal,request=voiceRequest(),fetcher=fetch,maxLength=180){
  if(!request||!text.trim()||text.length>maxLength)throw new AppError("VOICE_UNAVAILABLE",403,"Use the device voice for this lesson.");
  const result=await fetcher(request.url,{method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),
    headers:new Headers(request.headers),body:JSON.stringify(request.payload(text))});
  if(result.status===401||result.status===403)throw new AppError("VOICE_CREDENTIALS",503,"Voice provider rejected the credentials.");
  if(result.status===429)throw new AppError("VOICE_LIMIT",429,"Cloud voice limit reached.");
  if(!result.ok||!result.headers.get("content-type")?.startsWith("audio/"))throw new AppError("VOICE_UNAVAILABLE",503,"Cloud voice is unavailable.");
  return new Response(result.body,{headers:{"Content-Type":"audio/mpeg","Cache-Control":"private, no-store"}});
}
