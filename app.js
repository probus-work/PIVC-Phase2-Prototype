/* PIVC Phase 2 prototype - demo only, sample data, no backend. */

const ROLES = {
  rm: {
    key: 'rm', label: 'RM', person: 'Rohit Menon', initials: 'RM', title: 'RM Dashboard',
    rights: { remark: true, resend: true, download: true },
    line: 'Can open any ticket, add remarks and resend the link (reason required).',
  },
  vrm: {
    key: 'vrm', label: 'VRM', person: 'Kavita Bhatia', initials: 'KB', title: 'VRM Dashboard',
    rights: { remark: true, resend: true, download: true },
    line: 'Same rights as the RM: remarks and resend, with the reason saved against the resend.',
  },
  region: {
    key: 'region', label: 'Region Admin', person: 'Sandeep Kulkarni', initials: 'SK', title: 'Region Admin Dashboard',
    region: 'West - 2',
    rights: { remark: true, resend: true, download: true },
    line: 'Same board as RM and VRM, limited to West - 2 tickets.',
  },
  compliance: {
    key: 'compliance', label: 'Compliance', person: 'Meera Shah', initials: 'MS', title: 'Compliance Dashboard',
    rights: { remark: false, resend: false, download: true },
    line: 'Read only: open a ticket, see what the customer updated, play and download the recording. No remark, resend, edit or delete.',
  },
};

const ROLE_ORDER = ['rm', 'vrm', 'region', 'compliance'];

const STORE_KEY = 'pivc-phase2-demo-v3';

/* Board columns, in the order the product shows them. */
const STAGES = [
  { key: 'NEW', label: 'NEW', tone: 'new' },
  { key: 'IN PROGRESS', label: 'IN PROGRESS', tone: 'prog' },
  { key: 'FOLLOW UP', label: 'FOLLOW UP', tone: 'follow' },
  { key: 'RESOLVED', label: 'RESOLVED', tone: 'res' },
  { key: 'ESCALATED', label: 'ESCALATED', tone: 'esc' },
  { key: 'ABANDONED', label: 'ABANDONED', tone: 'aband' },
];

const KPI = [
  { key: 'all', label: 'All' },
  { key: 'wc', label: 'All WC' },
  { key: 'pivc', label: 'All PIVC' },
  { key: 'inprogress', label: 'In Progress' },
  { key: 'review', label: 'Under Review' },
  { key: 'verified', label: 'Verified' },
  { key: 'escalated', label: 'Escalated' },
  { key: 'noncontact', label: 'Non Contactable' },
];

const BLANK_FILTERS = {
  filterOn: 'entry', from: '', to: '', subProduct: 'all', company: 'all', region: 'all',
  assignUser: 'all', statusType: 'all', outcome: 'all', filterBy: 'all',
};

