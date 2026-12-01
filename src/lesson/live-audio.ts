// ElevenLabs PCM frames are signed 16-bit little endian samples.
export function pcmRate(format:unknown):number|undefined {
  if(typeof format!=="string")return;
  const match=/^pcm_(16000|22050|24000|44100|48000)$/.exec(format);
  return match?Number(match[1]):undefined;
}
export function decodePcm(base64:string):Float32Array {
  const bytes=atob(base64);
  const values=new Float32Array(Math.floor(bytes.length/2));
  for(let i=0;i<values.length;i++){
    const n=bytes.charCodeAt(i*2)|(bytes.charCodeAt(i*2+1)<<8);
    values[i]=(n>32767?n-65536:n)/32768;
  }
  return values;
}
export function encodePcm(samples:Float32Array,fromRate:number,toRate:number):string {
  if(fromRate<=0||toRate<=0)return "";
  const count=Math.floor(samples.length*toRate/fromRate);
  let bytes="";
  for(let i=0;i<count;i++){
    const start=i*fromRate/toRate,end=(i+1)*fromRate/toRate;
    let sum=0,n=0;
    for(let j=Math.floor(start);j<Math.min(samples.length,Math.max(Math.floor(start)+1,Math.floor(end)));j++){sum+=samples[j];n++;}
    const v=Math.max(-1,Math.min(1,sum/Math.max(1,n)));
    const s=Math.round(v*(v<0?32768:32767));
    bytes+=String.fromCharCode(s&255,(s>>8)&255);
  }
  return btoa(bytes);
}
