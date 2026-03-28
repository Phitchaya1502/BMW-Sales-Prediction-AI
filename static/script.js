/* ═══════════════════════════════════════════════════════
   BMW Sales Prediction AI — script.js
   Handles: Navbar · Particles · Scroll reveal · Chart
            Prediction form · Network diagram · Presets
═══════════════════════════════════════════════════════ */

'use strict';

/* ────────────────────────────────────────────────
   METRICS (from training run — shown in UI)
──────────────────────────────────────────────── */
const METRICS = {
  r2:   0.0439,
  mse:  9806018,
  rmse: 3131.5,
  mae:  2663.4,
};

/* ────────────────────────────────────────────────
   PRESETS
──────────────────────────────────────────────── */
const PRESETS = {
  europe_x5: { year:2025, month:6,  region:'Europe',      model:'X5',      price:70000, gdp:2.5,  fuel:1.20, premium:18.0, bev:0.15 },
  china_ix:  { year:2025, month:12, region:'China',        model:'iX',      price:74849, gdp:2.7,  fuel:1.33, premium:14.4, bev:0.20 },
  usa_3s:    { year:2024, month:3,  region:'USA',          model:'3 Series',price:48000, gdp:2.5,  fuel:1.30, premium:19.0, bev:0.12 },
  row_mini:  { year:2023, month:8,  region:'RestOfWorld',  model:'MINI',    price:43000, gdp:4.2,  fuel:0.97, premium:6.3,  bev:0.01 },
};

/* ────────────────────────────────────────────────
   NAVBAR
──────────────────────────────────────────────── */
(function initNavbar() {
  const navbar  = document.getElementById('navbar');
  const burger  = document.getElementById('hamburger');
  const mMenu   = document.getElementById('mobileMenu');

  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 40);
  }, { passive: true });

  burger.addEventListener('click', () => {
    const open = mMenu.classList.toggle('open');
    burger.textContent = open ? '✕' : '☰';
  });

  mMenu.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => {
      mMenu.classList.remove('open');
      burger.textContent = '☰';
    });
  });
})();

function scrollToTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }

/* ────────────────────────────────────────────────
   SCROLL REVEAL
──────────────────────────────────────────────── */
(function initReveal() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -55px 0px' });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
})();

/* ────────────────────────────────────────────────
   PARTICLE CANVAS
──────────────────────────────────────────────── */
(function initParticles() {
  const canvas = document.getElementById('particleCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W, H, particles;

  function resize() {
    W = canvas.width  = canvas.offsetWidth;
    H = canvas.height = canvas.offsetHeight;
  }

  function mkP() {
    return {
      x:       Math.random() * W,
      y:       Math.random() * H,
      vy:     -(Math.random() * .55 + .25),
      size:    Math.random() * 2.2 + .4,
      alpha:   0,
      maxA:    Math.random() * .5 + .1,
      life:    Math.floor(Math.random() * 200),
      maxLife: Math.random() * 180 + 100,
    };
  }

  function tick() {
    ctx.clearRect(0, 0, W, H);
    particles.forEach((p, i) => {
      p.life++; p.y += p.vy;
      const prog = p.life / p.maxLife;
      p.alpha = prog < .2 ? p.maxA * (prog / .2)
              : prog > .7 ? p.maxA * (1 - (prog - .7) / .3)
              : p.maxA;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0,255,136,${p.alpha})`;
      ctx.fill();
      if (p.life >= p.maxLife) particles[i] = mkP();
    });
    requestAnimationFrame(tick);
  }

  resize();
  particles = Array.from({ length: 55 }, mkP);
  tick();
  window.addEventListener('resize', resize, { passive: true });
})();

/* ────────────────────────────────────────────────
   METRICS (fill metric cards)
──────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  const el = (id) => document.getElementById(id);
  if (el('m_r2'))   el('m_r2').textContent   = METRICS.r2.toFixed(4);
  if (el('m_mse'))  el('m_mse').textContent  = METRICS.mse.toLocaleString();
  if (el('m_rmse')) el('m_rmse').textContent = METRICS.rmse.toFixed(1);
  if (el('m_mae'))  el('m_mae').textContent  = METRICS.mae.toFixed(1);
});

/* ────────────────────────────────────────────────
   CHART.JS — Actual vs Predicted
──────────────────────────────────────────────── */
(function initChart() {
  const canvas = document.getElementById('salesChart');
  if (!canvas || typeof Chart === 'undefined' || typeof CHART_DATA === 'undefined') return;

  Chart.defaults.color = 'rgba(255,255,255,0.38)';
  Chart.defaults.font.family = "'Poppins', sans-serif";

  function makeGradient(ctx, r, g, b) {
    const grad = ctx.chart.ctx.createLinearGradient(0, 0, 0, 320);
    grad.addColorStop(0, `rgba(${r},${g},${b},.22)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    return grad;
  }

  /* compute sensible Y min: floor to nearest 1000 below min value */
  function yMin(data1, data2) {
    const all = [...data1, ...data2].filter(v => v != null);
    if (!all.length) return 0;
    const mn = Math.min(...all);
    return Math.max(0, Math.floor(mn / 1000) * 1000 - 1000);
  }

  window._salesChart = new Chart(canvas, {
    type: 'line',
    data: {
      labels: CHART_DATA.labels,
      datasets: [
        {
          label: 'Actual',
          data:  CHART_DATA.actual,
          borderColor: '#00FF88',
          backgroundColor: ctx => makeGradient(ctx, 0, 255, 136),
          fill: true, borderWidth: 2.5, tension: 0.42,
          pointBackgroundColor: '#00FF88', pointRadius: 5, pointHoverRadius: 8,
        },
        {
          label: 'Predicted (MLP)',
          data:  CHART_DATA.predicted,
          borderColor: '#3b82f6',
          backgroundColor: ctx => makeGradient(ctx, 59, 130, 246),
          fill: true, borderWidth: 2, borderDash: [6, 4], tension: 0.42,
          pointBackgroundColor: '#3b82f6', pointRadius: 4, pointHoverRadius: 7,
        },
      ],
    },
    options: {
      responsive: true,
      animation: { duration: 800, easing: 'easeInOutQuart' },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(11,11,11,.96)',
          borderColor: 'rgba(255,255,255,.1)',
          borderWidth: 1,
          titleColor: '#00FF88',
          bodyColor:  'rgba(255,255,255,.7)',
          padding: 12,
          callbacks: {
            label: ctx => ` ${ctx.dataset.label}: ${(+ctx.parsed.y).toLocaleString()} units`,
          },
        },
      },
      scales: {
        x: {
          grid:  { color: 'rgba(255,255,255,.05)', drawBorder: false },
          ticks: { font: { size: 12 } },
        },
        y: {
          min: yMin(CHART_DATA.actual, CHART_DATA.predicted),
          grid:  { color: 'rgba(255,255,255,.05)', drawBorder: false },
          ticks: { font: { size: 12 }, callback: v => `${(v / 1000).toFixed(0)}k` },
        },
      },
    },
  });
})();

