import { simulateEvents, standardStop, codes } from './events.mjs';
import { createCluster, readyState, playbackTimer } from './cluster.mjs';

export function eventView(root, reset) {
  const $ = (id) => document.getElementById('ev-' + id);
  const panel = $('panel'),
    mode = $('mode'),
    rows = $('rows'),
    cursor = $('cursor');
  const cluster = createCluster(
    $('cluster'),
    new URL('../../images/micro-hybrid/genesis-cluster.jpg', import.meta.url).href,
  );
  let result, settings, cues;
  const timer = playbackTimer();
  function pause() {
    timer.pause();
    $('play').textContent = 'Play trace';
  }
  $('play').onclick = () => {
    if (timer.running) {
      pause();
      return;
    }
    if (+cursor.value === +cursor.max) {
      cursor.value = -1;
      draw();
    }
    if (+cursor.value < 0) {
      cursor.value = 0;
      draw();
    }
    $('play').textContent = 'Pause trace';
    timer.start(() => {
      cursor.stepUp();
      draw();
      if (+cursor.value === +cursor.max) pause();
    }, 500);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  window.addEventListener('pagehide', pause);
  const fields = {
    durationS: 'Actual (s)',
    forecastS: 'Forecast (s)',
    speedKmh: 'Speed (km/h)',
    brakePct: 'Brake (%)',
    acceleratorPct: 'Accelerator (%)',
    ready: 'Ready',
    fault: 'Fault',
    changeS: 'Change at (s)',
    change: 'Change',
    newLoadW: 'New load (W)',
  };
  function add(duration = 30) {
    if (rows.children.length >= 20) return;
    const row = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.className = 'h6';
    row.append(legend);
    for (const [key, title] of Object.entries(fields)) {
      const label = document.createElement('label');
      label.textContent = title;
      const input = document.createElement(key === 'change' ? 'select' : 'input');
      input.name = key;
      if (key === 'change') {
        for (const [value, name] of Object.entries({
          none: 'None',
          load: 'Load',
          accelerate: 'Accelerate',
          release: 'Release brake',
          fault: 'Fault',
          unready: 'Not ready',
        }))
          input.add(new Option(name, value));
        input.className = 'form-select';
      } else if (typeof standardStop[key] === 'boolean') {
        input.type = 'checkbox';
        input.checked = standardStop[key];
        input.className = 'form-check-input ms-2';
      } else {
        input.type = 'number';
        input.step = 'any';
        input.value = ['durationS', 'forecastS'].includes(key) ? duration : standardStop[key];
        input.className = 'form-control';
      }
      label.append(input);
      row.append(label);
    }
    rows.append(row);
    legend.textContent = 'Stop ' + rows.children.length;
  }
  let captured;
  function captureRun() {
    if (!result || captured === result || !window.atuCapture) return;
    captured = result;
    const stops = Object.fromEntries(result.schedule.map((row, i) => ['stop' + (i + 1), row]));
    window.atuCapture({...result.settings, ...stops}, result.events.length ? result.events : [result.summary],
      row => ({...row, summary: result.summary}));
  }
  function draw() {
    if (!result) return;
    const e = result.events[+cursor.value];
    const empty = !result.events.length;
    if (!empty && +cursor.value === result.events.length - 1) captureRun();
    $('jump').selectedIndex = e ? e.stop : 0;
    $('prev').disabled = !e;
    $('next').disabled = empty || +cursor.value === result.events.length - 1;
    $('play').disabled = empty;
    cursor.disabled = empty;
    $('marker').style.visibility = e ? 'visible' : 'hidden';
    const usedG = e?.hybridG ?? result.events[0]?.hybridG ?? settings.movingFuelG;
    const fuel = Math.max(0, settings.initialFuelL - usedG / (1000 * settings.fuelDensityKgPerL));
    if (!e) {
      cluster.update(readyState({
        socPct: settings.initialSocPct,
        voltageV: settings.batteryNominalVoltageV,
        projectedFuelL: fuel,
        projectedFuelPct: (100 * fuel) / settings.fuelCapacityL,
      }));
      cluster.setIndicators({ starter: 'off', engine: 'off' });
      $('reading').textContent = 'Ready · 0 km/h · 0 rpm · Engine OFF · Starter inactive' +
        (empty ? ' · No stops scheduled.' : '');
      return;
    }
    const off = ['Engine off', 'Protection', 'Cranking blocked'].includes(e.state);
    cluster.update({
      ...e,
      off,
      starter: e.restart,
      phase: e.restart ? 3 : off ? 2 : e.speedKmh ? 4 : 1,
      rpm: e.restart ? cues.crankingRpm : off ? 0 : e.speedKmh ? cues.movingRpm : cues.idleRpm,
      projectedFuelL: fuel,
      projectedFuelPct: (100 * fuel) / settings.fuelCapacityL,
    });
    cluster.setIndicators({ starter: e.restart ? 'on' : 'off', engine: off ? 'off' : 'on' });
    $('reading').textContent =
      'Stop ' +
      e.stop +
      ' · ' +
      e.timeS.toFixed(2) +
      ' s · ' +
      e.state +
      ' · ' +
      e.socPct.toFixed(3) +
      '% SOC · ' +
      e.voltageV.toFixed(2) +
      ' V · ' +
      e.currentA.toFixed(1) +
      ' A · ' +
      e.loadW +
      ' W · Brake ' +
      e.brakePct +
      '% · Accelerator ' +
      e.acceleratorPct +
      '% · ' +
      (e.restart ? 'Start pulse' : e.permission ? 'Stop granted' : 'No stop command') +
      ' · ' +
      (e.code ? e.code + ' ' + codes[e.code] : 'No inhibit') +
      ' ' +
      e.failures
        .map((n) => codes[n])
        .filter((x) => x !== codes[e.code])
        .join(', ') +
      ' · Conventional ' +
      e.conventionalG.toFixed(2) +
      ' g · Hybrid ' +
      e.hybridG.toFixed(2) +
      ' g · Saved ' +
      e.savingG.toFixed(2) +
      ' g';
    $('marker').setAttribute('x1', (600 * e.timeS) / result.summary.timeS);
    $('marker').setAttribute('x2', (600 * e.timeS) / result.summary.timeS);
  }
  function refresh(values = settings, display = cues) {
    pause();
    settings = values;
    cues = display;
    const active = mode.value === 'events';
    panel.hidden = !active;
    for (const id of [
      'micro-save',
      'micro-export',
      'micro-compare',
      'micro-results',
      'micro-decision',
      'micro-display-settings',
    ])
      document.getElementById(id).hidden = active;
    document.querySelector('[aria-labelledby="micro-animation-title"]').hidden = active;
    root.querySelector('.micro-toolbar a').hidden = active;
    for (const key of ['numberOfStops', 'stopDurationS'])
      document.getElementById('micro-input-' + key).closest('.fuel-input').hidden = active;
    if (!active) return;
    const schedule = Array.from(rows.children, (row) =>
      Object.fromEntries(
        Array.from(row.elements, (x) => [
          x.name,
          x.type === 'checkbox' ? x.checked : x.type === 'number' ? x.valueAsNumber : x.value,
        ]),
      ),
    );
    try {
      result = simulateEvents(
        { ...settings, numberOfStops: schedule.length, stopDurationS: schedule[0]?.durationS ?? 1 },
        schedule,
      );
    } catch (err) {
      result = null;
      $('summary').textContent = err.message;
    }
    $('output').hidden = !result;
    $('export').disabled = !result;
    if (!result) return;
    const s = result.summary;
    $('summary').textContent =
      (s.blocked ? 'Cranking blocked. Trace stopped. ' : '') +
      s.restarts +
      ' restarts · ' +
      s.offTimeS.toFixed(2) +
      ' s off · ' +
      s.socPct.toFixed(3) +
      '% final SOC · ' +
      s.savingG.toFixed(3) +
      ' g saved · ' +
      s.rechargeEquivalentG.toFixed(3) +
      ' g recharge equivalent';
    cursor.max = Math.max(0, result.events.length - 1);
    cursor.value = -1;
    const list = $('jump');
    list.replaceChildren(new Option('Ready', '-1'));
    result.events.forEach((e, i) => {
      if (e.state === 'Eligibility check')
        list.add(
          new Option('Stop ' + e.stop + ' · ' + (e.failures.length ? codes[e.code] : 'Permitted'), i + 1),
        );
    });
    for (const [id, key] of [
      ['soc', 'socPct'],
      ['saving', 'savingG'],
    ]) {
      const values = result.events.map((e) => e[key]),
        low = Math.min(...values),
        span = Math.max(0.01, Math.max(...values) - low);
      $(id).setAttribute(
        'points',
        result.events
          .map(
            (e) =>
              (600 * e.timeS) / s.timeS + ',' + ((id === 'soc' ? 64 : 139) - (55 * (e[key] - low)) / span),
          )
          .join(' '),
      );
    }
    draw();
  }
  $('jump').onchange = () => {
    pause();
    cursor.value = $('jump').value;
    draw();
  };
  cursor.oninput = () => {
    pause();
    draw();
  };
  $('prev').onclick = () => {
    pause();
    cursor.stepDown();
    draw();
  };
  $('next').onclick = () => {
    pause();
    cursor.stepUp();
    draw();
  };
  $('add').onclick = () => {
    add();
    refresh();
  };
  $('remove').onclick = () => {
    rows.lastElementChild?.remove();
    refresh();
  };
  $('mixed').onclick = () => {
    rows.replaceChildren();
    [3, 7, 15, 30].forEach(add);
    refresh();
  };
  rows.oninput = () => refresh();
  mode.onchange = reset;
  function defaults() {
    rows.replaceChildren();
    for (let n = 0; n < 6; n++) add();
  }
  defaults();
  document.getElementById('micro-reset').addEventListener('click', () => {
    defaults();
    refresh();
  });
  $('export').onclick = () => {
    if (!result) return;
    captureRun();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(result)], { type: 'application/json' }));
    a.download = 'stop-start-events.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return refresh;
}
