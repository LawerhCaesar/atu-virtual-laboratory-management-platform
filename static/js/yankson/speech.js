/* Recognition lifecycle only. Engine authorization remains in practical.js. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.YanksonSpeech = api;
})(typeof globalThis === "undefined" ? this : globalThis, function () {
  const normalize = (value) =>
    value
      .normalize("NFKC")
      .toLocaleLowerCase("en")
      .replace(/[\p{P}\p{S}]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();

  function create({
    recognitionFactory,
    status,
    event,
    result,
    progress = () => {},
    preview = () => {},
    beforeStart = () => {},
    startupMs = 8000,
    sessionMs = 20000,
    timers = globalThis,
    now = () => performance.now(),
  }) {
    let active = null;
    let sequence = 0;

    function report(request, code, detail = {}) {
      event({
        requestId: request.id,
        mode: request.mode,
        runId: request.context.runId,
        hintsApplied: !!request.hintsApplied,
        speechOnsetMs: request.onset??null,
        finalLatencyMs: request.finalReceivedAt==null?null:request.finalReceivedAt-request.requestedAt,
        targetPhrase: request.phrase,
        language: request.context.language || "en-US",
        permissionAtRequest: request.context.permissionAtRequest ?? null,
        identity: request.context.identity || "unknown",
        recognitionEngine: request.context.recognitionEngine || "browser speech service",
        requestToEventMs: now() - request.requestedAt,
        timingMeaning: "Time from service request; acoustic onset not measured",
        code,
        errorCode: request.errorCode || null,
        browserMeter:request.meter?{...request.meter}:null,
        captureConfiguration: request.recognition.captureConfiguration ? {...request.recognition.captureConfiguration} : null,
        manualFinish: !!request.context.manualFinish,
        finishRequested: !!request.finishRequested,
        interimSeen: !!request.interimSeen,
        resultCallbacks: request.resultCallbacks || 0,
        audioCaptured: !!request.audioCaptured,
        soundDetected: !!request.soundDetected,
        speechDetected: !!request.speechDetected,
        monotonicMs: now(),
        ...detail,
      });
    }
    async function measure(request){
      let stream,audio,frame;
      const stats={inputPeak:0,clippedSamples:0,capturedSamples:0,source:"sampled browser microphone level"};
      request.meter=stats;
      request.stopMeter=()=>{
        if(frame)cancelAnimationFrame(frame);
        stream?.getTracks().forEach(track=>track.stop());
        if(audio)audio.close().catch(()=>{});
      };
      try{
        stream=await navigator.mediaDevices.getUserMedia({audio:true});
        if(active!==request)return request.stopMeter();
        audio=new AudioContext();
        const meter=audio.createAnalyser();
        audio.createMediaStreamSource(stream).connect(meter);
        const samples=new Float32Array(meter.fftSize);
        function read(){
          if(active!==request)return;
          meter.getFloatTimeDomainData(samples);
          for(const value of samples){
            stats.inputPeak=Math.max(stats.inputPeak,Math.abs(value));
            if(Math.abs(value)>=.9999)stats.clippedSamples++;
          }
          stats.capturedSamples+=samples.length;
          frame=requestAnimationFrame(read);
        }
        read();
      }catch{stats.unavailable=true;request.stopMeter();}
    }
    function finish(request, code, message, abort = false) {
      if (active !== request) return;
      request.stopMeter?.();
      preview("");
      progress({ code, audioCaptured: !!request.audioCaptured, soundDetected: !!request.soundDetected, speechDetected: !!request.speechDetected });
      active = null;
      timers.clearTimeout(request.startupTimer);
      timers.clearTimeout(request.endTimer);
      report(request, code, { message });
      status(code, message, false);
      if (abort) {
        try {
          request.recognition.abort();
        } catch {}
      }
    }
    function cancel(reason = "Cancelled by user.") {
      if (active) finish(active, "CANCELLED", reason, true);
    }
    function start(mode, phrase, context = {}) {
      if (active) return false;
      beforeStart();
      const request = {
        id: ++sequence,
        requestedAt: now(),
        mode,
        phrase,
        context,
        started: false,
        consumed: false,
      };
      try {
        request.recognition = recognitionFactory();
        if (!request.recognition)
          throw new Error("Speech recognition unavailable in this browser.");
        active = request;
        status(
          "REQUESTING",
          "Requesting recognition. Check the browser microphone prompt.",
          true,
        );
        report(request, "REQUESTING");
        progress({ code: "REQUESTING", audioCaptured: false, soundDetected: false, speechDetected: false, interim: "" });
        const recognition = request.recognition;
        if(context.meter)measure(request);
        recognition.lang = context.language || "en-US";
        recognition.continuous = !!context.manualFinish;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        if(context.hints && "phrases" in recognition && globalThis.SpeechRecognitionPhrase){
          try{
            recognition.phrases=[new globalThis.SpeechRecognitionPhrase(phrase,2)];
            request.hintsApplied=true;
          }catch{/* Continue unrestricted recognition without optional context. */}
        }
        recognition.onstart = () => {
          if (active !== request) return;
          request.started = true;
          timers.clearTimeout(request.startupTimer);
          report(request, "start");
          status("LISTENING", "Ready — say “" + phrase + "”." + (context.manualFinish ? " Then select Finish phrase." : ""), true);
        };
        for (const name of [
          "audiostart",
          "soundstart",
          "speechstart",
          "speechend",
          "soundend",
          "audioend",
        ]) {
          recognition["on" + name] = () => {
            if (active !== request) return;
            if (name === "audiostart") request.audioCaptured = true;
            if (name === "soundstart") request.soundDetected = true;
            if (name === "speechstart"){request.speechDetected=true;request.onset??=now()-request.requestedAt;}
            if (name === "speechstart") status("SPEECH", "Speech detected. Waiting for final words.", true);
            report(request, name);
            progress({ code: name, audioCaptured: !!request.audioCaptured, soundDetected: !!request.soundDetected, speechDetected: !!request.speechDetected, interimSeen: !!request.interimSeen });
          };
        }
        function submitFinal() {
          const transcript = request.finalText;
          if (!transcript || request.pendingInterim || request.consumed) return false;
          request.consumed = true;
          const detail = {
            phrase: transcript,
            normalized: normalize(transcript),
            matched: normalize(transcript) !== "" && normalize(transcript) === normalize(phrase),
            requestId: request.id, mode, context,
            receivedMonotonicMs: request.finalReceivedAt,
          };
          report(request, "result", detail);
          finish(request, "RESULT", (detail.matched ? "MATCH" : "NO MATCH") + " — recognized “" + transcript + "”.", true);
          result(detail);
          return true;
        }
        request.submitFinal = submitFinal;
        recognition.onresult = (response) => {
          if (active !== request || request.consumed) return;
          request.resultCallbacks = (request.resultCallbacks || 0) + 1;
          const items = Array.from(response.results || []);
          const finals = items.filter(item => item.isFinal);
          const partials = items.filter(item => !item.isFinal);
          request.pendingInterim = partials.length > 0;
          request.interimSeen ||= request.pendingInterim;
          // Provisional words are display-only: never place them in request state or evidence.
          preview(partials.map(item => item[0]?.transcript || "").join(" ").trim());
          request.finalText = finals.length && !request.pendingInterim && finals.every(item => item[0]?.transcript?.trim())
            ? finals.map(item => item[0].transcript.trim()).join(" ") : "";
          request.finalReceivedAt = request.finalText ? now() : null;
          report(request, "result-callback", { finalCount: finals.length, interimCount: partials.length });
          if (!context.manualFinish && request.finalText) submitFinal();
        };
        recognition.onnomatch = () =>
          finish(request, "NO_MATCH", "No matching speech was returned.", true);
        recognition.onerror = (error) => {
          request.errorCode = error.error;
          const explanations = {
            "not-allowed": "Microphone permission denied.",
            "audio-capture": "No usable microphone. Check the selected input.",
            "no-speech": "No speech detected by the recognition service. Run Test microphone and check the input level, then retry in Chrome or Edge.",
            network: "Speech service network failure. Check the connection or try on-device recognition if available in your browser.",
            aborted: "Listening cancelled.",
            "service-not-allowed": "Speech service unavailable.",
          };
          finish(
            request,
            "ERROR",
            (explanations[error.error] || "Recognition service error.") +
              " [" +
              error.error +
              "]",
            true,
          );
        };
        recognition.onend = () => {
          if (active !== request) return;
          report(request, "end");
          if (context.manualFinish && request.finishRequested && submitFinal()) return;
          finish(request, "NO_RESULT",
            request.pendingInterim ? "Incomplete result: provisional words were not final. No command was accepted. Retry with fresh permission." :
            context.manualFinish && !request.finishRequested ? "Manual retry ended without Finish phrase. No command was accepted." :
            request.speechDetected || request.interimSeen ? "Speech was detected, but no final transcript was returned. No command was accepted. Try Finish manually on next try, or set up on-device voice." :
            request.audioCaptured ? "Audio capture started, but no final words were returned. Check the selected microphone, then retry." :
            "Recognition ended without final words or an audio-capture event. Check browser microphone access.");
        };
        request.startupTimer = timers.setTimeout(
          () =>
            finish(
              request,
              "STARTUP_TIMEOUT",
              "Recognition has not started. The permission prompt may still be unanswered, or the service may be unavailable. Cancelled safely. Retry after checking both.",
              true,
            ),
          startupMs,
        );
        request.endTimer = timers.setTimeout(
          () =>
            finish(
              request,
              "SESSION_TIMEOUT",
              "Recognition timed out without a final result.",
              true,
            ),
          sessionMs,
        );
        status(
          "STARTING SERVICE",
          "Starting recognition service. Listening begins only after its start event.",
          true,
        );
        recognition.start();
        return true;
      } catch (error) {
        if (active === request)
          finish(
            request,
            "ERROR",
            "Could not start recognition: " + error.message,
            true,
          );
        else status("UNSUPPORTED", error.message, false);
        return false;
      }
    }
    function finishPhrase() {
      const request = active;
      if (!request?.context.manualFinish || request.finishRequested || !request.started) return false;
      request.finishRequested = true;
      report(request, "finish-requested");
      status("PROCESSING", "Finishing phrase… waiting for complete final words and recognition end.", true);
      try { request.recognition.stop(); }
      catch { finish(request, "ERROR", "Recognition could not finish this phrase. No command was accepted.", true); }
      return true;
    }
    return {
      start,
      finishPhrase,
      cancel,
      get active() {
        return active;
      },
    };
  }
  return { normalize, create };
});