/* call this after training to refresh chart with new data */
function updateSalesChart(chartData) {
  const ch = window._salesChart;
  if (!ch || !chartData) return;

  ch.data.labels              = chartData.labels;
  ch.data.datasets[0].data   = chartData.actual;
  ch.data.datasets[1].data   = chartData.predicted;

  /* recalculate Y min */
  const all = [...chartData.actual, ...chartData.predicted].filter(v => v != null);
  const mn  = Math.min(...all);
  ch.options.scales.y.min = Math.max(0, Math.floor(mn / 1000) * 1000 - 1000);

  ch.update('active');
}

/* ────────────────────────────────────────────────
   NETWORK DIAGRAM
──────────────────────────────────────────────── */
(function initNetwork() {
  const container = document.getElementById('networkDiagram');
  if (!container) return;

  /* ── Config ─────────────────────────────────────── */
  const LAYERS = [
    { label: 'Input Layer',    n: 9,  show: 9, color: '#00FF88' },
    { label: 'Hidden Layer 1', n: 64, show: 6, color: '#22c55e' },
    { label: 'Hidden Layer 2', n: 32, show: 6, color: '#16a34a' },
    { label: 'Output Layer',   n: 1,  show: 1, color: '#00FF88' },
  ];

  const NODE_R   = 14;
  const NODE_GAP = 12;
  const CANVAS_W = 600;   /* fixed internal width */
  const COL_W    = CANVAS_W / LAYERS.length;
  const TOP_PAD  = 36;
  const BOT_PAD  = 56;
  const LABEL_H  = 18;

  /* ── Compute total canvas size ───────────────────── */
  const maxNodes  = Math.max(...LAYERS.map(l => l.show));
  const nodeAreaH = maxNodes * (NODE_R * 2) + (maxNodes - 1) * NODE_GAP;
  const totalH    = TOP_PAD + LABEL_H + nodeAreaH + BOT_PAD + 40;

  /* ── Build SVG ───────────────────────────────────── */
  const NS  = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width',  '100%');
  svg.setAttribute('height', totalH);
  svg.setAttribute('viewBox', `0 0 ${CANVAS_W} ${totalH}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.style.display  = 'block';
  svg.style.overflow = 'hidden';
  svg.style.maxWidth = '100%';

  /* defs: gradient per connection segment */
  const defs = document.createElementNS(NS, 'defs');

  /* ── Compute node centre positions ───────────────── */
  // Returns array of {x, y} for each shown node in a layer
  function nodeCentres(layerIdx, layer) {
    const cx = layerIdx * COL_W + COL_W / 2;
    const usedH = layer.show * (NODE_R * 2) + (layer.show - 1) * NODE_GAP;
    const startY = TOP_PAD + LABEL_H + (nodeAreaH - usedH) / 2 + NODE_R;
    return Array.from({ length: layer.show }, (_, i) => ({
      x: cx,
      y: startY + i * (NODE_R * 2 + NODE_GAP),
    }));
  }

  const allCentres = LAYERS.map((l, li) => nodeCentres(li, l));

  /* ── Draw connection lines first (behind nodes) ──── */
  const linesGroup = document.createElementNS(NS, 'g');
  linesGroup.setAttribute('opacity', '1');

  LAYERS.forEach((layerA, li) => {
    if (li >= LAYERS.length - 1) return;
    const layerB   = LAYERS[li + 1];
    const centresA = allCentres[li];
    const centresB = allCentres[li + 1];
    const colorA   = layerA.color;
    const colorB   = layerB.color;

    centresA.forEach((a, ai) => {
      centresB.forEach((b, bi) => {
        /* unique gradient id */
        const gid = `lg_${li}_${ai}_${bi}`;
        const grad = document.createElementNS(NS, 'linearGradient');
        grad.setAttribute('id', gid);
        grad.setAttribute('gradientUnits', 'userSpaceOnUse');
        grad.setAttribute('x1', a.x); grad.setAttribute('y1', a.y);
        grad.setAttribute('x2', b.x); grad.setAttribute('y2', b.y);

        const s1 = document.createElementNS(NS, 'stop');
        s1.setAttribute('offset', '0%');
        s1.setAttribute('stop-color', colorA);
        s1.setAttribute('stop-opacity', '0.45');

        const s2 = document.createElementNS(NS, 'stop');
        s2.setAttribute('offset', '100%');
        s2.setAttribute('stop-color', colorB);
        s2.setAttribute('stop-opacity', '0.18');

        grad.appendChild(s1);
        grad.appendChild(s2);
        defs.appendChild(grad);

        /* bezier path */
        const mx = (a.x + b.x) / 2;
        const path = document.createElementNS(NS, 'path');
        path.setAttribute('d', `M ${a.x} ${a.y} C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x} ${b.y}`);
        path.setAttribute('stroke', `url(#${gid})`);
        path.setAttribute('stroke-width', '1');
        path.setAttribute('fill', 'none');

        /* draw animation */
        const len = Math.hypot(b.x - a.x, b.y - a.y) * 1.4;
        path.style.strokeDasharray  = len;
        path.style.strokeDashoffset = len;
        path.style.animation = `lineIn 0.6s cubic-bezier(.22,1,.36,1) forwards`;
        path.style.animationDelay   = `${0.3 + li * 0.15 + ai * 0.04 + bi * 0.03}s`;

        linesGroup.appendChild(path);
      });
    });
  });

  svg.appendChild(defs);
  svg.appendChild(linesGroup);

  /* ── Draw nodes ──────────────────────────────────── */
  LAYERS.forEach((layer, li) => {
    const cx      = li * COL_W + COL_W / 2;
    const centres = allCentres[li];
    const color   = layer.color;

    /* layer label */
    const lbl = document.createElementNS(NS, 'text');
    lbl.setAttribute('x', cx);
    lbl.setAttribute('y', TOP_PAD);
    lbl.setAttribute('text-anchor', 'middle');
    lbl.setAttribute('fill', 'rgba(255,255,255,0.35)');
    lbl.setAttribute('font-size', '10');
    lbl.setAttribute('font-family', 'Poppins, sans-serif');
    lbl.setAttribute('letter-spacing', '1.5');
    lbl.textContent = layer.label.toUpperCase();
    svg.appendChild(lbl);

    /* nodes */
    centres.forEach((c, i) => {
      /* glow circle */
      const glow = document.createElementNS(NS, 'circle');
      glow.setAttribute('cx', c.x); glow.setAttribute('cy', c.y);
      glow.setAttribute('r', NODE_R + 5);
      glow.setAttribute('fill', color);
      glow.setAttribute('opacity', '0.07');
      glow.style.animation = `nodeIn 0.5s cubic-bezier(.34,1.56,.64,1) both`;
      glow.style.animationDelay = `${li * 0.12 + i * 0.05}s`;
      svg.appendChild(glow);

      /* main circle */
      const circle = document.createElementNS(NS, 'circle');
      circle.setAttribute('cx', c.x); circle.setAttribute('cy', c.y);
      circle.setAttribute('r', NODE_R);
      circle.setAttribute('fill', color + '20');
      circle.setAttribute('stroke', color);
      circle.setAttribute('stroke-width', '2');
      circle.style.filter = `drop-shadow(0 0 6px ${color}66)`;
      circle.style.animation = `nodeIn 0.5s cubic-bezier(.34,1.56,.64,1) both`;
      circle.style.animationDelay = `${li * 0.12 + i * 0.05}s`;
      svg.appendChild(circle);
    });

    /* "+N more" label if truncated */
    if (layer.n > layer.show) {
      const lastY = centres[centres.length - 1].y;
      const more = document.createElementNS(NS, 'text');
      more.setAttribute('x', cx);
      more.setAttribute('y', lastY + NODE_R + 16);
      more.setAttribute('text-anchor', 'middle');
      more.setAttribute('fill', 'rgba(255,255,255,0.28)');
      more.setAttribute('font-size', '11');
      more.setAttribute('font-family', 'Poppins, sans-serif');
      more.textContent = `+${layer.n - layer.show}`;
      svg.appendChild(more);
    }

    /* count label */
    const countY = TOP_PAD + LABEL_H + nodeAreaH + 18;
    const sep = document.createElementNS(NS, 'line');
    sep.setAttribute('x1', cx - 18); sep.setAttribute('x2', cx + 18);
    sep.setAttribute('y1', countY - 8); sep.setAttribute('y2', countY - 8);
    sep.setAttribute('stroke', color); sep.setAttribute('stroke-width', '2');
    sep.setAttribute('opacity', '0.4');
    svg.appendChild(sep);

    const countTxt = document.createElementNS(NS, 'text');
    countTxt.setAttribute('x', cx); countTxt.setAttribute('y', countY + 8);
    countTxt.setAttribute('text-anchor', 'middle');
    countTxt.setAttribute('fill', color);
    countTxt.setAttribute('font-size', '20');
    countTxt.setAttribute('font-weight', '800');
    countTxt.setAttribute('font-family', 'Poppins, sans-serif');
    countTxt.textContent = layer.n;
    svg.appendChild(countTxt);

    const unitTxt = document.createElementNS(NS, 'text');
    unitTxt.setAttribute('x', cx); unitTxt.setAttribute('y', countY + 26);
    unitTxt.setAttribute('text-anchor', 'middle');
    unitTxt.setAttribute('fill', 'rgba(255,255,255,0.3)');
    unitTxt.setAttribute('font-size', '9');
    unitTxt.setAttribute('letter-spacing', '1.5');
    unitTxt.setAttribute('font-family', 'Poppins, sans-serif');
    unitTxt.textContent = 'NEURONS';
    svg.appendChild(unitTxt);
  });

  /* inject keyframes once */
  if (!document.getElementById('networkKeyframes')) {
    const style = document.createElement('style');
    style.id = 'networkKeyframes';
    style.textContent = `
      @keyframes nodeIn {
        from { opacity:0; transform:scale(0); transform-origin: center; }
        to   { opacity:1; transform:scale(1); }
      }
      @keyframes lineIn {
        to { stroke-dashoffset: 0; }
      }
    `;
    document.head.appendChild(style);
  }

  container.innerHTML = '';
  container.style.position = 'relative';
  container.appendChild(svg);
})();

