/* PIVC Phase 2 prototype - demo only, sample data, no backend. */

const ROLES = {
  rm: {
    key: 'rm', label: 'RM', person: 'Rohit Menon', initials: 'RM',
    region: 'West - 2', branch: 'Kothrud',
    rights: { remark: true, resend: true, download: true, watch: true },
    line: 'Their region and branch. Open a case, comment on Under Review cases, resend the link (reason required), download the case.',
  },
  spok: {
    key: 'spok', label: 'SPOK', person: 'Nilesh Patil', initials: 'NP',
    region: 'West - 2', branches: true,
    rights: { remark: true, resend: true, download: false, watch: true },
    line: 'Covers several branches in West - 2. Region and branch filters, comments on Under Review cases, resend. No download.',
  },
  region: {
    key: 'region', label: 'Region Admin', person: 'Sandeep Kulkarni', initials: 'SK',
    region: 'West - 2', branches: true,
    rights: { remark: false, resend: true, download: false, watch: true },
    line: 'Every branch in West - 2. Can open a case and resend the link. Cannot comment or download.',
  },
  partner: {
    key: 'partner', label: 'Partner (POSP)', person: 'Sahayak Insurance Services', initials: 'SI',
    partner: 'Sahayak Insurance Services',
    rights: { remark: false, resend: true, download: false, watch: true },
    line: 'The same case view as the RM for their own cases, without the download.',
  },
  compliance: {
    key: 'compliance', label: 'Compliance', person: 'Meera Shah', initials: 'MS',
    rights: { remark: false, resend: false, download: true, watch: true },
    line: 'Read only, all regions. Open a case, play the recording, download the case. No comment, no resend, no edit.',
  },
};

const ROLE_ORDER = ['rm', 'spok', 'region', 'partner', 'compliance'];
const STORE_KEY = 'pivc-phase2-demo-v6';

/* Board columns and count strip: the PIVC status buckets, in the order the PIVC
   dashboard shows them. */
const STAGES = [
  { key: 'In Progress', label: 'IN PROGRESS', tone: 'new' },
  { key: 'Under Review', label: 'UNDER REVIEW', tone: 'prog' },
  { key: 'System Verified', label: 'SYSTEM VERIFIED', tone: 'res' },
  { key: 'Auditor Verified', label: 'AUDITOR VERIFIED', tone: 'res' },
  { key: 'Auditor Not Verified', label: 'AUDITOR NOT VERIFIED', tone: 'esc' },
  { key: 'Non Contactable', label: 'NON CONTACTABLE', tone: 'aband' },
];

const KPI = [{ key: 'all', label: 'All cases' }].concat(STAGES.map((s) => ({ key: s.key, label: s.label })));

const BLANK_FILTERS = {
  company: 'all', region: 'all', branch: 'all',
  statusType: 'all', posp: 'all',
  dates: ['issue'], from: '', to: '', cycle: 'all', searchBy: 'all', q: '',
};
const DATE_FIELDS = [
  { key: 'issue', label: 'Issue date' },
  { key: 'lock', label: 'Lock date' },
  { key: 'login', label: 'Login date' },
  { key: 'payout', label: 'Payout' },
];
function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
/* A case is payment eligible 40 days after the sale: 30 days FLC plus 10 days courier. */
function payoutDate(t) {
  const sale = String(t.entryDate || '').slice(0, 10);
  return sale ? addDays(sale, 40) : '';
}
/* Payout cycles: 1st to 15th is paid on the 10th of the next month, 16th to month end on the 25th. */
function cycleOf(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const firstHalf = d <= 15;
  const start = `${y}-${pad(m)}-${firstHalf ? '01' : '16'}`;
  const end = firstHalf ? `${y}-${pad(m)}-15` : new Date(y, m, 0).toISOString().slice(0, 10);
  const payM = m === 12 ? 1 : m + 1;
  const payY = m === 12 ? y + 1 : y;
  const payDay = firstHalf ? 10 : 25;
  return {
    key: start,
    start,
    end,
    label: `${firstHalf ? '1-15' : '16-end'} ${MON[m - 1]} ${y} · paid ${payDay} ${MON[payM - 1]} ${payY}`,
  };
}
function cyclesIn(rows) {
  const seen = new Map();
  rows.forEach((t) => {
    const c = cycleOf(payoutDate(t));
    if (c && !seen.has(c.key)) seen.set(c.key, c);
  });
  return [...seen.values()].sort((a, b) => (a.start < b.start ? 1 : -1));
}
function dateOf(t, key) {
  if (key === 'issue') return String(t.lockDate || '').slice(0, 10);
  if (key === 'lock') return String(t.entryDate || '').slice(0, 10);
  if (key === 'payout') return payoutDate(t);
  return String(t.linkSentAt || '').slice(0, 10);
}

const state = {
  role: 'rm',
  view: 'board',
  layout: 'list',
  tl: false,
  msOpen: false,
  ch: { email: true, wa: true },
  reasonDraft: '',
  id: null,
  kpi: 'all',
  q: '',
  f: Object.assign({}, BLANK_FILTERS),
  resendOpen: false,
  rail: true,
};

