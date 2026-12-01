/* AudioWorklet runs on the browser's audio thread. Send 40ms frames to the client. */
class EdenLiveMic extends AudioWorkletProcessor {
  constructor(){super();this.frame=new Float32Array(Math.round(sampleRate*.04));this.offset=0;}
  process(inputs){
    const channel=inputs[0]&&inputs[0][0];
    if(channel)for(const value of channel){
      this.frame[this.offset++]=value;
      if(this.offset===this.frame.length){this.port.postMessage(this.frame,[this.frame.buffer]);this.frame=new Float32Array(Math.round(sampleRate*.04));this.offset=0;}
    }
    return true;
  }
}
registerProcessor("eden-live-mic",EdenLiveMic);