const state = {
  role: 'rm',
  view: 'board',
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
function nowIso() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const PILL_TONE = {
  'Link Sent': 'amber', 'Link Resent': 'amber', 'In Progress': 'blue', 'Under Review': 'yellow',
  'System Verified': 'green', 'Auditor Verified': 'green', 'Auditor Not Verified': 'red',
  'Non Contactable': 'slate', 'Closed - Moved to WC': 'violet',
  'WC Pending': 'amber', 'WC Verified': 'green', 'WC Rejected': 'red', 'Moved to WC': 'violet',
  'On record': 'green', 'No waiver': 'slate', 'Waiver applied': 'violet',
};
function pill(status) {
  if (!status || status === '—') return `<span class="pill slate">—</span>`;
  return `<span class="pill ${PILL_TONE[status] || 'slate'}">${esc(status)}</span>`;
}
function verifierStatus(t) {
  if (!t.hasPivc) return t.verifier;
  return `${t.verifier} · PIVC`;
}
function role() { return ROLES[state.role]; }
function ticketById(id) { return tickets.find((t) => t.id === id); }
function tno(t) { return t.ticketNo || t.id; }

/* Region Admin sees only their region. RM, VRM and Compliance see everything. */
function scoped() {
  const r = role();
  return r.region ? tickets.filter((t) => t.region === r.region) : tickets.slice();
}

function searchMatch(t) {
  const q = state.q.trim().toLowerCase();
  if (!q) return true;
  const by = state.f.filterBy;
  const pool =
    by === 'policy' ? [t.policyNo]
    : by === 'application' ? [t.appNo]
    : by === 'ticket' ? [tno(t), t.crmId]
    : by === 'customer' ? [t.customer]
    : [t.policyNo, t.appNo, tno(t), t.crmId, t.customer, t.company, t.partner];
  return pool.some((v) => String(v || '').toLowerCase().includes(q));
}

function filterMatch(t) {
  const f = state.f;
  const dateKey = f.filterOn === 'issue' ? t.lockDate : f.filterOn === 'log' ? t.entryDate : t.entryDate;
  if (f.from && String(dateKey) < f.from) return false;
  if (f.to && String(dateKey) > f.to) return false;
  if (f.subProduct !== 'all' && t.subProduct !== f.subProduct) return false;
  if (f.company !== 'all' && t.company !== f.company) return false;
  if (f.region !== 'all' && t.region !== f.region) return false;
  if (f.assignUser !== 'all' && t.verifier !== f.assignUser) return false;
  if (f.statusType !== 'all' && t.stage !== f.statusType) return false;
  if (f.outcome !== 'all' && t.pivcStatus !== f.outcome) return false;
  return true;
}

function kpiMatch(t, key) {
  switch (key) {
    case 'wc': return !t.hasPivc;
    case 'pivc': return t.hasPivc;
    case 'inprogress': return ['In Progress', 'Link Sent', 'Link Resent'].includes(t.pivcStatus);
    case 'review': return t.pivcStatus === 'Under Review';
    case 'verified': return ['System Verified', 'Auditor Verified'].includes(t.pivcStatus);
    case 'escalated': return t.stage === 'ESCALATED';
    case 'noncontact': return t.pivcStatus === 'Non Contactable';
    default: return true;
  }
}

/* Rows after the filter card and the search box, before the KPI chip. */
function baseRows() {
  return scoped().filter(filterMatch).filter(searchMatch);
}
function visible() {
  return baseRows().filter((t) => kpiMatch(t, state.kpi));
}
function kpiCounts() {
  const rows = baseRows();
  const out = {};
  KPI.forEach((k) => { out[k.key] = rows.filter((t) => kpiMatch(t, k.key)).length; });
  return out;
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
  { label: 'Welcome Call', icon: 'phone', open: true, children: [
      { label: 'Tickets', active: true },
      { label: 'Scheduled Tickets' },
      { label: 'Caller Mapping' },
      { label: 'Email Verification' },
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
    <div class="page-title">${esc(r.title)}</div>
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

function rolebarHTML() {
  const r = role();
  const ro = !r.rights.remark && !r.rights.resend;
  return `
  <div class="rolebar">
    <span class="tag ${ro ? 'ro' : ''}">Viewing as ${esc(r.label)}</span>
    <span class="rline"><b>${esc(r.person)}</b> — ${esc(r.line)}</span>
    <span class="spacer"></span>
    <span class="samplebadge">Sample data</span>
  </div>`;
}

/* ---------- filter card ---------- */
function opts(list, cur, allLabel) {
  const head = allLabel ? `<option value="all" ${cur === 'all' ? 'selected' : ''}>${esc(allLabel)}</option>` : '';
  return head + list.map((o) => `<option value="${esc(o)}" ${o === cur ? 'selected' : ''}>${esc(o)}</option>`).join('');
}

function filtersHTML() {
  const rows = scoped();
  const uniq = (k) => [...new Set(rows.map((t) => t[k]).filter(Boolean))];
  const f = state.f;
  return `
  <div class="card fcard">
    <div class="fgrid">
      <div class="field"><label>Filter On</label>
        <select id="f-filterOn">
          <option value="entry" ${f.filterOn === 'entry' ? 'selected' : ''}>Entry Date</option>
          <option value="issue" ${f.filterOn === 'issue' ? 'selected' : ''}>Issue Date</option>
          <option value="log" ${f.filterOn === 'log' ? 'selected' : ''}>Log Date</option>
        </select>
      </div>
      <div class="field"><label>From Date - To Date</label>
        <div class="daterange">
          <input type="date" id="f-from" value="${esc(f.from)}">
          <span class="dash">to</span>
          <input type="date" id="f-to" value="${esc(f.to)}">
        </div>
      </div>
      <div class="field"><label>Sub-Product</label><select id="f-subProduct">${opts(uniq('subProduct'), f.subProduct, 'All')}</select></div>
      <div class="field"><label>Company</label><select id="f-company">${opts(uniq('company'), f.company, 'All')}</select></div>
      <div class="field"><label>Region</label>${
        role().region
          ? `<select id="f-region" disabled title="Region Admin only sees their own region"><option>${esc(role().region)}</option></select>`
          : `<select id="f-region">${opts(uniq('region'), f.region, 'All')}</select>`
      }</div>
      <div class="field"><label>Assign User</label><select id="f-assignUser">${opts(uniq('verifier'), f.assignUser, 'All')}</select></div>
      <div class="field"><label>Status Type</label>
        <select id="f-statusType">${opts(STAGES.map((s) => s.key), f.statusType, 'All')}</select>
      </div>
      <div class="field"><label>Outcome</label>
        <select id="f-outcome">${opts(['Link Sent', 'Link Resent', 'In Progress', 'Under Review', 'System Verified', 'Auditor Verified', 'Auditor Not Verified', 'Non Contactable', 'Closed - Moved to WC', 'WC Pending', 'WC Verified', 'WC Rejected'], f.outcome, 'Select Outcome')}</select>
      </div>
      <div class="field"><label>Filter by</label>
        <select id="f-filterBy">
          <option value="all" ${f.filterBy === 'all' ? 'selected' : ''}>All</option>
          <option value="ticket" ${f.filterBy === 'ticket' ? 'selected' : ''}>Ticket No / CRM</option>
          <option value="policy" ${f.filterBy === 'policy' ? 'selected' : ''}>Policy No</option>
          <option value="application" ${f.filterBy === 'application' ? 'selected' : ''}>Application No</option>
          <option value="customer" ${f.filterBy === 'customer' ? 'selected' : ''}>Customer Name</option>
        </select>
      </div>
      <div class="field"><label>Search value</label><input id="f-q" placeholder="Search" value="${esc(state.q)}"></div>
    </div>
    <div class="frow">
      <button class="btn primary" id="btn-search">Search</button>
      <button class="btn ghost" id="btn-reset">Reset</button>
      <span class="spacer"></span>
      <span class="tiny muted">Showing <b>${visible().length}</b> of ${scoped().length} tickets</span>
    </div>
  </div>`;
}

/* ---------- KPI chips ---------- */
function kpiHTML() {
  const c = kpiCounts();
  return `<div class="kpirow">
    ${KPI.map((k) => `<button class="kpi ${state.kpi === k.key ? 'on' : ''}" data-kpi="${k.key}">${esc(k.label)}<span class="n">${c[k.key]}</span></button>`).join('')}
  </div>`;
}

/* ---------- board ---------- */
function cardHTML(t) {
  const canResend = role().rights.resend && t.hasPivc;
  const stage = STAGES.find((s) => s.key === t.stage) || STAGES[0];
  return `
  <article class="tcard tone-${stage.tone}" data-open="${esc(t.id)}">
    <div class="tc-top">
      <span class="tno">${esc(tno(t))}</span>
      <button class="copybtn" data-inert="Copy ticket number" title="Copy">${ICON.copy}</button>
    </div>
    <div class="crmrow">
      <span class="crm">${esc(t.crmId || '—')}</span>
      <button class="copybtn" data-inert="Copy CRM id" title="Copy">${ICON.copy}</button>
    </div>
    <div class="tcf">
      <div class="k">Policy No</div><div class="v mono">${esc(t.policyNo)}</div>
      <div class="k">Application No</div><div class="v mono">${esc(t.appNo)}</div>
      <div class="k">Sub Product</div><div class="v">${esc(t.subProduct)}</div>
      <div class="k">Company</div><div class="v">${esc(t.company)}</div>
      <div class="k">${t.hasPivc ? 'Verifier' : 'Caller Name'}</div><div class="v">${esc(t.verifier)}</div>
      <div class="k">Partner Name</div><div class="v">${esc(t.partner)}</div>
    </div>
    <div class="tc-pill">${t.hasPivc ? pill(t.pivcStatus) : pill(t.wcStatus)}</div>
    <div class="tc-actions">
      <button class="btn small primary" data-open="${esc(t.id)}">Open</button>
      ${canResend ? `<button class="btn small ghost" data-resend="${esc(t.id)}">${ICON.send} Resend link</button>` : ''}
    </div>
    <div class="tc-foot">${esc(t.linkSentAt ? fmtDateTime(t.linkSentAt) : fmtDate(t.entryDate))} <span class="dot">·</span> ${t.hasPivc ? 'PIVC' : 'WC'}</div>
  </article>`;
}

function boardHTML() {
  const rows = visible();
  return `<div class="board">
    ${STAGES.map((s) => {
      const items = rows.filter((t) => t.stage === s.key);
      return `<section class="col tone-${s.tone}">
        <div class="col-head"><span class="cname">${esc(s.label)}</span><span class="cnt">${items.length}</span></div>
        <div class="col-body">${items.length ? items.map(cardHTML).join('') : `<div class="noitems">No tickets</div>`}</div>
      </section>`;
    }).join('')}
  </div>`;
}

/* ---------- list view (same rows, dense table) ---------- */
function listHTML() {
  const rows = visible();
  const canDl = role().rights.download;
  return `
  <div class="card">
    <div class="card-head">
      <div class="card-title">Tickets</div>
      <span class="spacer"></span>
      <span class="muted tiny">${rows.length} row${rows.length === 1 ? '' : 's'}</span>
    </div>
    ${
      rows.length
        ? `<div class="tablewrap"><table class="grid">
        <thead><tr>
          <th style="width:56px">Action</th>
          <th>Ticket no</th>
          <th>CRM id</th>
          <th>Policy no</th>
          <th>Customer</th>
          <th>Company</th>
          <th>Sub product</th>
          <th>Verifier</th>
          <th>WC status</th>
          <th>PIVC status</th>
          <th>Status type</th>
          <th>Allocated to</th>
        </tr></thead>
        <tbody>${rows
          .map((t) => `<tr data-row="${esc(t.id)}">
            <td><div class="rowacts">
              <button class="icon-btn" data-open="${esc(t.id)}" title="Open ticket">${ICON.eye}</button>
              ${canDl ? `<button class="icon-btn" data-dl="${esc(t.id)}" title="Download case">${ICON.dl}</button>` : ''}
            </div></td>
            <td class="mono">${esc(tno(t))}</td>
            <td class="mono mut">${esc(t.crmId || '—')}</td>
            <td class="mono">${esc(t.policyNo)}<div class="sub">${esc(t.appNo)}</div></td>
            <td><span class="cust">${esc(t.customer)}</span><div class="sub">${esc(t.region)}</div></td>
            <td>${esc(t.company)}</td>
            <td>${esc(t.subProduct)}<div class="sub">${esc(t.product)}</div></td>
            <td>${esc(t.verifier)}</td>
            <td>${pill(t.wcStatus)}</td>
            <td>${t.hasPivc ? pill(t.pivcStatus) : `<span class="pill slate">—</span>`}</td>
            <td><span class="stagepill tone-${(STAGES.find((s) => s.key === t.stage) || STAGES[0]).tone}">${esc(t.stage)}</span></td>
            <td>Parul Jain<div class="sub">fixed today</div></td>
          </tr>`)
          .join('')}</tbody>
      </table></div>`
        : `<div class="empty">No tickets match these filters.</div>`
    }
  </div>`;
}

function allocationNoteHTML() {
  return `<div class="note alloc">
    <span class="x">!</span>
    <div><b>Allocation is not live yet.</b> Every ticket today goes to <b>Parul Jain</b>. <b>Shipra Dubey</b> is active with nothing allocated.
    Full allocation (round robin, by region, by load) is coming and is not built in this prototype.</div>
  </div>`;
}
function logHTML(t) {
  const items = [...t.remarks].sort((a, b) => (a.at < b.at ? 1 : -1));
  if (!items.length) return `<div class="empty">No remarks on this case yet.</div>`;
  return `<div class="log">${items
    .map((r) => {
      const av =
        r.role === 'customer' ? 'cust'
        : r.role === 'system' ? 'sys'
        : r.role === 'partner' ? 'partner'
        : r.role === 'compliance' ? 'comp'
        : 'rm';
      const initials = r.by
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
      return `<div class="logitem">
        <div class="logav ${av}">${esc(initials)}</div>
        <div style="min-width:0">
          <div class="loghead">
            <span class="who">${esc(r.by)}</span>
            <span class="pill teal" style="font-size:9.5px">${esc(r.tag)}</span>
            <span class="when">${esc(fmtDateTime(r.at))}</span>
          </div>
          <div class="logtext">${esc(r.text)}</div>
        </div>
      </div>`;
    })
    .join('')}</div>`;
}

function detailHTML(t) {
  const r = role();
  const rights = r.rights;
  const resends = [...t.resends].sort((a, b) => (a.at < b.at ? 1 : -1));
  const linkBlock = t.hasPivc
    ? `<div class="card side">
        <div class="card-head"><div class="card-title">Link and resends</div></div>
        <div class="card-body">
          <div class="sent">First sent <b>${esc(fmtDateTime(t.linkSentAt))}</b></div>
          <div class="sent tiny muted">Sent ${1 + t.resends.length} time${t.resends.length ? 's' : ''} in total</div>
          ${
            rights.resend
              ? `<button class="btn primary mt8" id="btn-resend" style="width:100%;justify-content:center">${ICON.send} Resend link</button>
                 <div class="tiny muted mt6">Asks for the reason first; the reason is saved in the remark log.</div>`
              : `<div class="ro-lock mt8">${ICON.lock} Read only. Compliance cannot resend the link.</div>`
          }
          <div class="hist">
            <div class="sectionlabel" style="padding:6px 0 2px">Resend history</div>
            ${
              resends.length
                ? resends
                    .map(
                      (x) => `<div class="histitem">
                        <div class="t">${esc(fmtDateTime(x.at))} <span class="pill slate" style="font-size:9.5px">${esc(x.role)}</span> ${esc(x.by)}</div>
                        <div class="r">${esc(x.reason)}</div>
                      </div>`
                    )
                    .join('')
                : `<div class="tiny muted" style="padding:4px 0">No resends yet.</div>`
            }
          </div>
        </div>
      </div>`
    : '';

  const recordingBlock = t.hasPivc
    ? `<div class="card side">
        <div class="card-head"><div class="card-title">Call recording</div><span class="spacer"></span><span class="pill slate" style="font-size:9.5px">Sample tone</span></div>
        <div class="card-body">
          <div class="tiny muted">Verification call, ${esc(t.customer)} · 0:12</div>
          <audio controls src="recording-sample.wav" preload="none"></audio>
          <div class="flex mt6">
            <a class="btn small ghost" href="recording-sample.wav" download="sample-recording.wav">${ICON.dl} Download recording</a>
            <span class="tiny muted">${rights.download ? 'Download allowed for this view' : 'Download not allowed'}</span>
          </div>
        </div>
      </div>`
    : '';

  const docsBlock = t.hasPivc
    ? `<div class="card side">
        <div class="card-head"><div class="card-title">Documents</div></div>
        <div class="card-body">
          ${t.docs
            .map(
              (d) => `<div class="docrow">
                <span class="nm">${esc(d.name)}</span>
                <span class="st">${d.state === 'ok' ? pill('On record') : `<span class="pill red">${esc(d.status)}</span>`}</span>
                ${d.state === 'ok' ? `<a class="dl linkish" href="#" data-inert="Download ${esc(d.name)}">Download</a>` : `<span class="dl tiny muted">—</span>`}
              </div>`
            )
            .join('')}
        </div>
      </div>`
    : '';

  const updatesBlock = t.hasPivc
    ? `<div class="card">
        <div class="card-head"><div class="card-title">What the customer updated</div>
          <span class="spacer"></span><span class="tiny muted">${t.updates.length ? t.updates.length + ' update(s)' : 'Nothing yet'}</span></div>
        <div class="card-body">
          ${
            t.updates.length
              ? `<div class="log">${t.updates
                  .map(
                    (u) => `<div class="logitem" style="padding:7px 0">
                      <div class="logav cust">CU</div>
                      <div><div class="loghead"><span class="who">Customer</span><span class="when">${esc(fmtDateTime(u.at))}</span></div>
                      <div class="logtext">${esc(u.text)}</div></div>
                    </div>`
                  )
                  .join('')}</div>`
              : `<div class="tiny muted">The customer has not updated anything from the link yet.</div>`
          }
        </div>
      </div>`
    : '';

  const composer = rights.remark
    ? `<div class="composer">
        <textarea id="remark-text" placeholder="Add a remark for RM, VRM, SPOC and compliance to read. Example: correction received, re-call scheduled for 15 Dec 11:00."></textarea>
        <div class="composer-row">
          <button class="btn primary small" id="btn-remark">Add remark</button>
          <span class="hint">Saved against ${esc(r.person)} with the date and time.</span>
        </div>
      </div>`
    : `<div class="composer"><div class="ro-lock">${ICON.lock} Read only. Compliance can read every remark and download the recording, but cannot add a remark.</div></div>`;

  return `
  <div class="detail-top card" style="padding:11px 14px">
    <div style="min-width:0;flex:1">
      <button class="backbtn" id="btn-back">${ICON.back} Back to tickets</button>
      <div class="dname">${esc(t.customer)} ${t.hasPivc ? pill(t.pivcStatus) : pill(t.wcStatus)}</div>
      <div class="dmeta">
        <span class="mono">${esc(tno(t))}</span><span class="sep">·</span>
        <span class="mono">${esc(t.crmId || '—')}</span><span class="sep">·</span>
        <span class="mono">${esc(t.policyNo)}</span><span class="sep">·</span>
        <span>${esc(t.company)}</span><span class="sep">·</span>
        <span>${esc(t.product)} / ${esc(t.subProduct)}</span><span class="sep">·</span>
        <span>${esc(t.region)}</span>
      </div>
    </div>
    <div class="flex">
      ${t.hasPivc && rights.resend ? `<button class="btn primary" id="btn-resend-top">${ICON.send} Resend link</button>` : ''}
      <button class="btn ghost" data-inert="Download case">${ICON.dl} Download case</button>
    </div>
  </div>

  <div class="dgrid mt10">
    <div class="stack">
      <div class="card">
        <div class="card-head"><div class="card-title">Case details</div>
          <span class="spacer"></span>
          <span class="tiny muted">Allocated to <b>Parul Jain</b> · assigned ${esc(fmtDate(t.entryDate))}</span></div>
        <div class="card-body">
          <div class="kv">
            <div><div class="k">Policy no</div><div class="v mono">${esc(t.policyNo)}</div></div>
            <div><div class="k">Application no</div><div class="v mono">${esc(t.appNo)}</div></div>
            <div><div class="k">Company</div><div class="v">${esc(t.company)}</div></div>
            <div><div class="k">Product</div><div class="v">${esc(t.product)} / ${esc(t.subProduct)}</div></div>
            <div><div class="k">Region</div><div class="v">${esc(t.region)}</div></div>
            <div><div class="k">Division</div><div class="v mut">${esc(t.division)}</div></div>
            <div><div class="k">Partner</div><div class="v">${esc(t.partner)}<div class="sub">${esc(t.partnerCode)}</div></div></div>
            <div><div class="k">RM</div><div class="v">${esc(t.rm)}</div></div>
            <div><div class="k">WC status</div><div class="v">${pill(t.wcStatus)}</div></div>
            <div><div class="k">Waiver status</div><div class="v mut">${esc(t.waiver)}</div></div>
            <div><div class="k">Entry date</div><div class="v mut">${esc(fmtDate(t.entryDate))}</div></div>
            <div><div class="k">Method</div><div class="v mut">${esc(t.method)}</div></div>
            <div><div class="k">Existing customer</div><div class="v mut">${esc(t.existingCustomer)}</div></div>
            <div><div class="k">In state</div><div class="v mut">${esc(t.inState)}</div></div>
            <div><div class="k">Verifier</div><div class="v">${esc(t.verifier)}</div></div>
            <div><div class="k">Allocation</div><div class="v mut">Parul only today · dynamic allocation not built</div></div>
          </div>
          ${
            t.hasPivc
              ? `<div class="note mt10"><span class="x">!</span><div><b>WC remark:</b> ${esc(t.wcRemark)} · <b>PIVC remark:</b> ${esc(
                  (t.remarks.find((x) => x.kind === 'system') || {}).text || '—'
                )}</div></div>`
              : `<div class="note mt10"><span class="x">i</span><div>No PIVC case on this policy. It shows here because it is a WC ticket; the PIVC columns stay empty.</div></div>`
          }
        </div>
      </div>

      ${updatesBlock}

      <div class="card">
        <div class="card-head"><div class="card-title">Remarks</div>
          <span class="spacer"></span>
          <span class="tiny muted">Why a case was marked not verified, what the partner corrected, why a link was resent</span></div>
        <div class="card-body" style="padding:2px 12px">${logHTML(t)}</div>
        ${composer}
      </div>
    </div>

    <div class="stack side">
      ${linkBlock}
      ${recordingBlock}
      ${docsBlock}
      <div class="card side">
        <div class="card-head"><div class="card-title">Allocation</div></div>
        <div class="card-body">
          <div class="sent">Assigned to <b>Parul Jain</b></div>
          <div class="tiny muted mt6">Every case goes to Parul Jain today. Shipra Dubey is active with nothing allocated. Dynamic allocation is coming in Phase 2.</div>
        </div>
      </div>
    </div>
  </div>`;
}

/* ---------- resend modal ---------- */
function modalHTML() {
  if (!state.resendOpen) return '';
  const t = ticketById(state.id);
  return `
  <div class="overlay" id="overlay">
    <div class="modal" role="dialog" aria-modal="true">
      <div class="modal-head">
        <div>
          <div class="modal-title">Resend verification link</div>
          <div class="modal-sub">${esc(t.customer)} · ${esc(t.policyNo)}. The link goes to the customer again on WhatsApp and email.
          The reason you type here is saved in the remark log against this resend.</div>
        </div>
        <span class="spacer"></span>
        <button class="icon-btn" id="modal-x" title="Close">✕</button>
      </div>
      <div class="modal-body">
        <label for="resend-reason">Reason for resend (required)</label>
        <textarea id="resend-reason" placeholder="Example: original link never opened, customer confirmed the mobile number on call."></textarea>
      </div>
      <div class="modal-foot">
        <span class="err" id="resend-err"></span>
        <span class="spacer"></span>
        <button class="btn ghost" id="modal-cancel">Cancel</button>
        <button class="btn primary" id="modal-send">${ICON.send} Send link</button>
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
    <div class="body">
      ${railHTML()}
      <main class="main">
        ${
          detail
            ? `${rolebarHTML()}${detailHTML(detail)}`
            : `<div class="crumb"><span>Welcome Call Life</span>${ICON.chev}<b>Tickets</b></div>
               ${rolebarHTML()}
               ${filtersHTML()}
               ${kpiHTML()}
               ${allocationNoteHTML()}
               <div class="viewbar">
                 <div class="seg2">
                   <button class="${state.view === 'board' ? 'on' : ''}" data-viewmode="board">Board</button>
                   <button class="${state.view === 'list' ? 'on' : ''}" data-viewmode="list">List</button>
                 </div>
                 <span class="spacer"></span>
                 <span class="tiny muted">Board and list show the same tickets. Open a card or a row for the full case.</span>
               </div>
               ${state.view === 'list' ? listHTML() : boardHTML()}`
        }
        <div class="footer-note">
          <span class="samplebadge">Sample data</span>
          <span>Prototype for the Phase 2 demo. No real customer names, numbers or recordings. Changes stay in this browser only.</span>
          <span class="spacer"></span>
          <span class="linkish" id="btn-resetdata" style="cursor:pointer">Reset sample data</span>
        </div>
      </main>
    </div>
    ${modalHTML()}`;

  const sw = document.getElementById('roleswitch');
  if (sw) sw.onchange = (e) => {
    state.role = e.target.value;
    const r = ROLES[state.role];
    if (r.region) state.f.region = 'all';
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
  const el = e.target.closest('[data-kpi],[data-viewmode],[data-open],[data-dl],[data-resend],[data-inert],#btn-search,#btn-reset,#btn-rail,#btn-back,#btn-resend,#btn-resend-top,#btn-remark,#modal-send,#modal-cancel,#modal-x,#overlay,#btn-resetdata');
  if (!el) return;

  if (el.dataset.kpi) { state.kpi = el.dataset.kpi; render(); return; }
  if (el.dataset.viewmode) { state.view = el.dataset.viewmode; state.id = null; render(); return; }
  if (el.dataset.open) { state.view = 'detail'; state.id = el.dataset.open; render(); window.scrollTo(0, 0); return; }
  if (el.dataset.resend) { state.id = el.dataset.resend; state.resendOpen = true; render(); const b = document.getElementById('resend-reason'); if (b) b.focus(); return; }
  if (el.dataset.dl) { toast('Sample: the case PDF would download here.'); return; }
  if (el.dataset.inert) { toast(`"${el.dataset.inert}" is part of the product shell, not built in this prototype.`); return; }
  if (el.id === 'btn-rail') { state.rail = !state.rail; render(); return; }
  if (el.id === 'btn-search') { state.q = document.getElementById('f-q').value; render(); toast('Filters applied.'); return; }
  if (el.id === 'btn-reset') {
    state.q = ''; state.kpi = 'all';
    state.f = Object.assign({}, BLANK_FILTERS);
    render(); return;
  }
  if (el.id === 'btn-resetdata') { resetData(); return; }
  if (el.id === 'btn-back') { state.view = 'board'; state.id = null; render(); window.scrollTo(0, 0); return; }
  if (el.id === 'btn-resend' || el.id === 'btn-resend-top') { state.resendOpen = true; render(); document.getElementById('resend-reason').focus(); return; }
  if (el.id === 'modal-x' || el.id === 'modal-cancel' || (el.id === 'overlay' && e.target === el)) { state.resendOpen = false; render(); return; }
  if (el.id === 'btn-remark') {
    const box = document.getElementById('remark-text');
    const text = box.value.trim();
    if (text.length < 3) { toast('Type the remark first.'); box.focus(); return; }
    const t = ticketById(state.id);
    t.remarks.push({ at: nowIso(), by: role().person, role: role().label, kind: 'remark', tag: 'Remark', text });
    save(); render();
    toast('Remark added to the log.');
    return;
  }
  if (el.id === 'modal-send') {
    const box = document.getElementById('resend-reason');
    const text = box.value.trim();
    const err = document.getElementById('resend-err');
    if (text.length < 8) { err.textContent = 'Write the reason before sending (at least a few words).'; box.focus(); return; }
    const t = ticketById(state.id);
    const at = nowIso();
    t.resends.push({ at, by: role().person, role: role().label, reason: text });
    t.remarks.push({ at, by: role().person, role: role().label, kind: 'resend', tag: 'Link resent', text: `Link resent. Reason: ${text}` });
    if (t.pivcStatus === 'Link Sent' || t.pivcStatus === 'Link Resent') t.pivcStatus = 'Link Resent';
    state.resendOpen = false;
    save(); render();
    toast('Link resent. The reason is saved in the remark log.');
    return;
  }
});

/* filter inputs */
document.addEventListener('change', (e) => {
  const id = e.target.id;
  if (!id || !id.startsWith('f-')) return;
  if (id === 'f-q') state.q = e.target.value;
  else if (id in state.f) state.f[id.slice(2)] = e.target.value;
  render();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'f-q') { state.q = e.target.value; render(); }
  if (e.key === 'Escape' && state.resendOpen) { state.resendOpen = false; render(); }
});

render();