let tickets = load();

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return JSON.parse(JSON.stringify(SAMPLE_TICKETS));
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(tickets)); } catch (e) {}
}
function resetData() {
  tickets = JSON.parse(JSON.stringify(SAMPLE_TICKETS));
  save();
  state.view = 'board'; state.id = null; state.kpi = 'all'; state.q = '';
  state.f = Object.assign({}, BLANK_FILTERS);
  render();
  toast('Sample data reset.');
}

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmtDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}-${MON[Number(m) - 1]}-${y}`;
}
function fmtDateTime(iso) {
  if (!iso) return '—';
  const [date, time = '00:00'] = String(iso).split('T');
  const [hh, mm] = time.split(':');
  const h = Number(hh);
  const ap = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${fmtDate(date)} ${pad(h12)}:${mm} ${ap}`;
}
function fmtWhen(iso) {
  if (!iso) return '—';
  const [date, time = '00:00'] = String(iso).split('T');
  const [y, m, d] = date.split('-');
  const [hh, mm] = time.split(':');
  const h = Number(hh);
  const ap = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${Number(d)} ${MON[Number(m) - 1]} ${y}, ${h12}:${mm} ${ap}`;
}
function nowIso() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const PILL_TONE = {
  'In Progress': 'blue', 'Under Review': 'yellow',
  'System Verified': 'green', 'Auditor Verified': 'green', 'Auditor Not Verified': 'red',
  'Non Contactable': 'slate',
  'On record': 'green', 'No waiver': 'slate', 'Waiver applied': 'violet',
};
function pill(status) {
  if (!status || status === '—') return `<span class="pill slate">—</span>`;
  return `<span class="pill ${PILL_TONE[status] || 'slate'}">${esc(status)}</span>`;
}
function role() { return ROLES[state.role]; }
function ticketById(id) { return tickets.find((t) => t.id === id); }
function tno(t) { return t.ticketNo || t.id; }

/* Region Admin sees only their region. RM, VRM and Compliance see everything. */
function branchOf(t) {
  const p = String(t.division || '').split(' - ');
  return p.length > 1 ? p[1] : String(t.region || '');
}

/* Who sees which cases. Partner sees only their own cases, everyone else sees
   their region, compliance sees everything. */
function scoped() {
  const r = role();
  if (r.partner) return tickets.filter((t) => t.partner === r.partner);
  if (r.region) return tickets.filter((t) => t.region === r.region);
  return tickets.slice();
}

function filterMatch(t) {
  const f = state.f;
  if (f.company !== 'all' && t.company !== f.company) return false;
  if (f.region !== 'all' && t.region !== f.region) return false;
  if (f.branch !== 'all' && branchOf(t) !== f.branch) return false;

  if (f.statusType !== 'all' && t.pivcStatus !== f.statusType) return false;
  if (f.posp !== 'all' && t.partner !== f.posp) return false;
  if ((f.dates || []).includes('payout') && f.cycle && f.cycle !== 'all') {
    const c = cyclesIn(scoped()).find((z) => z.key === f.cycle);
    const d = payoutDate(t);
    if (!c || !d || d < c.start || d > c.end) return false;
  }
  if (f.from || f.to) {
    const keys = (f.dates && f.dates.length) ? f.dates : ['issue'];
    const hit = keys.some((k) => {
      const d = dateOf(t, k);
      if (!d) return false;
      if (f.from && d < f.from) return false;
      if (f.to && d > f.to) return false;
      return true;
    });
    if (!hit) return false;
  }
  const q = String(f.q || '').trim().toLowerCase();
  if (q) {
    const x = extra(t);
    const pool =
      f.searchBy === 'policy' ? [t.policyNo]
      : f.searchBy === 'name' ? [t.customer]
      : f.searchBy === 'mobile' ? [x.mob, String(x.mob).replace(/\D/g, '')]
      : f.searchBy === 'pan' ? [x.pan]
      : f.searchBy === 'application' ? [t.appNo]
      : f.searchBy === 'ome' ? [x.ome, t.ticketNo]
      : [t.policyNo, t.customer, t.appNo, x.pan, x.ome, t.ticketNo, x.mob];
    if (!pool.some((v) => String(v || '').toLowerCase().includes(q))) return false;
  }
  return true;
}

function outcomeOf(t) {
  if (t.pivcStatus === 'System Verified' || t.pivcStatus === 'Auditor Verified') return 'Verified';
  if (t.pivcStatus === 'Auditor Not Verified') return 'Not Verified';
  if (t.pivcStatus === 'Non Contactable') return 'Non Contactable';
  return 'Pending';
}

function baseRows() {
  return scoped().filter(filterMatch);
}
function visible() {
  return baseRows();
}

const ICON = {
  eye: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
  dl: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg>',
  bell: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>',
  help: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 1 1 3.6 2.4c-.7.3-1.1 1-1.1 1.8v.3"/><path d="M12 17.2h.01"/></svg>',
  menu: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/></svg>',
  send: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 2 11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>',
  back: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>',
  lock: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  copy: '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  doc: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8"/><path d="M8 12h8"/><path d="M8 16h5"/></svg>',
  grid: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  phone: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
  search: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  chat: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.5 9.5 0 0 1-3.8-.8L3 21l1.9-5.1a8.4 8.4 0 0 1-.9-3.9 8.4 8.4 0 0 1 8.5-8.4 8.4 8.4 0 0 1 8.5 8z"/></svg>',
  chev: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>',
  caret: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>',
};

/* ---------- shell ---------- */
const NAV = [
  { label: 'Dashboards', icon: 'grid' },
  { label: 'RFQ 2.0', icon: 'grid', badge: 'NEW' },
  { label: 'PIVC', icon: 'phone', open: true, children: [
      { label: 'Tickets', active: true },
    ] },
  { label: 'Policy Search', icon: 'search' },
  { label: 'Content', icon: 'doc' },
  { label: 'Approval Report', icon: 'doc' },
  { label: 'New Policy', icon: 'doc' },
  { label: 'WhatsApp Support', icon: 'chat' },
  { label: 'Claims', icon: 'doc', badge: 'NEW' },
  { label: 'Help Desk', icon: 'doc', chev: true },
  { label: 'Payout Grid', icon: 'doc' },
  { label: 'Payout Management', icon: 'doc' },
  { label: 'Partner Management', icon: 'doc' },
  { label: 'Offline Report', icon: 'doc' },
];

function railHTML() {
  return `
  <aside class="rail ${state.rail ? '' : 'collapsed'}">
    <div class="logo">
      <div class="logo-mark">P</div>
      <div class="logo-word">Probus</div>
    </div>
    <nav class="nav">
      ${NAV.map((item) => {
        if (item.children) {
          return `<div class="navgroup">
            <div class="navitem parent">${ICON[item.icon]}<span class="lbl">${esc(item.label)}</span><span class="spacer"></span>${ICON.caret}</div>
            ${item.children
              .map((c) => `<button class="navsub ${c.active ? 'active' : ''}" ${c.active ? '' : `data-inert="${esc(c.label)}"`}>${esc(c.label)}</button>`)
              .join('')}
          </div>`;
        }
        return `<button class="navitem" data-inert="${esc(item.label)}">
          ${ICON[item.icon]}<span class="lbl">${esc(item.label)}</span><span class="spacer"></span>
          ${item.badge ? `<span class="navbadge">${esc(item.badge)}</span>` : ''}${item.chev ? ICON.chev : ''}
        </button>`;
      }).join('')}
    </nav>
  </aside>`;
}

function topbarHTML() {
  const r = role();
  return `
  <header class="topbar">
    <button class="hamb" id="btn-rail" title="Show or hide the menu">${ICON.menu}</button>
    <div class="page-title">PIVC Dashboard</div>
    <span class="spacer"></span>
    <div class="demo-switch" title="Demo only: switch whose eyes you are looking through. Not in the product.">
      <span class="lbl">Demo view</span>
      <select id="roleswitch">
        ${ROLE_ORDER.map((k) => `<option value="${k}" ${k === state.role ? 'selected' : ''}>${ROLES[k].label}</option>`).join('')}
      </select>
    </div>
    <button class="icon-btn" data-inert="Notifications">${ICON.bell}</button>
    <button class="icon-btn" data-inert="Help">${ICON.help}</button>
    <div class="user-chip">
      <div class="avatar">${esc(r.initials)}</div>
      <div>
        <div class="user-name">${esc(r.person)}</div>
        <div class="user-role">${esc(r.label)}</div>
      </div>
    </div>
  </header>`;
}

function scopeTag(r) {
  const bits = [r.region, r.branch].filter(Boolean);
  return bits.length ? `<span class="rscope">${esc(bits.join(' \u00b7 '))}</span>` : '';
}

function rolebarHTML() {
  const r = role();
  const ro = !r.rights.remark && !r.rights.resend;
  return `
  <div class="rolebar">
    <span class="tag ${ro ? 'ro' : ''}">Viewing as ${esc(r.label)}</span>
    <span class="rline"><b>${esc(r.person)}</b> — ${esc(r.line)}</span>
    ${scopeTag(r)}
    <span class="spacer"></span>
    <span class="samplebadge">Sample data</span>
  </div>`;
}

/* ---------- filter card ---------- */
function opts(list, cur, allLabel) {
  const head = allLabel ? `<option value="all" ${cur === 'all' ? 'selected' : ''}>${esc(allLabel)}</option>` : '';
  return head + list.map((o) => `<option value="${esc(o)}" ${o === cur ? 'selected' : ''}>${esc(o)}</option>`).join('');
}

function shortDate(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).split('-');
  return d && m ? `${d}/${m}/${String(y).slice(2)}` : iso;
}

function dateBarHTML() {
  const f = state.f;
  const chosen = (f.dates || []).map((k) => (DATE_FIELDS.find((d) => d.key === k) || {}).label).filter(Boolean);
  const field = chosen.length ? chosen.join(', ') : 'Issue date';
  return `<div class="dfull">
    <details class="ms dsel" ${state.msOpen ? 'open' : ''} id="ms-dates">
      <summary title="${esc(field)}">${esc(field)}<span class="caret">${ICON.caret}</span></summary>
      <div class="msmenu dmenu">
        ${DATE_FIELDS.map((d) => `<label class="msrow"><input type="checkbox" data-date="${d.key}" ${(f.dates || []).includes(d.key) ? 'checked' : ''}> ${esc(d.label)}</label>`).join('')}
        ${(f.dates || []).includes('payout')
          ? `<select class="dbdate" id="f-cycle" title="Payout cycle">
              <option value="all" ${f.cycle === 'all' ? 'selected' : ''}>All cycles</option>
              ${cyclesIn(scoped()).map((c) => `<option value="${esc(c.key)}" ${f.cycle === c.key ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}
            </select>`
          : ''}
      </div>
    </details>
    <input type="date" class="dbdate" id="f-from" value="${esc(f.from)}" title="From date">
    <span class="dbto">to</span>
    <input type="date" class="dbdate" id="f-to" value="${esc(f.to)}" title="To date">
  </div>`;
}

function filtersHTML() {
  const rows = scoped();
  const uniq = (k) => [...new Set(rows.map((t) => t[k]).filter(Boolean))].sort();
  const branches = [...new Set(rows.map(branchOf).filter(Boolean))].sort();
  const r = role();
  const f = state.f;
  const regionField =
    r.key === 'compliance' || r.branches
      ? `<div class="field w-region"><label>Region</label><select id="f-region">${opts(uniq('region'), f.region, 'All regions')}</select></div>`
      : r.region
        ? ''
        : '';
  const branchField = r.branches
    ? `<div class="field w-branch"><label>Branch</label><select id="f-branch">${opts(branches, f.branch, 'All branches')}</select></div>`
    : r.branch
      ? ''
      : '';
  const searchOpts = [
    ['all', 'All'], ['mobile', 'Mobile no.'], ['pan', 'PAN no.'], ['application', 'Application no.'],
    ['policy', 'Policy no.'], ['ome', 'OME number'], ['name', 'Customer name'],
  ].filter(([v]) => r.key !== 'partner' || v !== 'pan');
  const pospField = r.key === 'partner'
    ? ''
    : `<div class="field w-posp"><label>POSP</label><select id="f-posp">${opts(uniq('partner'), f.posp, 'All POSPs')}</select></div>`;
  return `
  <div class="card fcard ftool">
    <div class="ftoolrow">
      ${dateBarHTML()}
      <div class="field w-status"><label>Status Type</label><select id="f-statusType">${opts(STAGES.map((s) => s.key), f.statusType, 'All')}</select></div>
      ${pospField}
      <div class="field w-company"><label>Company</label><select id="f-company">${opts(uniq('company'), f.company, 'All')}</select></div>
      ${regionField}
      ${branchField}
      <div class="fsearch">
        <div class="searchbar">
          <select id="f-searchBy" class="sb-pick" aria-label="Search in">
            ${searchOpts.map(([v, l]) => `<option value="${v}" ${f.searchBy === v ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
          <span class="sb-icon">${ICON.search}</span>
          <input id="f-q" class="sb-input" placeholder="Mobile, PAN, application / policy" value="${esc(f.q)}">
        </div>
        <button class="btn primary" id="btn-search">Search</button>
      </div>
      <div class="fbtns"><button class="btn ghost" id="btn-reset">Reset</button></div>
    </div>
  </div>`;
}

function cardActions(t) {
  const r = role();
  if (r.key === 'compliance') {
    return `<button class="tcbtn ghost" data-dl="${esc(t.id)}">Download</button>`;
  }
  return '';
}

function cardFooter(t) {
  if (role().key !== 'rm') return '';
  return `<div class="tc-foot"><button class="tlink" data-open="${esc(t.id)}">Open</button><button class="tlink" data-resend="${esc(t.id)}" title="Reset and send a new link (reason required)">Link</button></div>`;
}

function cardHTML(t) {
  const stage = STAGES.find((s) => s.key === t.pivcStatus) || STAGES[0];
  const x = extra(t);
  return `
  <article class="tcard tone-${stage.tone}" ${role().key === 'compliance' ? '' : `data-open="${esc(t.id)}"`}>
    <div class="tc-num">
      <span class="tno">${esc(tno(t))}</span>
      <button class="copybtn" data-inert="Copy ticket number" title="Copy">${ICON.copy}</button>
      <span class="spacer"></span>
      ${cardActions(t)}
    </div>
    <div class="tc-ome">
      <span class="omeno">${esc(x.ome)}</span>
      <button class="copybtn" data-inert="Copy OME number" title="Copy">${ICON.copy}</button>
    </div>
    <div class="tcf">
      <div class="k">Policy No</div><div class="v mono">${esc(t.policyNo)}</div>
      <div class="k">Application No</div><div class="v mono">${esc(t.appNo)}</div>
      <div class="k">Sub Product</div><div class="v">${esc(t.subProduct)}</div>
      <div class="k">Company</div><div class="v">${esc(t.company)}</div>
      <div class="k">Partner Name</div><div class="v">${esc(t.partner)}</div>
    </div>
    ${cardFooter(t)}
  </article>`;
}

/* ---------- tickets list: one row per case, only what decides the next step ---------- */
function listRow(t) {
  const x = extra(t);
  const r = role();
  const acts = r.key === 'compliance'
    ? `<button class="lvpill ghost" data-dl="${esc(t.id)}">Download</button>`
    : `${r.rights.resend ? `<button class="lvpill ghost" data-resend="${esc(t.id)}">Link</button>` : ''}
       <button class="lvpill primary" data-open="${esc(t.id)}">Open Ticket</button>`;
  if (r.key === 'partner') {
    return `<tr class="lvrow" data-open="${esc(t.id)}">
      <td><div class="lvt mono">${esc(t.ticketNo)}</div></td>
      <td><div class="lvt mono">${esc(t.policyNo)}</div></td>
      <td>
        <div class="lvt">${esc(t.customer)}</div>
        <div class="lvs mono">${esc(x.mob)}</div>
      </td>
      <td><div class="lvt w">${esc(t.product)} &middot; ${esc(t.subProduct)}</div></td>
      <td><div class="lvt w">${esc(t.company)}</div></td>
      <td><div class="lvt mono">${esc(t.appNo)}</div></td>
      <td>${pill(t.pivcStatus)}</td>
      <td class="lvact">${acts}</td>
    </tr>`;
  }
  return `<tr class="lvrow" data-open="${esc(t.id)}">
    <td>
      <div class="lvt mono">${esc(t.ticketNo)}</div>
      <div class="lvs mono">${esc(t.policyNo)}</div>
    </td>
    <td>
      <div class="lvt">${esc(t.customer)}</div>
      <div class="lvs mono">${esc(x.mob)}</div>
    </td>
    <td>
      <div class="lvt">${esc(t.product)} &middot; ${esc(t.subProduct)}</div>
      <div class="lvs">${esc(t.company)}</div>
    </td>
    <td>
      <div class="lvt">${esc(t.partner)}</div>
      <div class="lvs">${esc(t.region)} &middot; ${esc(t.division)}</div>
    </td>
    <td>${pill(t.pivcStatus)}</td>
    <td class="lvact">${acts}</td>
  </tr>`;
}

function listHTML() {
  const partner = role().key === 'partner';
  const P = partner ? '14%' : '14%';
  const C = partner ? '21%' : '16%';
  const PR = partner ? '30%' : '19%';
  const PO = '19%';
  const ST = partner ? '13%' : '11%';
  const rows = visible().slice().sort((a, b) => (a.entryDate < b.entryDate ? -1 : a.entryDate > b.entryDate ? 1 : 0));
  if (!rows.length) return `<div class="card listcard"><div class="noitems">No tickets match these filters.</div></div>`;
  if (partner) {
    return `<div class="card listcard">
      <table class="lvtbl lv-posp">
        <thead>
          <tr>
            <th>Ticket</th>
            <th>Policy</th>
            <th>Customer</th>
            <th>Product</th>
            <th>Company</th>
            <th>Application no.</th>
            <th>Status</th>
            <th style="width:176px"></th>
          </tr>
        </thead>
        <tbody>${rows.map(listRow).join('')}</tbody>
      </table>
    </div>`;
  }
  return `<div class="card listcard">
    <table class="lvtbl">
      <thead>
        <tr>
          <th style="width:${P}">Ticket / policy</th>
          <th style="width:${C}">Customer</th>
          <th style="width:${PR}">Product / company</th>
          <th style="width:${PO}">POSP / region</th>
          <th style="width:${ST}">Status</th>
          <th style="width:196px"></th>
        </tr>
      </thead>
      <tbody>${rows.map(listRow).join('')}</tbody>
    </table>
  </div>`;
}

function boardHTML() {
  const rows = visible();
  return `<div class="board">
    ${STAGES.map((s) => {
      const items = rows.filter((t) => t.pivcStatus === s.key);
      return `<section class="col tone-${s.tone}">
        <div class="col-head"><span class="cname">${esc(s.label)}</span><span class="cnt">${items.length}</span></div>
        <div class="col-body">${items.length ? items.map(cardHTML).join('') : `<div class="noitems">No tickets</div>`}</div>
      </section>`;
    }).join('')}
  </div>`;
}

/* ---------- list view (same rows, dense table) ---------- */
const FIRST = ['Suresh', 'Meena', 'Rakesh', 'Anita', 'Vijay', 'Pooja', 'Nitin', 'Kavita', 'Ashok', 'Rekha', 'Sameer', 'Divya'];
const REL = ['Wife', 'Husband', 'Mother', 'Father', 'Son', 'Daughter'];
const OCC = ['Self employed', 'Salaried - private', 'Business owner', 'Salaried - government', 'Retired'];
const EDU = ['HSC', 'Graduate', 'Post graduate', 'SSC'];
const CITIES = ['Pune', 'Mumbai', 'Nagpur', 'Nashik', 'Thane', 'Surat', 'Ahmedabad', 'Indore'];
const PAYMODE = ['Yearly', 'Half yearly', 'Monthly', 'Quarterly'];
const PLANWORD = ['SMART', 'PRIME', 'CLASSIC', 'SECURE'];
const RIDER = ['None', 'Critical illness rider', 'Accidental death rider'];
const Q6 = [
  'Do you agree with all the terms and conditions mentioned in the policy document/illustration?',
  'This will be a completely fresh and new policy, which will not be clubbed with or have any link to any of your old or existing policies.',
  'You will be getting only those benefits that are mentioned in the policy document/illustration.',
  'Were the benefits explained to you limited only to those mentioned in your policy document/illustration, with no additional offers such as a cashless card, gold coin, overdraft facility, cashback, loan, EMI waiver, or any other benefit?',
  'Is it correct that you have not been instructed by anyone to withhold any benefit or offer from us during this verification call?',
  'Have you received the policy document?',
];
const EXTRA = new Map();

function idxOf(t) {
  const i = tickets.findIndex((x) => x.id === t.id);
  return i < 0 ? 0 : i;
}

function inr(v) {
  const s = String(v);
  if (s.length <= 3) return '₹' + s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return '₹' + rest + ',' + last3;
}

function extra(t) {
  if (EXTRA.has(t.id)) return EXTRA.get(t.id);
  const n = idxOf(t);
  const p2 = (v) => String(v).padStart(2, '0');
  const surname = (t.customer || 'Customer').split(' ').slice(-1)[0];
  const dob = `${p2(1 + (n % 27))}/${p2(1 + (n % 11))}/${1972 + (n % 20)}`;
  const mobRaw = '9' + String(820000000 + n * 137911).slice(0, 9);
  const mob = '+91 ' + mobRaw.slice(0, 5) + ' ' + mobRaw.slice(5);
  const pan = 'BTLPM' + (4921 + n * 13) + 'K';
  const father = FIRST[n % FIRST.length] + ' ' + surname;
  const slug = (t.customer || 'customer').toLowerCase().replace(/[^a-z]/g, '').slice(0, 10);
  const email = slug + (10 + (n % 80)) + '@gmail.com';
  const ome = 'OME' + (11899156 - n * 137);
  const city = CITIES[n % CITIES.length];
  const regionShort = String(t.region || '').split('-')[0].trim();
  const verified = ['Auditor Verified', 'System Verified', 'WC Verified'].indexOf(t.pivcStatus) >= 0 || t.wcStatus === 'WC Verified';
  const notVerified = t.pivcStatus === 'Auditor Not Verified' || t.wcStatus === 'WC Rejected';
  const lifeSame = n % 3 !== 0;
  const x = {
    ome,
    misLanguage: n % 3 === 0 ? 'Hindi' : 'English',
    chose: ['—', 'Online', 'WhatsApp', 'Call back'][n % 4],
    dob,
    mob,
    altMob: n % 3 === 0 ? '—' : '+91 9' + String(760000000 + n * 9137).slice(0, 9),
    email,
    pan,
    father,
    address: `${['S/O', 'W/O', 'D/O'][n % 3]} ${father}, ${city.toUpperCase()} ROAD, WARD NO ${(n % 40) + 1}, ${regionShort.toUpperCase()}, INDIA`,
    nationality: 'Indian',
    nri: '—',
    life: lifeSame
      ? { name: t.customer, dob, mob: '—', pan: '—', email }
      : { name: FIRST[(n + 4) % FIRST.length] + ' ' + surname, dob: `${p2(1 + (n % 20))}/0${1 + (n % 9)}/${1980 + (n % 15)}`, mob: '+91 9' + String(810000000 + n * 7717).slice(0, 9), pan: 'CQTPK' + (3311 + n * 7) + 'M', email: '—' },
    nominee: {
      name: FIRST[(n + 6) % FIRST.length] + ' ' + surname,
      dob: `${p2(1 + (n % 26))}/0${1 + (n % 9)}/${1985 + (n % 15)}`,
      relation: REL[n % REL.length],
    },
    payMode: PAYMODE[n % PAYMODE.length],
    plan: t.company.split(' ')[0].toUpperCase() + ' ' + PLANWORD[n % PLANWORD.length],
    variant: n % 4 === 0 ? '—' : 'Variant ' + (1 + (n % 3)),
    term: [15, 20, 25, 30][n % 4] + ' years',
    ppt: [5, 7, 10, 13][n % 4] + ' years',
    pptMode: '—',
    rider: RIDER[n % RIDER.length],
    logDate: t.entryDate,
    startDate: n % 3 === 0 ? '—' : t.entryDate,
    issueDate: t.entryDate,
    sumAssured: inr([500000, 1000000, 2500000, 5000000, 7500000][n % 5]),
    netPremium: inr([12000, 24000, 36000, 48000, 60000][n % 5]),
    grossPremium: inr([12500, 24500, 36500, 48500, 60500][n % 5]),
    existingCustomer: t.existingCustomer || 'No',
    interstate: t.inState === 'Yes' ? 'No' : 'Yes',
    occupation: OCC[n % OCC.length],
    education: EDU[n % EDU.length],
    income: inr([300000, 600000, 900000, 1200000, 1800000][n % 5]),
    rmPhone: '9' + String(841482359 + n * 3).slice(0, 9),
    rmMail: slug + '.rm@probusinsurance.com',
    pospPhone: '9' + String(977472193 + n * 7).slice(0, 9),
    pospMail: slug + '.posp@gmail.com',
    verified,
    notVerified,
    calls: t.hasPivc ? (n % 3) : 0,
    link: `https://pivc.probusinsurance.com/pivc/${ome}POL${String(29148 + n * 7)}`,
    opened: verified ? '1 time' : '—',
    failedLogins: verified ? 0 : n % 2,
    expiry: 'no expiry',
  };
  EXTRA.set(t.id, x);
  return x;
}

/* ---------- remark log: remarks and customer updates in one running log ---------- */
function logHTML(t) {
  const items = [...t.remarks, ...(t.updates || []).map((u) => ({ at: u.at, by: 'Customer', role: 'customer', kind: 'update', tag: 'Customer update', text: u.text }))]
    .sort((a, b) => (a.at < b.at ? 1 : -1));
  if (!items.length) return `<div class="empty">No remarks on this case yet.</div>`;
  return `<div class="log">${items
    .map((r) => {
      const av =
        r.role === 'customer' ? 'cust'
        : r.role === 'system' ? 'sys'
        : r.role === 'partner' ? 'partner'
        : r.role === 'compliance' ? 'comp'
        : 'rm';
      const verifier = r.role === 'caller';
      const who = verifier ? 'Verifier' : r.by;
      const initials = verifier
        ? 'V'
        : r.by
            .split(' ')
            .map((w) => w[0])
            .join('')
            .slice(0, 2)
            .toUpperCase();
      return `<div class="logitem">
        <div class="logav ${av}">${esc(initials)}</div>
        <div style="min-width:0">
          <div class="loghead">
            <span class="who">${esc(who)}</span>
            <span class="pill teal" style="font-size:9.5px">${esc(r.tag)}</span>
            <span class="when">${esc(fmtDateTime(r.at))}</span>
          </div>
          <div class="logtext">${esc(r.text)}</div>
        </div>
      </div>`;
    })
    .join('')}</div>`;
}

if (!('zoom' in state)) state.zoom = null;

function tile(kind, x, t) {
  if (kind === 'pan') {
    return `<div class="thumb pancard">
      <div class="panhead">INCOME TAX DEPARTMENT<br><span>GOVT. OF INDIA</span></div>
      <div class="panlabel">Permanent Account Number</div>
      <div class="panno">${esc(x.pan)}</div>
      <div class="panrow"><span>Name</span><b>${esc(t.customer.toUpperCase())}</b></div>
      <div class="panrow"><span>Date of Birth</span><b>${esc(x.dob)}</b></div>
      <div class="panrow"><span>Signature</span><i class="sig"></i></div>
    </div>`;
  }
  if (kind === 'photo') {
    return `<div class="thumb photocard"><div class="phinit">${esc(t.customer.split(' ').map((w) => w[0]).join('').slice(0, 2))}</div><div class="phcap">Customer photo · sample</div></div>`;
  }
  return `<div class="thumb videocard"><div class="playtri"></div><div class="phcap">Live check · 0:12 · sample</div></div>`;
}

function zoomHTML() {
  if (!state.zoom) return '';
  const t = ticketById(state.id);
  if (!t) return '';
  const x = extra(t);
  const z = state.zoom;
  return `<div class="overlay" id="zoomoverlay">
    <div class="zoomwrap">
      <div class="zoomhead">
        <span>${z.kind === 'pan' ? 'PAN card' : z.kind === 'photo' ? 'Customer photo' : 'Live check video'} · ${esc(t.customer)}</span>
        <span class="spacer"></span>
        <button class="btn small ghost" data-rot="1">${ICON.rot || '⟳'} Rotate</button>
        <button class="icon-btn" id="zoom-x" title="Close">✕</button>
      </div>
      <div class="zoombody">${z.kind === 'video'
        ? `<video class="zoomvideo" controls autoplay muted playsinline><source src="livecheck-sample.mp4" type="video/mp4"><source src="livecheck-sample.webm" type="video/webm"></video>`
        : `<div class="zoominner" style="transform:rotate(${z.rot}deg)">${tile(z.kind, x, t)}</div>`}</div>
    </div>
  </div>`;
}

/* ---------- compliance: the whole case's verification files in one download ---------- */
const CRC_T = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

function zipOf(files) {
  const enc = new TextEncoder();
  const u16 = (n) => [n & 255, (n >> 8) & 255];
  const u32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255];
  const dt = 0;
  const dd = ((2026 - 1980) << 9) | (12 << 5) | 29;
  const parts = [];
  const cd = [];
  let off = 0;
  files.forEach((f) => {
    const nb = enc.encode(f.name);
    const crc = crc32(f.data);
    const n = f.data.length;
    const lh = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(0), ...u16(dt), ...u16(dd), ...u32(crc), ...u32(n), ...u32(n), ...u16(nb.length), ...u16(0), ...nb]);
    parts.push(lh, f.data);
    cd.push({ nb, crc, n, off });
    off += lh.length + n;
  });
  const cdStart = off;
  let cdLen = 0;
  cd.forEach((c) => {
    const h = new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(0), ...u16(dt), ...u16(dd), ...u32(c.crc), ...u32(c.n), ...u32(c.n), ...u16(c.nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(c.off), ...c.nb]);
    parts.push(h);
    cdLen += h.length;
  });
  parts.push(new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(cd.length), ...u16(cd.length), ...u32(cdLen), ...u32(cdStart), ...u16(0)]));
  return new Blob(parts, { type: 'application/zip' });
}

