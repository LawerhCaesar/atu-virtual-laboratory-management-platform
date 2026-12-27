// Only installed on a student's explicitly task-linked lab page.
(() => {
  const box = document.getElementById('task-capture');
  const status = box.querySelector('[role=status]');
  let pending = Promise.resolve();
  if (box.dataset.module === 'core:yankson') {
    // Keep only numerical controller signals. No audio, transcripts or credentials.
    const rows = [];
    window.addEventListener('yankson:tick', ({detail}) => {
      const [time_s, state, authorized, starter, rpm_CAN, CAN_valid, event_code, run_supply, rpm_plant] = detail;
      if (time_s <= rows.at(-1)?.time_s) rows.length = 0;
      const previous = rows.at(-1)?.state;
      rows.push({time_s, state, authorized, starter, rpm_CAN, CAN_valid, event_code, run_supply, rpm_plant});
      if (rows.length > 1000) rows.shift();
      if (previous !== state && (state === 3 || state === 4)) {
        const [stepSeconds, shortHoldSeconds, longHoldSeconds, permissionSeconds] = window.YanksonLab.parameters;
        window.atuCapture({stepSeconds, shortHoldSeconds, longHoldSeconds, permissionSeconds}, rows);
      }
    });
  }
  function fields(source, out = Object.create(null), prefix = '', depth = 0) {
    for (const [key, value] of Object.entries(source || {})) {
      const name = (prefix + key).slice(0, 100);
      if (Object.keys(out).length >= 160) break;
      if (Number.isFinite(value) || typeof value === 'boolean') out[name] = value;
      else if (typeof value === 'string') out[name] = value.slice(0, 120);
      else if (depth < 3 && value && typeof value === 'object' &&
               (!Array.isArray(value) || (value.length <= 16 && value.every(Number.isFinite))))
        fields(value, out, name + '.', depth + 1);
    }
    return out;
  }
  window.atuCapture = (inputs, samples, project = row => row) => {
    try {
      const n = Math.min(101, samples.length);
      const rows = Array.from({length: n}, (_, i) =>
        fields(project(samples[Math.round(i * (samples.length - 1) / Math.max(n - 1, 1))])));
      const results = rows.at(-1);
      const traces = Object.create(null);
      for (const key of Object.keys(results)) {
        if (/^(time_?s|simulationtimeS?)$/i.test(key)) continue;
        const values = rows.map(row => row[key]);
        if (values.every(Number.isFinite) && new Set(values).size > 1) traces[key] = values;
        if (Object.keys(traces).length === 4) break;
      }
      const body = JSON.stringify({module: box.dataset.module, inputs: fields(inputs), results, traces});
      status.textContent = 'Saving run…';
      pending = pending.then(async () => {
        const response = await fetch(box.dataset.url, {method: 'POST', redirect: 'error', body,
          headers: {'Content-Type': 'application/json', 'X-CSRFToken': box.querySelector('input').value}});
        if (!response.ok || !(await response.json()).saved) throw new Error();
        status.textContent = 'Run saved. Return to your draft to check and submit it.';
      }).catch(() => { status.textContent = 'Run could not be saved. Check your sign-in and deadline, then repeat the run.'; });
    } catch {
      status.textContent = 'Capture unavailable. Export the results and attach them to your draft.';
    }
  };
})();
