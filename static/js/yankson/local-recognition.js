/* Same-origin, on-device Vosk recognition. No audio upload or forced vocabulary. */
(function(root){
  let loaded=null, pending=null;
  async function prepare(libraryURL, modelURL){
    if(loaded?.ready)return loaded;
    if(pending)return pending;
    pending=(async()=>{
      if(!root.Vosk)await new Promise((resolve,reject)=>{
        const script=document.createElement('script');script.src=libraryURL;
        script.onload=resolve;script.onerror=()=>reject(new Error('Voice software could not download. Check your connection and retry.'));
        document.head.append(script);
      });
      const model=new root.Vosk.Model(modelURL,-1);
      await new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>{model.terminate();reject(new Error('Voice model setup timed out. Check free browser storage and retry.'));},90000);
        function end(error){clearTimeout(timeout);if(error){model.terminate();reject(error);}else resolve();}
        model.on('load',message=>end(message.result?null:new Error('Voice model could not load.')));
        model.on('error',message=>end(new Error(message.error||'Voice model failed.')));
      });
      loaded=model;return model;
    })().finally(()=>pending=null);
    return pending;
  }
  class Recognition {
    constructor(){this.cancelled=false;this.started=false;}
    start(){
      if(!loaded?.ready)throw new Error('Set up on-device voice before listening.');
      this.cancelled=false;
      this.open().catch(error=>{
        if(this.cancelled)return;
        this.onerror?.({error:({NotAllowedError:'not-allowed',NotFoundError:'audio-capture',NotReadableError:'audio-capture'})[error.name]||'recognition-failed',message:error.message});
        this.abort();
      });
    }
    async open(){
      // Keep short command consonants intact; browser AGC can amplify this
      // input into clipping and differs across platforms. Use a quiet input.
      const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});
      if(this.cancelled){stream.getTracks().forEach(t=>t.stop());return;}
      this.stream=stream;
      this.context=new (root.AudioContext||root.webkitAudioContext)({sampleRate:16000});
      await this.context.resume();
      if(this.cancelled)return;
      const settings=stream.getAudioTracks()[0]?.getSettings?.()||{};
      this.captureConfiguration={streamSampleRate:settings.sampleRate??null,recognitionSampleRate:this.context.sampleRate,autoGainControl:settings.autoGainControl??null,echoCancellation:settings.echoCancellation??null,noiseSuppression:settings.noiseSuppression??null,inputPeak:0,clippedSamples:0,capturedSamples:0};
      this.recognizer=new loaded.KaldiRecognizer(this.context.sampleRate);
      this.recognizer.on('partialresult',message=>{
        if(this.cancelled)return;
        const text=message.result.partial||'';
        if(!text)return;
        if(!this.heardSpeech){this.heardSpeech=true;this.onspeechstart?.();}
        this.onresult?.({resultIndex:0,results:[Object.assign([{transcript:text}],{isFinal:false})]});
      });
      this.recognizer.on('result',message=>{
        if(this.cancelled)return;
        const text=message.result.text?.trim();
        if(text)this.onresult?.({resultIndex:0,results:[Object.assign([{transcript:text}],{isFinal:true})]});
      });
      this.recognizer.on('error',message=>{
        if(!this.cancelled){this.onerror?.({error:'recognition-failed',message:message.error});this.abort();}
      });
      this.source=this.context.createMediaStreamSource(stream);
      // The recognizer runs in a worker; this node only forwards microphone blocks.
      this.processor=this.context.createScriptProcessor(4096,1,1);
      this.silent=this.context.createGain();this.silent.gain.value=0;
      this.processor.onaudioprocess=event=>{
        if(this.cancelled)return;
        const data=event.inputBuffer.getChannelData(0);
        let peak=0;
        for(const value of data){const absolute=Math.abs(value);peak=Math.max(peak,absolute);if(absolute>=.9999)this.captureConfiguration.clippedSamples++;}
        this.captureConfiguration.inputPeak=Math.max(this.captureConfiguration.inputPeak,peak);
        this.captureConfiguration.capturedSamples+=data.length;
        if(!this.heardSound&&peak>.01){this.heardSound=true;this.onsoundstart?.();}
        try{this.recognizer.acceptWaveform(event.inputBuffer);}catch(error){this.onerror?.({error:'recognition-failed',message:error.message});this.abort();}
      };
      this.source.connect(this.processor);this.processor.connect(this.silent);this.silent.connect(this.context.destination);
      this.started=true;this.onstart?.();if(!this.cancelled)this.onaudiostart?.();
      stream.getTracks().forEach(track=>track.addEventListener('ended',()=>{if(!this.cancelled){this.onerror?.({error:'audio-capture'});this.abort();}}));
    }
    abort(){
      if(this.cancelled)return;
      this.cancelled=true;
      if(this.processor)this.processor.onaudioprocess=null;
      for(const node of [this.source,this.processor,this.silent])node?.disconnect();
      this.stream?.getTracks().forEach(track=>track.stop());
      this.recognizer?.remove();this.recognizer=null;
      this.context?.close().catch(()=>{});
      if(this.started)this.onaudioend?.();
      this.onend?.();
    }
  }
  root.YanksonLocalSpeech={prepare,Recognition,get ready(){return !!loaded?.ready;}};
  root.addEventListener('pagehide',()=>{loaded?.terminate();loaded=null;});
})(globalThis);
