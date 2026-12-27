export async function mountGuide(help) {
  function attach(target, title, text) {
    if (!target) return;
    const label = target.closest("label");
    if (label) {
      const wrapper = document.createElement("div");
      wrapper.className = "ya-field-help";
      label.before(wrapper);
      wrapper.append(label, help(title, text));
    } else if (target.id === 'yp-hold') {
      target.parentElement.classList.add('ys-contact-with-help');
      target.parentElement.append(help(title,text));
    } else target.after(help(title, text));
  }
  const section = document.createElement("section");
  section.className = "content-panel ya-guide";
  section.id = "ya-learning";
  const heading = document.createElement("h2");
  heading.textContent = "Learning guide and reference evidence";
  section.append(heading);
  (document.querySelector("#ys-workbench") || document.querySelector("#ys-results")).after(section);
  try {
    const response = await fetch(
      window.YanksonAssetURL("./learning-guide.json", import.meta.url),
      {signal:AbortSignal.timeout(8000)},
    );
    if (!response.ok) throw Error("Guide unavailable");
    const data = await response.json();
    const intro = document.createElement("p");
    intro.textContent =
      "Start with the simple walkthrough, then use the circuit equations, test cases and complete signal glossary. The downloadable guide contains the same material.";
    if (window.YanksonLearning) {
      intro.textContent = "Choose a practice match or verify your device. Test spoken command checks the words only. For a voice start, release after half a second, press Enable mic and say Hey Start after Ready. A continuous 1.50 s hold requests a direct start. Use Advanced inputs for the worksheets and sensor faults. Save each trial before resetting. The original PDF describes the standard layout.";
      data.sections = data.sections.map(([title,paragraphs])=>[title, paragraphs.filter(text=>
        !text.startsWith("From 22 November") && !text.startsWith("Simulation and device controls") && !text.startsWith("Use Collapse inputs")
      ).map(text=>text.replace("initially Start","initially Hey Start").replace("Keep Start as","Keep Hey Start as"))]);
    }
    if (document.getElementById('signal-template')) {
      data.sections.unshift(['Follow the signals', [
        'Start on Engine. Switch to Circuit to follow K1 and K2. Changing views keeps the same model clock. Each control step is 0.01 seconds.',
        'In Trigger wheels choose the pickup on each shaft. Hall switches high or low. An inductive pickup produces a wave. ECU signals marks each timed edge in gold. The wide cam tooth identifies the cycle.',
        'Choose Replay, then Timing details in ECU signals. Step to a gap, a wide tooth or the next edge. A normal crank pitch spans 30 degrees. The gap spans 60 degrees. Changing a pickup in replay leaves your recorded readings unchanged.',
        'Select a byte pair to pause and inspect CAN data. The teaching frame 0x180 carries estimated speeds and angles every 20 ms. FF FF means unavailable. The separate control frame 0x100 is used for starting.',
        'Use More views to open the oscilloscope, components or fault diagnosis. Save your baseline, pause, choose a fault and repeat the start. Select No fault for recovery. Previous recordings without the new profile retain their original data.'
      ]]);
    }
    const link = document.createElement("a");
    link.className = "btn btn-outline-primary";
    link.textContent = "Download complete learning guide (PDF)";
    link.href = window.YanksonAssetURL(
      "./authenticated-starting-learning-guide.pdf",
      import.meta.url,
    );
    link.download = "Authenticated-Engine-Starting-Learning-Guide.pdf";
    section.append(intro, link);
    for (const [title, paragraphs] of data.sections) {
      const details = document.createElement("details"),
        summary = document.createElement("summary");
      summary.textContent = title;
      details.append(summary);
      for (const text of paragraphs) {
        const p = document.createElement("p");
        p.textContent = text;
        details.append(p);
      }
      section.append(details);
    }
    for (const [title, items] of [
      ["Controller parameter glossary", data.parameters],
      ["All 28 output signals", data.outputs],
    ]) {
      const details = document.createElement("details"),
        summary = document.createElement("summary"),
        dl = document.createElement("dl");
      summary.textContent = title;
      for (const item of items) {
        const dt = document.createElement("dt"),
          dd = document.createElement("dd");
        dt.textContent =
          item[0] + (item.length === 3 ? " · default " + item[1] : "");
        dd.textContent = item.at(-1);
        dl.append(dt, dd);
      }
      details.append(summary, dl);
      section.append(details);
    }
    const refs = document.createElement("details"),
      summary = document.createElement("summary");
    summary.textContent = "Reference evidence and scope";
    refs.append(summary);
    for (const [label, url] of data.references) {
      const p = document.createElement("p"),
        a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = label;
      p.append(a);
      refs.append(p);
    }
    section.append(refs);
    const inline = [
      [
        "#yp-hold",
        "Contact pad",
        "After device verification, this separate screen control measures short or long contact duration. It is not the computer fingerprint sensor.",
      ],
      [
        "#ya-verify",
        "Device verification",
        "Requests this operating system’s authenticator. It may use a fingerprint, face or PIN. Only a server-verified signed response grants lab identity.",
      ],
      [
        "#yp-listen",
        "Listen",
        "After a matched short contact grants permission, enable the actual microphone recognition service and say the whole active phrase.",
      ],
      [
        "#ys-recover",
        "Recover",
        "After repairing the cause, deliberately clear a latched controller fault. It does not replace an open fuse.",
      ],
      [
        "#ys-rpm",
        "RPM override",
        "A chosen test speed replaces plant speed for feedback experiments; it is not measured engine speed.",
      ],
      [
        "#ys-load",
        "Resisting torque",
        "Additional opposing torque in the virtual engine, in newton metres. More load can prevent running qualification.",
      ],
    ];
    for (const [selector, title, text] of inline) {
      const target = document.querySelector(selector);
      attach(target, title, text);
    }
    for (let i = 0; i < data.parameters.length; i++) {
      const target = document.querySelector("#yp-param-" + i);
      attach(
        target,
        data.parameters[i][0],
        data.parameters[i][2] +
          (target
            ? " Allowed range: " +
              target.min +
              " to " +
              target.max +
              ". Units are shown in the input label."
            : ""),
      );
    }
    for (const key of [
      "ys-time",
      "ys-state",
      "ys-auth",
      "ys-outputs",
      "ya-command",
      "ya-can",
      "ya-levels",
      "ya-binary",
    ]) {
      const target = document.getElementById(key);
      if (target)
        target.after(
          help(
            key === "ys-time" ? "Model time" : key.replace(/^(ys|ya)-/, ""),
            key === "ya-binary"
              ? "UTF-8 encoding of the recognized words. These are text bytes, not raw microphone audio."
              : key === "ya-levels"
                ? "Entered static CAN test voltages and combined resistance. No waveform or real bus measurement is being claimed."
                : key === "ya-command"
                  ? "Requested command and sampled authorization result. A matching phrase alone does not bypass permissions, CAN or power checks."
                  : key === "ya-can"
                    ? "Last accepted RPM value, raw count and freshness. A retained number may be invalid; read the flags."
                    : "Read the matching signal definition in All 28 output signals below. Model time uses a fixed 0.01 second step.",
          ),
        );
    }
  } catch {
    const p = document.createElement("p");
    p.textContent =
      "The guide could not load. Reload the page or use the downloadable guide provided with the review.";
    section.append(p);
  }
}