function canvasBytes(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  return new Promise((res) => c.toBlob((b) => b.arrayBuffer().then((a) => res(new Uint8Array(a))), 'image/png'));
}

function sampleStamp(g, w, h, text) {
  g.save();
  g.translate(w / 2, h / 2);
  g.rotate(-Math.PI / 9);
  g.fillStyle = 'rgba(43,61,131,0.10)';
  g.font = 'bold 34px Arial, sans-serif';
  g.textAlign = 'center';
  g.fillText(text, 0, 0);
  g.restore();
  g.textAlign = 'left';
}

function panImage(x, t) {
  return canvasBytes(760, 460, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9cfdd';
    g.lineWidth = 3;
    g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#1b2559';
    g.font = 'bold 24px Arial, sans-serif';
    g.fillText('INCOME TAX DEPARTMENT', 34, 56);
    g.fillStyle = '#4a5468';
    g.font = '16px Arial, sans-serif';
    g.fillText('GOVT. OF INDIA', 34, 82);
    g.fillStyle = '#6b7a90';
    g.font = '14px Arial, sans-serif';
    g.fillText('Permanent Account Number', 34, 130);
    g.fillStyle = '#0f1c3f';
    g.font = 'bold 42px "DejaVu Sans Mono", monospace';
    g.fillText(String(x.pan).split('').join(' '), 34, 182);
    const row = (label, value, y) => {
      g.fillStyle = '#7b8496';
      g.font = '14px Arial, sans-serif';
      g.fillText(label, 34, y);
      g.fillStyle = '#1b2559';
      g.font = 'bold 18px Arial, sans-serif';
      g.fillText(value, 190, y);
    };
    row('Name', String(t.customer).toUpperCase(), 240);
    row('Date of Birth', String(x.dob), 280);
    row('Signature', '', 330);
    g.strokeStyle = '#9aa3b5';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(190, 334);
    g.lineTo(360, 334);
    g.stroke();
    sampleStamp(g, w, h, 'SAMPLE - NOT A REAL DOCUMENT');
    g.fillStyle = '#8b93a4';
    g.font = '13px Arial, sans-serif';
    g.fillText('Mock file made by the PIVC Phase 2 prototype for ' + t.ticketNo + '.', 34, h - 26);
  });
}