/* ────────────────────────────────────────────────
   PREDICTION — helpers
──────────────────────────────────────────────── */
const predHistory = [];

function getVal(id) { return document.getElementById(id)?.value ?? ''; }
function setVal(id, v) { const el = document.getElementById(id); if (el) el.value = v; }

function applyPreset(key) {
  const p = PRESETS[key];
  if (!p) return;
  setVal('f_year',    p.year);
  setVal('f_month',   p.month);
  setVal('f_region',  p.region);
  setVal('f_model',   p.model);
  setVal('f_price',   p.price);
  setVal('f_gdp',     p.gdp);
  setVal('f_fuel',    p.fuel);
  setVal('f_premium', p.premium);
  setVal('f_bev',     p.bev);
}

function showError(msg) {
  const el = document.getElementById('formError');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
}
function clearError() {
  const el = document.getElementById('formError');
  if (el) el.style.display = 'none';
}

function showLoading() {
  const body = document.getElementById('resultBody');
  if (!body) return;
  body.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:14px">
      <div class="loading-dots">
        <span></span><span></span><span></span><span></span>
      </div>
      <p style="font-size:12px;color:rgba(255,255,255,.28)">Neural network processing…</p>
    </div>`;
}

function showResult(val, region, carModel) {
  const body = document.getElementById('resultBody');
  if (!body) return;
  const digits = Math.max(0, Math.round(val)).toString().split('');
  body.innerHTML = `
    <div class="result-number">
      ${digits.map((d, i) =>
        `<span class="result-digit" style="animation-delay:${i * .06}s">${d}</span>`
      ).join('')}
    </div>
    <p class="result-meta">units / month · ${region} · ${carModel}</p>`;
}

function addHistory(inputs, prediction) {
  predHistory.unshift({ inputs, prediction });
  if (predHistory.length > 5) predHistory.pop();
  renderHistory();
}

function renderHistory() {
  const card = document.getElementById('historyCard');
  const list = document.getElementById('historyList');
  if (!card || !list || predHistory.length === 0) return;
  card.style.display = 'block';
  list.innerHTML = predHistory.map(h => `
    <div class="history-item">
      <div class="hist-info">
        <span class="hist-label">${h.inputs.region} · ${h.inputs.model}</span>
        <span class="hist-sub">${h.inputs.year} / ${String(h.inputs.month).padStart(2,'0')}</span>
      </div>
      <span class="hist-val">${Math.round(h.prediction).toLocaleString()}</span>
    </div>`).join('');
}

/* ────────────────────────────────────────────────
   PREDICTION — main function
──────────────────────────────────────────────── */
function runPrediction() {
  clearError();

  if (!MODEL_READY) {
    showError('Model not loaded. Run train_model.py first.');
    return;
  }

  // Collect + validate
  const raw = {
    year:    getVal('f_year'),
    month:   getVal('f_month'),
    region:  getVal('f_region'),
    model:   getVal('f_model'),
    avg_price:        getVal('f_price'),
    gdp_growth:       getVal('f_gdp'),
    fuel_price_index: getVal('f_fuel'),
    premium_share:    getVal('f_premium'),
    bev_share:        getVal('f_bev'),
  };

  // Client-side validation
  const requiredNum = ['year','month','avg_price','gdp_growth','fuel_price_index','premium_share','bev_share'];
  for (const k of requiredNum) {
    if (raw[k] === '' || raw[k] == null) {
      showError(`Field "${k.replace(/_/g,' ')}" is required.`);
      return;
    }
  }
  if (+raw.year < 2000 || +raw.year > 2100) { showError('Year must be between 2000 and 2100.'); return; }
  if (+raw.month < 1   || +raw.month > 12)  { showError('Month must be between 1 and 12.'); return; }
  if (+raw.avg_price <= 0)                  { showError('Avg Price must be positive.'); return; }
  if (+raw.bev_share < 0 || +raw.bev_share > 1) { showError('BEV Share must be between 0 and 1.'); return; }

  // UI: loading state
  const btn      = document.getElementById('predictBtn');
  const btnLabel = document.getElementById('btnLabel');
  const spinner  = document.getElementById('btnSpinner');
  btn.disabled = true;
  btnLabel.textContent = 'Predicting…';
  spinner.style.display = 'inline-block';
  showLoading();

  // Send to Flask
  fetch('/predict', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(raw),
  })
  .then(res => res.json())
  .then(data => {
    if (data.error) {
      showError(data.error);
      const body = document.getElementById('resultBody');
      if (body) body.innerHTML = `
        <div class="result-empty">
          <div class="empty-icon">⚠️</div>
          <p>${data.error}</p>
        </div>`;
    } else {
      showResult(data.prediction, data.inputs.region, data.inputs.model);
      addHistory(data.inputs, data.prediction);
    }
  })
  .catch(err => {
    showError('Network error: ' + err.message);
  })
  .finally(() => {
    btn.disabled = false;
    btnLabel.textContent = 'Predict Sales';
    spinner.style.display = 'none';
  });
}

/* ────────────────────────────────────────────────
   ENTER KEY on form fields
──────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('#prediction input, #prediction select').forEach(el => {
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') runPrediction();
    });
  });
});

/* ────────────────────────────────────────────────
   TRAIN MODEL — UI logic
──────────────────────────────────────────────── */

// Pipeline step id → progress threshold to mark "done"
const PIPE_STEPS = [
  { id: 'ps_load',   from:  0, active: 8,  done: 20 },
  { id: 'ps_encode', from: 20, active: 20, done: 35 },
  { id: 'ps_scale',  from: 35, active: 35, done: 45 },
  { id: 'ps_split',  from: 45, active: 45, done: 52 },
  { id: 'ps_train',  from: 52, active: 52, done: 88 },
  { id: 'ps_eval',   from: 88, active: 88, done: 94 },
  { id: 'ps_save',   from: 94, active: 94, done: 98 },
  { id: 'ps_reload', from: 98, active: 98, done: 100 },
];

let _pollTimer   = null;
let _lastProgress = -1;

function startTraining() {
  // Reset UI
  _lastProgress = -1;
  _setPipeAll('');
  _setProgress(0, 'Initializing…');
  document.getElementById('trainResultCard').style.display = 'none';
  document.getElementById('trainErrorCard').style.display  = 'none';

  const btn     = document.getElementById('trainBtn');
  const btnLbl  = document.getElementById('trainBtnLabel');
  const spinner = document.getElementById('trainBtnSpinner');
  btn.disabled          = true;
  btnLbl.textContent    = 'Training…';
  spinner.style.display = 'inline-block';

  fetch('/train', { method: 'POST' })
    .then(r => r.json())
    .then(d => {
      if (d.error) {
        _showTrainError(d.error);
        _resetTrainBtn();
        return;
      }
      _pollTimer = setInterval(_pollStatus, 600);
    })
    .catch(err => {
      _showTrainError('Network error: ' + err.message);
      _resetTrainBtn();
    });
}

function _pollStatus() {
  fetch('/train_status')
    .then(r => r.json())
    .then(s => {
      _setProgress(s.progress, s.stage);
      _updatePipeline(s.progress);

      if (s.done) {
        clearInterval(_pollTimer);
        _pollTimer = null;
        _resetTrainBtn();

        if (s.error) {
          _showTrainError(s.error);
        } else {
          _showTrainResult(s.metrics);
          // ── Update chart with new predicted data ──────
          if (s.chart) {
            updateSalesChart(s.chart);
          }
          // Update metric cards in Results section
          if (s.metrics) {
            const el = id => document.getElementById(id);
            if (el('m_r2'))   el('m_r2').textContent   = s.metrics.r2_test.toFixed(4);
            if (el('m_mse'))  el('m_mse').textContent  = s.metrics.mse.toLocaleString();
            if (el('m_rmse')) el('m_rmse').textContent = s.metrics.rmse.toFixed(1);
            if (el('m_mae'))  el('m_mae').textContent  = s.metrics.mae.toFixed(1);
          }
          // Update nav status to "Model Ready"
          document.querySelectorAll('.status-dot').forEach(d => {
            d.classList.remove('offline');
            d.classList.add('online');
          });
          document.querySelectorAll('.status-text').forEach(t => {
            t.textContent = 'Model Ready';
          });
          // Remove warn banner if present
          const wb = document.querySelector('.warn-banner');
          if (wb) wb.style.display = 'none';
          // Signal JS that model is now ready
          window.MODEL_READY = true;
        }
      }
    })
    .catch(() => { /* ignore intermittent poll failures */ });
}

function _setProgress(pct, stage) {
  const bar  = document.getElementById('progressBar');
  const pctEl= document.getElementById('progressPct');
  const stEl = document.getElementById('trainStage');
  if (bar)   bar.style.width    = pct + '%';
  if (pctEl) pctEl.textContent  = pct + '%';
  if (stEl && stage) stEl.textContent = stage;
}

function _updatePipeline(pct) {
  if (pct === _lastProgress) return;
  _lastProgress = pct;
  PIPE_STEPS.forEach(step => {
    const el = document.getElementById(step.id);
    if (!el) return;
    el.classList.remove('active', 'done');
    if (pct >= step.done)        el.classList.add('done');
    else if (pct >= step.active) el.classList.add('active');
  });
}

function _setPipeAll(cls) {
  PIPE_STEPS.forEach(s => {
    const el = document.getElementById(s.id);
    if (el) { el.classList.remove('active','done','failed'); if (cls) el.classList.add(cls); }
  });
}

function _resetTrainBtn() {
  const btn     = document.getElementById('trainBtn');
  const btnLbl  = document.getElementById('trainBtnLabel');
  const spinner = document.getElementById('trainBtnSpinner');
  btn.disabled          = false;
  btnLbl.textContent    = '🔄 Retrain Model';
  spinner.style.display = 'none';
}

function _showTrainResult(metrics) {
  const card = document.getElementById('trainResultCard');
  card.style.display = 'block';

  document.getElementById('trIterLine').textContent =
    `Completed in ${metrics.n_iter} iterations · ${metrics.n_train.toLocaleString()} train / ${metrics.n_test.toLocaleString()} test samples`;

  const rows = [
    { val: metrics.r2_train.toFixed(4), key: 'Train R²'  },
    { val: metrics.r2_test.toFixed(4),  key: 'Test R²'   },
    { val: metrics.mse.toLocaleString(), key: 'MSE'       },
    { val: metrics.rmse.toFixed(1),      key: 'RMSE'      },
    { val: metrics.mae.toFixed(1),       key: 'MAE'       },
    { val: metrics.n_iter,               key: 'Iterations'},
  ];

  document.getElementById('trMetrics').innerHTML = rows.map(r => `
    <div class="tr-metric">
      <span class="trm-val">${r.val}</span>
      <span class="trm-key">${r.key}</span>
    </div>`).join('');
}

function _showTrainError(msg) {
  const card = document.getElementById('trainErrorCard');
  card.style.display = 'block';
  document.getElementById('trainErrorMsg').textContent = msg;
  _setPipeAll('failed');
}

function scrollToPredict() {
  document.getElementById('prediction')?.scrollIntoView({ behavior: 'smooth' });
}

/* ════════════════════════════════════════════════════
   HYPERPARAMETER CONFIG + LIVE DIAGRAM
════════════════════════════════════════════════════ */

/* ── State ─────────────────────────────────────── */
const HP = {
  layers:        [64, 32],   // hidden layer sizes
  activation:    'relu',
  solver:        'adam',
  learning_rate: 0.001,
  max_iter:      2000,
  alpha:         0.0001,
  test_size:     0.2,
  early_stopping: false,
};

/* ── Init on DOMContentLoaded ───────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  renderLayerBuilder();
  updateDiagram();
  updateCfgSummary();
  updateSliderFill(document.getElementById('sl_lr'),   0, 3);
  updateSliderFill(document.getElementById('sl_iter'), 100, 4900);
  updateSliderFill(document.getElementById('sl_alpha'),0, 4);
});

/* ── Button group ───────────────────────────────── */
function setGroup(key, val, btn) {
  HP[key] = isNaN(val) ? val : parseFloat(val);
  btn.closest('.hp-btn-group').querySelectorAll('.hpbg-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  updateDiagram();
  updateCfgSummary();
}

/* ── Sliders ────────────────────────────────────── */
function updateLR(v) {
  HP.learning_rate = Math.pow(10, +v);
  document.getElementById('badge_lr').textContent = HP.learning_rate.toString();
  updateSliderFill(document.getElementById('sl_lr'), 0, 3);
  updateCfgSummary();
}
function updateIter(v) {
  HP.max_iter = +v;
  document.getElementById('badge_iter').textContent = (+v).toLocaleString();
  updateSliderFill(document.getElementById('sl_iter'), 100, 4900);
  updateCfgSummary();
}
function updateAlpha(v) {
  HP.alpha = Math.pow(10, +v);
  document.getElementById('badge_alpha').textContent = HP.alpha.toExponential ? HP.alpha : HP.alpha.toString();
  document.getElementById('badge_alpha').textContent = HP.alpha < 0.001 ? HP.alpha.toExponential(0) : HP.alpha;
  updateSliderFill(document.getElementById('sl_alpha'), 0, 4);
  updateCfgSummary();
}
function updateSliderFill(sl, min, range) {
  if (!sl) return;
  const pct = ((+sl.value - (+sl.min)) / (+sl.max - +sl.min)) * 100;
  sl.style.background = `linear-gradient(to right, #00FF88 ${pct}%, rgba(255,255,255,.12) ${pct}%)`;
}

/* toggle */
document.addEventListener('change', e => {
  if (e.target.id === 'chk_early') {
    HP.early_stopping = e.target.checked;
    document.getElementById('lbl_early').textContent = HP.early_stopping ? 'On' : 'Off';
    updateCfgSummary();
  }
});

/* ── Layer Builder ──────────────────────────────── */
function renderLayerBuilder() {
  const el = document.getElementById('layerBuilder');
  if (!el) return;
  const badge = document.getElementById('badge_layers');
  if (badge) badge.textContent = `${HP.layers.length} layer${HP.layers.length !== 1 ? 's' : ''}`;

  el.innerHTML =
    `<span class="lb-fixed">Input (9)</span>` +
    HP.layers.map((n, i) => `
      <span class="lb-arrow">→</span>
      <div class="lb-layer">
        <input class="lb-input" type="number" value="${n}" min="1" max="512"
               onchange="updateLayerN(${i}, this.value)"
               oninput="updateLayerN(${i}, this.value)" />
        <div class="lb-stepper">
          <button class="lb-step" onclick="stepLayer(${i}, 8)">▲</button>
          <button class="lb-step" onclick="stepLayer(${i}, -8)">▼</button>
        </div>
        ${HP.layers.length > 1 ? `<button class="lb-del" onclick="deleteLayer(${i})" title="Remove">✕</button>` : ''}
      </div>`).join('') +
    `<span class="lb-arrow">→</span>
     <span class="lb-fixed">Output (1)</span>`;
}

function updateLayerN(i, val) {
  const n = Math.max(1, Math.min(512, parseInt(val) || 1));
  HP.layers[i] = n;
  // update input directly to avoid full re-render
  const inputs = document.querySelectorAll('#layerBuilder .lb-input');
  if (inputs[i]) inputs[i].value = n;
  updateDiagram();
  updateCfgSummary();
  const badge = document.getElementById('badge_layers');
  if (badge) badge.textContent = `${HP.layers.length} layer${HP.layers.length !== 1 ? 's' : ''}`;
}

function stepLayer(i, delta) {
  HP.layers[i] = Math.max(1, Math.min(512, (HP.layers[i] || 32) + delta));
  renderLayerBuilder();
  updateDiagram();
  updateCfgSummary();
}

function addLayer() {
  if (HP.layers.length >= 5) return;
  HP.layers.push(16);
  renderLayerBuilder();
  updateDiagram();
  updateCfgSummary();
}

function removeLayer() {
  if (HP.layers.length <= 1) return;
  HP.layers.pop();
  renderLayerBuilder();
  updateDiagram();
  updateCfgSummary();
}

function deleteLayer(i) {
  if (HP.layers.length <= 1) return;
  HP.layers.splice(i, 1);
  renderLayerBuilder();
  updateDiagram();
  updateCfgSummary();
}

/* ── Config summary tags ─────────────────────────── */
function updateCfgSummary() {
  const el = document.getElementById('cfgSummary');
  if (!el) return;
  const arch = 'Input(9) → ' + HP.layers.join(' → ') + ' → Output(1)';
  const tags = [
    arch,
    HP.activation.toUpperCase(),
    HP.solver.toUpperCase(),
    `lr=${HP.learning_rate}`,
    `iter=${HP.max_iter.toLocaleString()}`,
    `α=${HP.alpha}`,
    `split=${Math.round((1-HP.test_size)*100)}/${Math.round(HP.test_size*100)}`,
    HP.early_stopping ? 'Early Stop ON' : null,
  ].filter(Boolean);
  el.innerHTML = tags.map(t => `<span class="cfg-tag">${t}</span>`).join('');
}

/* ── Live Network Diagram ────────────────────────── */
function updateDiagram() {
  // Update live preview in train section
  const liveEl = document.getElementById('liveDiagram');
  if (liveEl) drawNetworkSVG(liveEl, buildLayers(), 240);

  // Update badge
  const badge = document.getElementById('ldBadge');
  if (badge) {
    badge.textContent = `Input(9) → ${HP.layers.join(' → ')} → Output(1)`;
  }

  // Also update main MLP diagram in model-info section
  const mainEl = document.getElementById('networkDiagram');
  if (mainEl) drawNetworkSVG(mainEl, buildLayers(), 340);
}

function buildLayers() {
  const COLORS = ['#00FF88','#22c55e','#16a34a','#15803d','#166534'];
  const layers = [{ label: 'Input', n: 9, show: 9, color: '#00FF88' }];
  HP.layers.forEach((n, i) => {
    layers.push({
      label: `Hidden ${i + 1}`,
      n,
      show: Math.min(n, 6),
      color: COLORS[Math.min(i + 1, COLORS.length - 1)],
    });
  });
  layers.push({ label: 'Output', n: 1, show: 1, color: '#00FF88' });
  return layers;
}

/* ── SVG draw function (shared) ─────────────────── */
function drawNetworkSVG(container, LAYERS, diagramH) {
  /* ── Fixed internal canvas (never depends on offsetWidth) ── */
  const CANVAS_W  = 600;   // fixed internal width — SVG scales to fit
  const NODE_R    = 13;
  const NODE_GAP  = 10;
  const TOP_PAD   = 30;
  const BOT_PAD   = 54;
  const LABEL_H   = 16;
  const COL_W     = CANVAS_W / LAYERS.length;

  const maxNodes  = Math.max(...LAYERS.map(l => l.show));
  const nodeAreaH = maxNodes * (NODE_R * 2) + (maxNodes - 1) * NODE_GAP;
  const CANVAS_H  = TOP_PAD + LABEL_H + nodeAreaH + BOT_PAD;

  const NS  = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');

  /* Always fill container width, clip strictly inside */
  svg.setAttribute('width',   '100%');
  svg.setAttribute('height',  CANVAS_H);
  svg.setAttribute('viewBox', `0 0 ${CANVAS_W} ${CANVAS_H}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.style.display    = 'block';
  svg.style.overflow   = 'hidden';   /* ← key fix: no overflow */
  svg.style.maxWidth   = '100%';

  const defs = document.createElementNS(NS, 'defs');

  /* Node centres */
  function centres(li, layer) {
    const cx = li * COL_W + COL_W / 2;
    const usedH = layer.show * (NODE_R * 2) + (layer.show - 1) * NODE_GAP;
    const sy = TOP_PAD + LABEL_H + (nodeAreaH - usedH) / 2 + NODE_R;
    return Array.from({ length: layer.show }, (_, i) => ({
      x: cx,
      y: sy + i * (NODE_R * 2 + NODE_GAP),
    }));
  }
  const allC = LAYERS.map((l, li) => centres(li, l));

  /* Connection lines */
  const linesG = document.createElementNS(NS, 'g');
  LAYERS.forEach((layerA, li) => {
    if (li >= LAYERS.length - 1) return;
    const layerB = LAYERS[li + 1];
    const cA = allC[li], cB = allC[li + 1];
    cA.forEach((a, ai) => {
      cB.forEach((b, bi) => {
        const gid  = `g${li}_${ai}_${bi}_${Date.now()}`;
        const grad = document.createElementNS(NS, 'linearGradient');
        grad.setAttribute('id', gid);
        grad.setAttribute('gradientUnits', 'userSpaceOnUse');
        grad.setAttribute('x1', a.x); grad.setAttribute('y1', a.y);
        grad.setAttribute('x2', b.x); grad.setAttribute('y2', b.y);
        const s1 = document.createElementNS(NS, 'stop');
        s1.setAttribute('offset','0%'); s1.setAttribute('stop-color', layerA.color); s1.setAttribute('stop-opacity','0.45');
        const s2 = document.createElementNS(NS, 'stop');
        s2.setAttribute('offset','100%'); s2.setAttribute('stop-color', layerB.color); s2.setAttribute('stop-opacity','0.15');
        grad.appendChild(s1); grad.appendChild(s2);
        defs.appendChild(grad);

        const mx   = (a.x + b.x) / 2;
        const path = document.createElementNS(NS, 'path');
        path.setAttribute('d', `M ${a.x} ${a.y} C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x} ${b.y}`);
        path.setAttribute('stroke', `url(#${gid})`);
        path.setAttribute('stroke-width', '1');
        path.setAttribute('fill', 'none');
        const len = Math.hypot(b.x - a.x, b.y - a.y) * 1.4;
        path.style.strokeDasharray  = len;
        path.style.strokeDashoffset = len;
        path.style.animation = `lineIn 0.5s cubic-bezier(.22,1,.36,1) forwards`;
        path.style.animationDelay   = `${0.1 + li * 0.1 + (ai + bi) * 0.02}s`;
        linesG.appendChild(path);
      });
    });
  });
  svg.appendChild(defs);
  svg.appendChild(linesG);

  /* Nodes + labels */
  LAYERS.forEach((layer, li) => {
    const cx = li * COL_W + COL_W / 2;
    const cList = allC[li];

    // label
    const lbl = document.createElementNS(NS, 'text');
    lbl.setAttribute('x', cx); lbl.setAttribute('y', TOP_PAD);
    lbl.setAttribute('text-anchor','middle');
    lbl.setAttribute('fill','rgba(255,255,255,0.32)');
    lbl.setAttribute('font-size','9');
    lbl.setAttribute('font-family','Poppins,sans-serif');
    lbl.setAttribute('letter-spacing','1.2');
    lbl.textContent = layer.label.toUpperCase();
    svg.appendChild(lbl);

    cList.forEach((c, i) => {
      // glow
      const glow = document.createElementNS(NS, 'circle');
      glow.setAttribute('cx', c.x); glow.setAttribute('cy', c.y); glow.setAttribute('r', NODE_R + 5);
      glow.setAttribute('fill', layer.color); glow.setAttribute('opacity','0.07');
      glow.style.animation = `nodeIn .4s cubic-bezier(.34,1.56,.64,1) both`;
      glow.style.animationDelay = `${li * .1 + i * .04}s`;
      svg.appendChild(glow);

      // node
      const circle = document.createElementNS(NS, 'circle');
      circle.setAttribute('cx', c.x); circle.setAttribute('cy', c.y); circle.setAttribute('r', NODE_R);
      circle.setAttribute('fill', layer.color + '20');
      circle.setAttribute('stroke', layer.color); circle.setAttribute('stroke-width','2');
      circle.style.filter = `drop-shadow(0 0 5px ${layer.color}55)`;
      circle.style.animation = `nodeIn .4s cubic-bezier(.34,1.56,.64,1) both`;
      circle.style.animationDelay = `${li * .1 + i * .04}s`;
      svg.appendChild(circle);
    });

    // +N more
    if (layer.n > layer.show) {
      const lastY = cList[cList.length - 1].y;
      const more = document.createElementNS(NS, 'text');
      more.setAttribute('x', cx); more.setAttribute('y', lastY + NODE_R + 14);
      more.setAttribute('text-anchor','middle');
      more.setAttribute('fill','rgba(255,255,255,0.26)');
      more.setAttribute('font-size','10'); more.setAttribute('font-family','Poppins,sans-serif');
      more.textContent = `+${layer.n - layer.show}`;
      svg.appendChild(more);
    }

    // count
    const countY = TOP_PAD + LABEL_H + nodeAreaH + 16;
    const sep = document.createElementNS(NS, 'line');
    sep.setAttribute('x1', cx - 14); sep.setAttribute('x2', cx + 14);
    sep.setAttribute('y1', countY - 6); sep.setAttribute('y2', countY - 6);
    sep.setAttribute('stroke', layer.color); sep.setAttribute('stroke-width','2'); sep.setAttribute('opacity','0.4');
    svg.appendChild(sep);

    const cnt = document.createElementNS(NS, 'text');
    cnt.setAttribute('x', cx); cnt.setAttribute('y', countY + 8);
    cnt.setAttribute('text-anchor','middle'); cnt.setAttribute('fill', layer.color);
    cnt.setAttribute('font-size','16'); cnt.setAttribute('font-weight','800');
    cnt.setAttribute('font-family','Poppins,sans-serif');
    cnt.textContent = layer.n;
    svg.appendChild(cnt);

    const unit = document.createElementNS(NS, 'text');
    unit.setAttribute('x', cx); unit.setAttribute('y', countY + 24);
    unit.setAttribute('text-anchor','middle');
    unit.setAttribute('fill','rgba(255,255,255,0.28)');
    unit.setAttribute('font-size','8'); unit.setAttribute('letter-spacing','1.2');
    unit.setAttribute('font-family','Poppins,sans-serif');
    unit.textContent = 'NEURONS';
    svg.appendChild(unit);
  });

  container.innerHTML = '';
  container.appendChild(svg);
}

