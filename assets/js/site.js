/* Shared behaviour for the final RawGrid and EngagementGene landing pages.
   Each page sets its options, including the sample data for the hero visual,
   in <script type="application/json" id="page-config">.
   No dependencies; works from file:// and from any static host. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const CFG = Object.assign({
    brand: 'RawGrid',
    variant: 'page',
    levels: 3,                 // 3 = leaders/managers/floor (RawGrid), 2 = management/employees (EngagementGene)
    viz: 'grid',               // 'grid' (RawGrid) | 'gene' (EngagementGene)
    logo: '',
    contact: '',
    formEndpoint: '',          // e.g. a Formspree URL; empty = open a pre-filled email instead
    hero: {},
  }, readConfig());

  function readConfig() {
    const el = document.getElementById('page-config');
    if (!el) return {};
    try { return JSON.parse(el.textContent); } catch (e) { console.warn('page-config is not valid JSON', e); return {}; }
  }

  /* ---------- Hero visual data ----------
     hero.rows: { n: name, full?: detail title, s?: short column label (gene),
                  L, M?, E: scores 1–4, owner, kpi?, act: { 90, 180?, 240? }, sustain }
     hero.plan: true shows the 90/180/240-day actions; false shows the first 90 days only. */
  const H = Object.assign({ title: '', sub: '', areaLabel: 'Area', ownerLabel: 'Owner', plan: false, hint: '', rows: [] }, CFG.hero);
  const ROWS = H.rows.map((r) => Object.assign({ M: r.L }, r, { gap: +(r.L - r.E).toFixed(1) }));

  const SEV = ['Critical', 'Poor', 'Marginal', 'Good', 'Excellent'];
  const sevIndex = (s) => (s < 1.75 ? 0 : s < 2.25 ? 1 : s < 2.75 ? 2 : s < 3.25 ? 3 : 4);
  const gapInfo = (g) => (g >= 1 ? { cls: 'wide', label: 'Wide gap' } : g >= 0.5 ? { cls: 'gap', label: 'Gap' } : { cls: 'ok', label: 'Aligned' });
  const LEVELS = CFG.levels === 2
    ? [{ src: 'L', label: 'Management', short: 'Mgmt' }, { src: 'E', label: 'Employees', short: 'Staff' }]
    : [{ src: 'L', label: 'Leaders', short: 'Lead' }, { src: 'M', label: 'Managers', short: 'Mgrs' }, { src: 'E', label: 'Plant floor', short: 'Floor' }];
  const STAGES = [['90', 'First 90 days'], ['180', '180 days'], ['240', '240 days']];

  function detailHTML(r) {
    const g = gapInfo(r.gap);
    const scores = LEVELS.map((l) => `${l.label} ${r[l.src].toFixed(1)}`).join(' · ');
    let body = '';
    if (!r.act && !r.sustain) body = '';
    else if (r.gap < 0.5) body = `<p class="detail-action"><b>Sustain:</b> ${esc(r.sustain)}</p>`;
    else if (H.plan) body = `<dl class="detail-plan">${STAGES.filter(([k]) => r.act[k]).map(([k, label]) => `<div><dt>${label}</dt><dd>${esc(r.act[k])}</dd></div>`).join('')}</dl>`;
    else body = `<p class="detail-action"><b>First 90 days:</b> ${esc(r.act[90])}</p>`;
    const owner = r.owner ? `${H.ownerLabel}: ${r.owner}${r.kpi ? ` · Moves: ${r.kpi}` : ''}` : '';
    return `<div class="detail-meta"><span class="badge ${g.cls}">${g.label} · ${r.gap.toFixed(1)}</span><span>${esc(scores)}</span></div>
      <h3 class="detail-title">${esc(r.full || r.n)}</h3>${body}
      ${owner ? `<p class="detail-owner">${esc(owner)}</p>` : ''}`;
  }

  const head = () => `<div class="viz-head"><span class="viz-title">${CFG.logo ? `<img src="${esc(CFG.logo)}" alt="">` : ''}${esc(H.title)}</span><span class="viz-sub">${esc(H.sub)}</span></div>`;

  /* ---------- Hero visual: RawGrid alignment grid ---------- */
  function renderGrid(card, rows) {
    card.innerHTML = `${head()}
      <div class="agrid">
        <div class="agrid-cols" aria-hidden="true"><span>${esc(H.areaLabel)}</span>${LEVELS.map((l) => `<span>${l.short}</span>`).join('')}<span>Gap</span></div>
        <div class="agrid-rows">${rows.map((r, i) => `
          <button type="button" class="agrid-row" aria-pressed="false" aria-label="${esc(`${r.full || r.n}: ${LEVELS.map((l) => `${l.label} ${r[l.src].toFixed(1)}`).join(', ')}, gap ${r.gap.toFixed(1)}`)}">
            <span class="agrid-name">${esc(r.n)}</span>
            ${LEVELS.map((l, li) => `<span class="agrid-cell" data-sev="${sevIndex(r[l.src])}" style="--d:${i * 55 + li * 30}ms"></span>`).join('')}
            <span class="agrid-gap ${gapInfo(r.gap).cls}"><span class="agrid-gapbar" style="--g:${Math.min(r.gap / 1.8, 1).toFixed(2)};--d:${450 + i * 55}ms"></span><span class="agrid-gapnum">${r.gap.toFixed(1)}</span></span>
          </button>`).join('')}
        </div>
      </div>
      <div class="viz-legend">${SEV.map((s, i) => `<span><i class="sw sev-${i + 1}"></i>${s}</span>`).join('')}<span>Gap = leaders minus plant floor</span></div>
      <div class="viz-detail" aria-live="polite"></div>`;
    return $$('.agrid-row', card);
  }

  /* ---------- Hero visual: EngagementGene readout ---------- */
  function renderGene(card, rows) {
    const few = rows.length <= 6;
    const colW = few ? 66 : 36, bw = few ? 16 : 12, x0 = 50, mid = 104, maxH = 74, H2 = 216;
    const W = x0 + rows.length * colW + 6;
    const cols = rows.map((r, i) => {
      const cx = x0 + i * colW + colW / 2;
      const hm = (r.L / 4) * maxH, he = (r.E / 4) * maxH;
      return `<g class="col ${gapInfo(r.gap).cls}" tabindex="0" role="button" aria-pressed="false" aria-label="${esc(`${r.n}: management ${r.L.toFixed(1)}, employees ${r.E.toFixed(1)}, gap ${r.gap.toFixed(1)}`)}">
        <rect class="hit" x="${cx - colW / 2 + 1}" y="14" width="${colW - 2}" height="${H2 - 30}" rx="4"/>
        <rect class="bar-m" x="${cx - bw / 2}" y="${(mid - 9 - hm).toFixed(1)}" width="${bw}" height="${hm.toFixed(1)}" rx="2" style="--d:${i * 70}ms"/>
        <rect class="bar-e" x="${cx - bw / 2}" y="${mid + 9}" width="${bw}" height="${he.toFixed(1)}" rx="2" style="--d:${i * 70 + 35}ms"/>
        <circle class="node" cx="${cx}" cy="${mid}" r="5.5"/>
        <text class="idx${r.s ? ' idx-label' : ''}" x="${cx}" y="${H2 - 3}">${esc(r.s || String(i + 1).padStart(2, '0'))}</text>
      </g>`;
    }).join('');
    card.innerHTML = `${head()}
      <div class="gene">
        <svg viewBox="0 0 ${W} ${H2}"${rows.length < 4 ? ` style="max-width:${Math.round(W * 1.4)}px;margin-inline:auto"` : ''} role="group" aria-label="Management and employee scores across ${rows.length} areas">
          <text class="lane lane-m" x="0" y="${mid - 34}">Mgmt</text>
          <text class="lane lane-e" x="0" y="${mid + 44}">Staff</text>
          <line class="strand" x1="${x0}" x2="${W - 6}" y1="${mid}" y2="${mid}"/>
          ${cols}
        </svg>
      </div>
      <div class="viz-legend"><span><i class="sw" style="background:var(--purple)"></i>Management view</span><span><i class="sw" style="background:var(--gold)"></i>Employee view</span><span>Taller = higher score (1–4)</span><span><i class="sw" style="background:var(--crimson);border-radius:50%"></i>Wide gap</span></div>
      <div class="viz-detail${H.plan ? ' is-plan' : ''}" aria-live="polite"></div>`;
    return $$('.col', card);
  }

  function initHeroViz() {
    const card = $('#hero-viz');
    if (!card || !ROWS.length) return;
    const items = CFG.viz === 'gene' ? renderGene(card, ROWS) : renderGrid(card, ROWS);
    const detail = $('.viz-detail', card);
    const flagged = ROWS.map((r, i) => (r.gap >= 1 ? i : -1)).filter((i) => i >= 0);
    const hint = H.hint || (CFG.viz === 'gene' ? 'Select any column to see its gap and actions.' : 'Select any row to see its gap and first action.');
    const every = H.plan ? 6500 : 3600;
    let current = 0, timer = null, userTook = false;

    function select(i) {
      current = i;
      items.forEach((el, k) => el.setAttribute('aria-pressed', k === i ? 'true' : 'false'));
      detail.innerHTML = detailHTML(ROWS[i]) + (userTook ? '' : `<p class="viz-hint">${esc(hint)}</p>`);
    }
    const stop = () => { clearInterval(timer); timer = null; };
    const play = () => {
      if (REDUCED || userTook || timer || flagged.length < 2) return;
      timer = setInterval(() => {
        const pos = flagged.indexOf(current);
        select(flagged[(pos + 1) % flagged.length]);
      }, every);
    };
    const take = (i) => { userTook = true; stop(); select(i); };

    items.forEach((el, i) => {
      el.addEventListener('click', () => take(i));
      el.addEventListener('keydown', (e) => {
        if (el.tagName !== 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); take(i); }
      });
    });
    card.addEventListener('mouseenter', stop);
    card.addEventListener('mouseleave', play);
    card.addEventListener('focusin', stop);

    select(0);
    setTimeout(() => { card.classList.add('is-filled'); setTimeout(play, 1200); }, REDUCED ? 0 : 300);
  }

  /* ---------- Reveal once (timeline) ---------- */
  function revealOnce(selector, threshold = 0.35) {
    const els = $$(selector);
    if (!els.length) return;
    if (!('IntersectionObserver' in window) || REDUCED) { els.forEach((e) => e.classList.add('is-in')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { threshold });
    els.forEach((e) => io.observe(e));
  }

  /* ---------- Waitlist ("Let me know when it's ready") ---------- */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function initForms() {
    $$('form.notify').forEach((form) => {
      const status = document.getElementById(form.dataset.status);
      const say = (msg) => { if (status) status.textContent = msg; };
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = form.querySelector('input[type="email"]');
        const email = input.value.trim();
        if (!EMAIL_RE.test(email)) { say('Please enter a valid email address.'); input.focus(); return; }
        const btn = form.querySelector('button[type="submit"]');
        btn.disabled = true;
        try {
          if (!CFG.formEndpoint) throw new Error('no endpoint');
          const fd = new FormData(form);
          fd.set('page', CFG.variant);
          const r = await fetch(CFG.formEndpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
          if (!r.ok) throw new Error(String(r.status));
          form.reset();
          say(`Thanks. We will email ${email} when ${CFG.brand} opens for beta.`);
        } catch (err) {
          openMail(email);
          say(CFG.contact ? `Your email app should open with a short note to the founders. If it doesn’t, write to ${CFG.contact}.` : 'Thanks for your interest.');
        } finally {
          btn.disabled = false;
        }
      });
    });
  }
  function openMail(email) {
    if (!CFG.contact) return;
    const subject = `${CFG.brand}: let me know when it’s ready`;
    const body = `Please let me know when ${CFG.brand} is ready.\n\nMy email: ${email}\n(Sent from the ${CFG.variant} page)`;
    window.location.href = `mailto:${CFG.contact}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  initHeroViz();
  revealOnce('.compare', 0.3);
  initForms();
})();