function photoImage(t) {
  const initials = String(t.customer).split(' ').map((w2) => w2[0]).join('').slice(0, 2).toUpperCase();
  return canvasBytes(520, 640, (g, w, h) => {
    g.fillStyle = '#eef1f7';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#cfd6e4';
    g.beginPath();
    g.arc(w / 2, h / 2 - 30, 96, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#6b7a90';
    g.font = 'bold 62px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText(initials, w / 2, h / 2 - 8);
    g.textAlign = 'left';
    g.fillStyle = '#4a5468';
    g.font = '20px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('Customer photo · sample', w / 2, h - 64);
    g.font = '14px Arial, sans-serif';
    g.fillStyle = '#8b93a4';
    g.fillText(t.ticketNo, w / 2, h - 34);
    g.textAlign = 'left';
    sampleStamp(g, w, h, 'SAMPLE');
  });
}

async function downloadAllFiles(t) {
  if (!t) return;
  const x = extra(t);
  toast('Preparing the three case files…');
  try {
    const pan = await panImage(x, t);
    const photo = await photoImage(t);
    const vr = await fetch('livecheck-sample.mp4');
    if (!vr.ok) throw new Error('The sample video could not be fetched (' + vr.status + ').');
    const video = new Uint8Array(await vr.arrayBuffer());
    const note = 'Sample verification files for ' + t.ticketNo + ' (' + t.customer + ').\n'
      + 'Made by the PIVC Phase 2 prototype. Not real customer documents.\n'
      + 'PAN card: rendered from the sample case data.\n'
      + 'Customer photo: a placeholder, the prototype holds no real photograph.\n'
      + 'Live check video: one shared sample clip used for every case.\n';
    const zip = zipOf([
      { name: t.ticketNo + '-PAN-card.png', data: pan },
      { name: t.ticketNo + '-customer-photo.png', data: photo },
      { name: t.ticketNo + '-live-check.mp4', data: video },
      { name: 'README.txt', data: new TextEncoder().encode(note) },
    ]);
    const url = URL.createObjectURL(zip);
    const a = document.createElement('a');
    a.href = url;
    a.download = t.ticketNo + '-verification-files.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 6000);
    toast('Downloaded ' + t.ticketNo + ': photo, PAN card, video and a README as one zip.');
  } catch (err) {
    toast(String((err && err.message) || err));
  }
}

/* ---------- ticket detail, in the order of the product case page ---------- */
const CALLER_SCRIPT = 'Confirm that I have read and understood all the terms and condition of this policy. I agree to them. I acknowledge that my eligibility for benefits is limited to those specified in the policy document.';

function whyBanner(t) {
  const x = extra(t);
  if (!x.notVerified) return '';
  const why = [...t.remarks].reverse().find((m) => /Not Verified|Rejected/i.test(m.tag || '') || /Not Verified|Rejected/i.test(m.text || ''));
  const text = why ? String(why.text).replace(/^Marked [^.]*\.\s*Reason:\s*/i, '') : 'No reason recorded on the case.';
  return `<div class="whybanner">
    <div class="whyhead"><span class="whyflag">Not verified</span> Why this case was marked ${esc(t.pivcStatus)}</div>
    <div class="whytext">${esc(text)}</div>
    <div class="whymeta">${esc(why ? why.by : '—')}${why ? ' · ' + esc(fmtWhen(why.at)) : ''}${why ? ' · ' + esc(why.tag || '') : ''}</div>
  </div>`;
}

function linkSentBlock(t) {
  const rows = [{ at: t.linkSentAt, email: true, wa: true }];
  t.resends.forEach((z) => rows.push({ at: z.at, email: /Email/.test(z.channel || 'Email'), wa: /WhatsApp/.test(z.channel || '') }));
  rows.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  const col = (title, cls, key) => {
    const list = rows.filter((r) => r[key]);
    return `<div class="lscol">
      <div class="lshead ${cls}">${title}</div>
      ${list.length
        ? list.map((r) => `<div class="lsrow"><span>${esc(fmtWhen(r.at))}</span><span class="lspill">Sent</span></div>`).join('')
        : '<div class="lsempty">Nothing sent yet</div>'}
    </div>`;
  };
  return `<div class="card lscard"><div class="card-body">
    <div class="sect blockhead">Link sent <span class="muted">· newest first</span></div>
    <div class="lsgrid">${col('Email', 'email', 'email')}${col('WhatsApp', 'wa', 'wa')}</div>
  </div></div>`;
}

function scriptCard() {
  return `<div class="card scriptcard"><div class="card-body">
    <div class="sect blockhead">What the caller reads to the customer <span class="tiny muted">sample wording, replaced later</span></div>
    <div class="scriptline"><span class="scnum">1</span><p>${esc(CALLER_SCRIPT)}</p></div>
    <div class="scriptcue">Pharithi bolo <span class="muted">(say it again)</span></div>
    <div class="scriptline"><span class="scnum">2</span><p>${esc(CALLER_SCRIPT)}</p></div>
  </div></div>`;
}

function reasonCard(t, x) {
  const st = t.pivcStatus || '';
  const k = x.notVerified ? 'notverified' : /Reject/i.test(st) ? 'rejected' : x.verified ? 'verified' : 'pending';
  const why = [...t.remarks].reverse().find((m) => /Not Verified|Rejected/i.test(m.tag || '') || /Not Verified|Rejected/i.test(m.text || ''));
  const reason = why
    ? String(why.text)
        .replace(/^Marked [^.]*\.\s*Reason:\s*/i, '')
        .replace(/^Marked [^.]*\.\s*/i, '')
        .replace(/^([a-z])/, (c) => c.toUpperCase())
    : '';
  const title = {
    notverified: 'Why this case was not verified',
    rejected: 'Why this case was rejected',
    verified: 'Why this case was verified',
    pending: 'Why this case is not verified yet',
  }[k];
  const lead = {
    notverified: 'The auditor did not verify this case, so the policy cannot move ahead on this call.',
    rejected: 'The case was rejected after the check.',
    verified: 'The auditor verified this case. Every answer on the call came back as expected and nothing was flagged.',
    pending: 'The check is not done on this case yet, so there is nothing to verify.',
  }[k];
  const next = {
    notverified: 'Next: the case goes back to the RM and the partner. Nothing is issued until the correction is in and the call is done again.',
    rejected: 'Next: the case is closed. The partner has to raise a fresh proposal for the customer.',
    verified: 'Next: nothing is pending on the call. The case moves ahead for policy issuance.',
    pending: 'Next: the link is resent and the call is retried.',
  }[k];
  return `<div class="card outcard ${k === 'verified' ? 'ok' : k === 'pending' ? 'wait' : 'bad'}">
    <div class="card-body">
      <div class="sect blockhead">${title} <span class="tiny muted">sample wording, replaced later</span></div>
      <div class="outlead">${esc(lead)}</div>
      ${reason ? `<div class="outtext">${esc(reason)}</div>` : ''}
      <div class="outnext">${esc(next)}</div>
      <div class="outmeta">${why ? esc(why.role === 'caller' ? 'Verifier' : why.by) + ' &middot; ' + esc(fmtDateTime(why.at)) + ' &middot; ' + esc(why.tag || '') : esc(st)}</div>
    </div>
  </div>`;
}

function detailHTML(t) {
  const r = role();
  const rights = r.rights;
  const x = extra(t);
  const canDl = r.key === 'rm';
  const resends = [...t.resends].sort((a, b) => (a.at < b.at ? 1 : -1));
  const sends = [
    { at: t.linkSentAt, how: 'Email' },
    ...resends.map((z) => ({ at: z.at, how: z.channel || 'Email' })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1));

  const header = `<div class="card dhead">
    <div class="dhrow">
      <button class="backbtn" id="btn-back">${ICON.back} Back to tickets</button>
      <div class="dhact">
        ${rights.resend ? `<button class="btn small primary" id="btn-resend">${ICON.send} Link</button>` : ''}
        <button class="btn ghost small" id="btn-tl">Timeline</button>
        ${r.key === 'compliance' ? `<button class="btn ghost small" id="btn-dlall" title="Download the photo, the PAN card and the live check video together">${ICON.dl} Download all files</button>` : ''}
        ${canDl ? `<button class="btn ghost small" data-inert="Download case">${ICON.dl} Download case</button>` : ''}
      </div>
    </div>
    <div class="dhrow2">
      <h1 class="dhname">${esc(t.customer.toUpperCase())}</h1>
      <span class="dhstatus">${pill(t.pivcStatus)}</span>
    </div>
  </div>`;

  const row = (k, v, mono, wide) => `<div class="vr${wide ? ' wide' : ''}"><span class="vk">${esc(k)}</span><span class="vv${mono ? ' mono' : ''}">${esc(v)}</span></div>`;
  const vcard = (title, rows, cols) => `<div class="card vcard">
    <div class="card-body">
      <div class="sect blockhead">${esc(title)}</div>
      <div class="vgrid${cols === 2 ? ' cols2' : ''}">${rows}</div>
    </div>
  </div>`;

  const proposal = vcard('Proposal detail', [
    row('Name', t.customer.toUpperCase()),
    row('Date of birth', x.dob),
    row('Mobile number', x.mob, 1),
    row('Alternate mobile', x.altMob, 1),
    row('Email', x.email, 0, 1),
    row('Address', x.address, 0, 1),
    row('PAN number', x.pan, 1),
    row('Nationality', x.nationality),
  ].join(''));

  const la = vcard('Life assured detail', [
    row('Name', x.life.name.toUpperCase()),
    row('Date of birth', x.life.dob),
    row('Mobile number', x.life.mob, 1),
    row('PAN number', x.life.pan, 1),
    row('Email', x.life.email, 0, 1),
  ].join(''));

  const nominee = vcard('Nominee detail', [
    row('Name', x.nominee.name.toUpperCase()),
    row('Date of birth', x.nominee.dob),
    row('Relation', x.nominee.relation),
  ].join(''));

  const policy = vcard('Policy detail', [
    row('Policy number', t.policyNo, 1, 1),
    row('Application number', t.appNo, 1, 1),
    row('Product', t.product),
    row('Sub product', t.subProduct),
    row('Company', t.company),
    row('Paying mode', x.payMode),
    row('Plan', x.plan),
    row('Policy term', x.term),
    row('Premium paying term', x.ppt),
    row('Rider', x.rider),
    row('Sum assured', x.sumAssured),
    row('Net premium', x.netPremium),
    row('Gross premium', x.grossPremium),
    row('Issue date', fmtDate(x.issueDate)),
    row('Lock date', fmtDate(x.logDate)),
    row('Partner', t.partner),
    row('RM', t.rm),
  ].join(''), 2);

  /* partner: no media at all, one spoken line instead */
  const said = r.key === 'partner' && x.notVerified
    ? `<div class="card"><div class="card-body">
        <div class="sect blockhead">What the customer said</div>
        <div class="oneline">"The nominee name is spelled wrong in the policy."</div>
      </div></div>`
    : '';

  const showScript = r.key !== 'partner';
  return `<div class="dwrap">
    ${header}
    ${linkSentBlock(t)}
    ${showScript ? scriptCard() : ''}
    ${said}
    ${reasonCard(t, x)}
    ${r.key === 'partner' ? '' : `<div class="card"><div class="card-body">
      <div class="sect blockhead">Verification assets<span class="sectnote">sample files for the demo</span></div>
      <div class="tiles">
        <div class="tile" data-zoom="photo" title="Open the customer photo">${tile('photo', x, t)}<div class="tilecap">Customer photo</div></div>
        <div class="tile" data-zoom="pan" title="Open the PAN card">${tile('pan', x, t)}<div class="tilecap">PAN card</div></div>
        <div class="tile" data-zoom="video" title="Play the live check video">${tile('video', x, t)}<div class="tilecap">Live check video</div></div>
      </div>
    </div></div>`}
    <div class="vcards">
      <div class="vcol">${proposal}${nominee}</div>
      <div class="vcol">${la}${policy}</div>
    </div>
  </div>`;
}

function auditRows(t, x) {
  const rows = [{ when: t.entryDate, who: 'Portal API', what: 'Case created from the offline MIS' }];
  rows.push({ when: t.linkSentAt, who: 'system', what: 'Status set to Link Sent' });
  t.resends.forEach((z) => rows.push({ when: z.at, who: z.role + ' ' + z.by, what: 'Link reset and sent · reason saved in the remark log' }));
  t.remarks.forEach((m) => {
    if (m.role === 'caller') rows.push({ when: m.at, who: 'Verifier', what: m.tag || 'Remark recorded' });
    else if (m.kind === 'resend' || m.kind === 'reset') return;
    else rows.push({ when: m.at, who: m.role === 'customer' ? 'customer' : m.by, what: m.tag });
  });
  return rows.sort((a, b) => (a.when < b.when ? 1 : -1)).slice(0, 9);
}

/* ---------- resend modal ---------- */
function timelineEntries(t, x) {
  const out = [];
  const link = t.link || (x.link || '');
  out.push({ at: t.linkSentAt, tone: 'mail', title: 'PIVC link sent - mail', tag: 'Automatic',
    lines: [{ v: x.email }, { v: 'Verification link sent to the customer:' }, { link }] });
  out.push({ at: t.linkSentAt, tone: 'wa', title: 'PIVC link sent - WhatsApp', tag: 'Automatic',
    lines: [{ v: x.mob }, { v: 'New link:' }, { link }] });
  out.push({ at: t.linkSentAt, tone: 'auto', title: 'Assigned to ' + t.verifier, tag: 'Auto (round-robin)', lines: [] });
  t.resends.forEach((z) => out.push({
    at: z.at,
    title: 'New link sent - ' + (z.channel === 'Email + WhatsApp' ? 'mail + WhatsApp' : z.channel === 'WhatsApp' ? 'WhatsApp' : 'mail'),
    tag: 'Manual', tone: 'manual',
    lines: [{ v: 'By ' + z.by + ' (' + z.role + ')' }, { v: 'Reason: ' + (z.reason || 'not recorded') }],
  }));
  (t.updates || []).forEach((u) => out.push({
    at: u.at, title: 'Details updated from the customer', tag: 'Automatic', lines: [{ v: u.text }],
  }));
  t.remarks.forEach((m) => {
    if (m.kind === 'resend' || m.kind === 'reset') return;
    if (m.role === 'system' && /Link sent/i.test(m.tag || '')) return;
    out.push({
      at: m.at,
      title: m.tag || 'Remark',
      tag: m.role === 'system' ? 'Automatic' : 'Manual',
      lines: [{ v: (m.role === 'caller' ? 'Verifier' : m.by) + (m.text ? '' : '') }, { v: m.text }].filter((l) => l.v),
    });
  });
  out.push({ at: t.entryDate, title: 'Case created from the offline MIS', tag: 'Automatic',
    lines: [{ v: 'Source: the offline MIS upload' }] });
  return out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

function sheetHTML() {
  if (!state.tl) return '';
  const t = ticketById(state.id);
  if (!t) return '';
  const x = extra(t);
  const rows = timelineEntries(t, x);
  return `<aside class="tlpanel" aria-label="Timeline">
      <div class="tlpanel-head">
        <div>
          <div class="tlpanel-title">Timeline</div>
          <div class="tlpanel-sub">${esc(x.ome)} &middot; what the team did, newest first</div>
        </div>
        <span class="spacer"></span>
        <button class="btn ghost tlhide" id="sheet-x" title="Hide the timeline">Hide &#10005;</button>
      </div>
      <div class="tlthread">
        ${rows.length
          ? rows.map((a) => `<div class="tlentry">
              <span class="tldot tone-${esc(a.tone || 'manual')}"></span>
              <div class="tlwhen">${esc(fmtWhen(a.at))}</div>
              <div class="tlwhat">${esc(a.title)}</div>
              ${a.lines && a.lines.length
                ? `<div class="tlbox">${a.lines.map((l) => l.link
                    ? `<a class="tllink" href="#" data-inert="Open the verification link">${esc(l.link)}</a>`
                    : `<div>${esc(l.v)}</div>`).join('')}</div>`
                : ''}
              <div class="tltag">${esc(a.tag)}</div>
            </div>`).join('')
          : '<div class="empty">Nothing on the timeline yet.</div>'}
      </div>
    </aside>`;
}

function lastChannels(t) {
  const rows = [{ at: t.linkSentAt, ch: 'Email + WhatsApp' }]
    .concat((t.resends || []).map((z) => ({ at: z.at, ch: z.channel || 'Email' })))
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  const ch = rows.length ? rows[0].ch : 'Email + WhatsApp';
  return { email: /Email/.test(ch), wa: /WhatsApp/.test(ch) };
}

function modalHTML() {
  if (!state.resendOpen) return '';
  const t = ticketById(state.id);
  if (!t) return '';
  const x = extra(t);
  return `
  <div class="overlay" id="overlay">
    <div class="modal" role="dialog" aria-modal="true">
      <div class="modal-head">
        <div>
          <div class="modal-title">Send the link</div>
        </div>
        <span class="spacer"></span>
        <button class="icon-btn" id="modal-x" title="Close">✕</button>
      </div>
      <div class="modal-body">
        <div class="chanlab">What happens</div>
        <div class="oneway">
          <b>Reset and send a new link</b>
          <em>The old link stops working. A new one is created and sent to the customer.</em>
        </div>
        <div class="chanlab">Send on</div>
        <div class="chans">
          <div class="chan fixed"><input type="checkbox" checked disabled><span class="cn">Email</span><span class="cv mono">${esc(x.email)}</span><span class="cnote">always sends</span></div>
          <label class="chan"><input type="checkbox" data-ch="wa" ${state.ch.wa ? 'checked' : ''}><span class="cn">WhatsApp</span><span class="cv mono">${esc(x.mob)}</span></label>
        </div>
        <label for="resend-reason">Reason (required)</label>
        <textarea id="resend-reason" placeholder="Example: the original link was never opened and the customer confirmed the mobile number on call.">${esc(state.reasonDraft || '')}</textarea>
      </div>
      <div class="modal-foot">
        <span class="err" id="resend-err"></span>
        <span class="spacer"></span>
        <button class="btn ghost" id="modal-cancel">Cancel</button>
        <button class="btn primary" id="modal-send">${ICON.send} Reset &amp; send link</button>
      </div>
    </div>
  </div>`;
}

/* ---------- render ---------- */
function render() {
  const app = document.getElementById('app');
  const detail = state.view === 'detail' ? ticketById(state.id) : null;
  app.innerHTML = `
    ${topbarHTML()}
    <div class="body${detail && state.tl ? ' with-tl' : ''}">
      ${railHTML()}
      <main class="main">
        ${
          detail
            ? `${rolebarHTML()}${detailHTML(detail)}`
            : `<div class="crumb"><span>PIVC</span>${ICON.chev}<b>Tickets</b><span class="spacer"></span><span class="tiny muted">Showing <b>${visible().length}</b> of ${scoped().length} tickets</span></div>
               ${rolebarHTML()}
               ${filtersHTML()}
               ${listHTML()}`
        }
      </main>
      ${detail ? sheetHTML() : ''}
    </div>
    ${modalHTML()}
    ${zoomHTML()}`;

  const sw = document.getElementById('roleswitch');
  if (sw) sw.onchange = (e) => {
    state.role = e.target.value;
    const r = ROLES[state.role];
    state.f = Object.assign({}, BLANK_FILTERS);
    if (state.view === 'detail') {
      const t = ticketById(state.id);
      if (!t || (r.region && t.region !== r.region)) { state.view = 'board'; state.id = null; }
    }
    render();
  };
}

/* ---------- toast ---------- */
let toastTimer = null;
function toast(msg) {
  const old = document.getElementById('toast');
  if (old) old.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.id = 'toast';
  el.innerHTML = `<span class="tick">✓</span><span>${esc(msg)}</span>`;
  document.body.appendChild(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 3200);
}

/* ---------- events ---------- */
document.addEventListener('click', (e) => {
  if (state.msOpen && !(e.target.closest && e.target.closest('#ms-dates'))) {
    state.msOpen = false;
    const d = document.getElementById('ms-dates');
    if (d) d.open = false;
  }
  const el = e.target.closest('[data-layout],[data-open],[data-dl],[data-send],[data-resend],[data-date],[data-inert],[data-zoom],#btn-search,#btn-reset,#btn-rail,#btn-back,#btn-tl,#btn-copy,#btn-remark,#btn-resend,#btn-resend-top,#btn-sendmail,#btn-sendwa,#btn-dlall,[data-ch],#sheet-x,#sheetwrap,#ms-dates,#modal-cancel,#modal-x,#modal-send,#overlay,#zoom-x,#zoomoverlay');
  if (!el) return;

  if (el.dataset.layout) { state.layout = el.dataset.layout; render(); return; }
  if (el.dataset.open) { state.view = 'detail'; state.id = el.dataset.open; render(); window.scrollTo(0, 0); return; }
  if (el.dataset.resend) { state.id = el.dataset.resend; state.ch = lastChannels(ticketById(el.dataset.resend)); state.reasonDraft = ''; state.resendOpen = true; render(); const b = document.getElementById('resend-reason'); if (b) b.focus(); return; }
  if (el.dataset.dl) { toast('Sample: the case PDF would download here.'); return; }
  if (el.id === 'btn-dlall') { downloadAllFiles(ticketById(state.id)); return; }
  if (el.dataset.inert) { toast(`"${el.dataset.inert}" is part of the product shell, not built in this prototype.`); return; }
  if (el.id === 'btn-rail') { state.rail = !state.rail; render(); return; }
  if (el.id === 'btn-search') { render(); toast('Filters applied.'); return; }
  if (el.id === 'btn-reset') {
    state.f = Object.assign({}, BLANK_FILTERS);
    state.msOpen = false;
    render(); return;
  }
  if (el.id === 'btn-back') { state.view = 'board'; state.id = null; state.tl = false; render(); window.scrollTo(0, 0); return; }
  if (el.id === 'btn-tl') { state.tl = true; render(); return; }
  if (el.id === 'sheet-x' || (el.id === 'sheetwrap' && e.target === el)) { state.tl = false; render(); return; }
  if (el.closest && el.closest('#ms-dates')) { state.msOpen = true; }
  if (el.dataset.date) {
    const k = el.dataset.date;
    const list = state.f.dates || [];
    state.f.dates = list.includes(k) ? list.filter((d) => d !== k) : list.concat([k]);
    state.msOpen = true;
    render(); return;
  }
  if (el.dataset.send) {
    const t = ticketById(state.id);
    const box = document.getElementById('send-reason');
    const reason = box ? box.value.trim() : '';
    const at = nowIso();
    const both = el.dataset.send === 'both';
    const base = extra(t).link;
    t.link = base.split('?')[0] + '?v=' + Date.now().toString(36);
    t.opened = '—';
    t.failedLogins = 0;
    t.resends.push({ at, by: role().person, role: role().label, reason, channel: both ? 'Email + WhatsApp' : 'Email', kind: 'reset' });
    t.remarks.push({
      at, by: role().person, role: role().label, kind: 'reset',
      tag: both ? 'Reset & sent · email + WhatsApp' : 'Reset & sent · email',
      text: `Link reset and sent on ${both ? 'email and WhatsApp' : 'email'}.${reason ? ' Reason: ' + reason : ''}`,
    });
    save(); render();
    toast(both ? 'New link sent on email and WhatsApp.' : 'New link sent on email.');
    return;
  }
  if (el.id === 'btn-resend' || el.id === 'btn-resend-top' || el.id === 'btn-sendmail' || el.id === 'btn-sendwa') {
    state.ch = lastChannels(ticketById(state.id));
    state.reasonDraft = '';
    state.resendOpen = true; render();
    const b = document.getElementById('resend-reason'); if (b) b.focus();
    return;
  }
  if (el.dataset.ch) {
    const k = el.dataset.ch;
    const box = document.getElementById('resend-reason');
    state.reasonDraft = box ? box.value : state.reasonDraft;
    state.ch = { email: true, wa: k === 'wa' ? !state.ch.wa : state.ch.wa };
    render();
    const b2 = document.getElementById('resend-reason'); if (b2) b2.focus();
    return;
  }
  if (el.id === 'modal-cancel' || el.id === 'modal-x' || (e.target === el && el.id === 'overlay')) {
    state.resendOpen = false; render(); return;
  }
  if (el.dataset.zoom) { state.zoom = { kind: el.dataset.zoom, rot: el.dataset.rot ? 90 : 0 }; render(); return; }
  if (el.dataset.rot && state.zoom) { state.zoom.rot = (state.zoom.rot + 90) % 360; render(); return; }
  if (el.id === 'zoom-x' || (el.id === 'zoomoverlay' && e.target === el)) { state.zoom = null; render(); return; }
  if (el.id === 'btn-copy') {
    const inp = document.getElementById('cust-link');
    const done = () => toast('Customer link copied.');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(inp.value).then(done, () => { inp.select(); document.execCommand('copy'); done(); });
    else { inp.select(); document.execCommand('copy'); done(); }
    return;
  }
  if (el.id === 'btn-remark') {
    const box = document.getElementById('remark-text');
    const text = box ? box.value.trim() : '';
    if (text.length < 3) { toast('Write the comment first.'); if (box) box.focus(); return; }
    const t = ticketById(state.id);
    const at = nowIso();
    t.remarks.push({ at, by: role().person, role: role().label, kind: 'remark', tag: 'Comment', text });
    save(); render();
    toast('Comment added to the remark log.');
    return;
  }
  if (el.id === 'modal-send') {
    const box = document.getElementById('resend-reason');
    const text = box.value.trim();
    const err = document.getElementById('resend-err');
    const on = state.ch || { email: true, wa: false };
    if (text.length < 8) { err.textContent = 'Write the reason before sending (at least a few words).'; box.focus(); return; }
    const channel = on.wa ? 'Email + WhatsApp' : 'Email';
    const t = ticketById(state.id);
    const at = nowIso();
    const base = extra(t).link;
    t.link = base + (base.indexOf('?') >= 0 ? '&' : '?') + 'v=' + Date.now().toString(36);
    t.opened = '—';
    t.failedLogins = 0;
    t.resends.push({ at, by: role().person, role: role().label, reason: text, channel, kind: 'reset' });
    t.remarks.push({
      at, by: role().person, role: role().label, kind: 'reset', tag: 'Link reset & sent',
      text: `Link reset and a new link sent on ${channel}. Reason: ${text}`,
    });
    state.resendOpen = false;
    state.reasonDraft = '';
    save(); render();
    toast(`New link created and sent on ${channel}. The reason is saved in the link history.`);
    return;
  }
});

/* filter inputs */
document.addEventListener('change', (e) => {
  const id = e.target.id;
  if (!id || !id.startsWith('f-')) return;
  const key = id.slice(2);
  if (!(key in state.f)) return;
  state.f[key] = e.target.value;
  render();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && state.resendOpen) { state.resendOpen = false; render(); return; }
  if (e.key === 'Enter' && e.target && e.target.id === 'f-q') { state.f.q = e.target.value; render(); }
});

render();
