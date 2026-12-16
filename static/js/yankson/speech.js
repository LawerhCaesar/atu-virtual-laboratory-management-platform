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
        targetPhrase: request.phrase,
        language: request.context.language || "en-US",
        permissionAtRequest: request.context.permissionAtRequest ?? null,
        identity: request.context.identity || "unknown",
        recognitionEngine: request.context.recognitionEngine || "browser speech service",
        requestToEventMs: now() - request.requestedAt,
        timingMeaning: "Time from service request; acoustic onset not measured",
        code,
        errorCode: request.errorCode || null,
        captureConfiguration: request.recognition.captureConfiguration ? {...request.recognition.captureConfiguration} : null,
        audioCaptured: !!request.audioCaptured,
        soundDetected: !!request.soundDetected,
        speechDetected: !!request.speechDetected,
        monotonicMs: now(),
        ...detail,
      });
    }
    function finish(request, code, message, abort = false) {
      if (active !== request) return;
      progress({ code, audioCaptured: !!request.audioCaptured, soundDetected: !!request.soundDetected, speechDetected: !!request.speechDetected, interim: request.interim || "" });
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
        recognition.lang = context.language || "en-US";
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        recognition.onstart = () => {
          if (active !== request) return;
          request.started = true;
          timers.clearTimeout(request.startupTimer);
          report(request, "start");
          status("LISTENING", "Listening… say “" + phrase + "”.", true);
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
            if (name === "speechstart") request.speechDetected = true;
            report(request, name);
            progress({ code: name, audioCaptured: !!request.audioCaptured, soundDetected: !!request.soundDetected, speechDetected: !!request.speechDetected, interim: request.interim || "" });
          };
        }
        recognition.onresult = (response) => {
          if (active !== request || request.consumed) return;
          const updated = Array.from(response.results).slice(response.resultIndex || 0);
          const final = updated.find((item) => item.isFinal);
          if (!final) {
            request.interim = updated.filter((item) => !item.isFinal).map((item) => item[0]?.transcript || "").join(" ").trim();
            report(request, "interim", { transcript: request.interim });
            progress({ code: "interim", audioCaptured: !!request.audioCaptured, soundDetected: !!request.soundDetected, speechDetected: !!request.speechDetected, interim: request.interim });
            return;
          }
          request.consumed = true;
          const transcript = final[0].transcript;
          const detail = {
            phrase: transcript,
            normalized: normalize(transcript),
            matched: normalize(transcript) === normalize(phrase),
            requestId: request.id,
            mode,
            context,
            receivedMonotonicMs: now(),
          };
          report(request, "result", detail);
          finish(
            request,
            "RESULT",
            (detail.matched ? "MATCH" : "NO MATCH") +
              " — recognized “" +
              transcript +
              "”.",
            true,
          );
          result(detail);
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
          report(request, "end");
          if (active === request)
            finish(
              request,
              "NO_RESULT",
              request.speechDetected || request.interim
                ? "Speech was detected, but the browser returned no final transcript. No command was accepted. Retry or use on-device recognition if available."
                : request.audioCaptured
                  ? "Audio capture started, but the browser returned no final transcript. Check the microphone level and selected input, then retry."
                  : "Recognition ended without a final transcript or a reported audio-capture event. Check browser microphone access.",
            );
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
    return {
      start,
      cancel,
      get active() {
        return active;
      },
    };
  }
  return { normalize, create };
});