/* ── Override startTraining to pass HP config ────── */
const _origStartTraining = typeof startTraining === 'function' ? startTraining : null;
startTraining = function () {
  _lastProgress = -1;
  _setPipeAll('');
  _setProgress(0, 'Initializing…');
  document.getElementById('trainResultCard').style.display = 'none';
  document.getElementById('trainErrorCard').style.display  = 'none';

  const btn     = document.getElementById('trainBtn');
  const btnLbl  = document.getElementById('trainBtnLabel');
  const spinner = document.getElementById('trainBtnSpinner');
  btn.disabled          = true;
  btnLbl.textContent    = 'Training…';
  spinner.style.display = 'inline-block';

  fetch('/train', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      config: {
        hidden_layers:  HP.layers,
        activation:     HP.activation,
        solver:         HP.solver,
        learning_rate:  HP.learning_rate,
        max_iter:       HP.max_iter,
        alpha:          HP.alpha,
        test_size:      HP.test_size,
        early_stopping: HP.early_stopping,
      }
    }),
  })
  .then(r => r.json())
  .then(d => {
    if (d.error) { _showTrainError(d.error); _resetTrainBtn(); return; }
    _pollTimer = setInterval(_pollStatus, 600);
  })
  .catch(err => { _showTrainError('Network error: ' + err.message); _resetTrainBtn(); });
};

/* Ensure keyframes exist for SVG */
if (!document.getElementById('networkKeyframes')) {
  const s = document.createElement('style');
  s.id = 'networkKeyframes';
  s.textContent = `
    @keyframes nodeIn { from{opacity:0;transform:scale(0)} to{opacity:1;transform:scale(1)} }
    @keyframes lineIn  { to { stroke-dashoffset: 0; } }
  `;
  document.head.appendChild(s);
}