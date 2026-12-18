/* PIVC Phase 2 prototype - demo only, sample data, no backend. */

const ROLES = {
  rm: {
    key: 'rm', label: 'RM', person: 'Rohit Menon', initials: 'RM', title: 'RM Dashboard',
    rights: { remark: true, resend: true, download: false },
    line: 'Can open any ticket, add remarks and resend the link (reason required).',
  },
  vrm: {
    key: 'vrm', label: 'VRM', person: 'Kavita Bhatia', initials: 'KB', title: 'VRM Dashboard',
    rights: { remark: true, resend: true, download: false },
    line: 'Same rights as the RM: remarks and resend, with the reason saved against the resend.',
  },
  region: {
    key: 'region', label: 'Region Admin', person: 'Sandeep Kulkarni', initials: 'SK', title: 'Region Admin Dashboard',
    region: 'West - 2',
    rights: { remark: true, resend: true, download: false },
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
    ${kpiHTML()}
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
            <td>${pill(t.wcStatus)}</td>
            <td>${t.hasPivc ? pill(t.pivcStatus) : `<span class="pill slate">—</span>`}</td>
            <td><span class="stagepill tone-${(STAGES.find((s) => s.key === t.stage) || STAGES[0]).tone}">${esc(t.stage)}</span></td>
            <td>Verifier<div class="sub">auto</div></td>
          </tr>`)
          .join('')}</tbody>
      </table></div>`
        : `<div class="empty">No tickets match these filters.</div>`
    }
  </div>`;
}

/* ---------- per ticket case data (sample, invented, stable per ticket) ---------- */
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
      <div class="zoombody"><div class="zoominner" style="transform:rotate(${z.rot}deg)">${tile(z.kind, x, t)}</div></div>
    </div>
  </div>`;
}

/* ---------- ticket detail, in the order of the product case page ---------- */
function detailHTML(t) {
  const r = role();
  const rights = r.rights;
  const x = extra(t);
  const canDl = !!rights.download;
  const ro = !rights.remark;
  const resends = [...t.resends].sort((a, b) => (a.at < b.at ? 1 : -1));
  const omeDigits = x.ome.replace('OME', '');
  const dlOrLock = (what) =>
    canDl
      ? `<a class="dl linkish" href="#" data-inert="Download ${esc(what)}">${ICON.dl} Download</a>`
      : `<span class="dl tiny muted">Download not allowed</span>`;

  /* header */
  const header = `<div class="card dhead">
    <div class="dhrow">
      <div style="min-width:0">
        <button class="backbtn" id="btn-back">${ICON.back} Back to tickets</button>
        <div class="dhname">${esc(t.customer.toUpperCase())} ${t.hasPivc ? pill(t.pivcStatus) : pill(t.wcStatus)}</div>
        <div class="dhmeta">
          <span class="mono">${esc(x.ome)}</span><span class="sep">·</span>
          <span>${esc(t.company.toUpperCase())}</span><span class="sep">·</span>
          <span>${esc(t.product.toUpperCase())}</span><span class="sep">·</span>
          <span>MIS language: ${esc(x.misLanguage)}</span><span class="sep">·</span>
          <span>Customer chose: ${esc(x.chose)}</span>
        </div>
        <details class="tl">
          <summary>${ICON.clock || '◷'} Timeline</summary>
          <div class="tlbody">
            ${auditRows(t, x)
              .map((a) => `<div class="tlrow"><span class="mono">${esc(fmtDateTime(a.when))}</span><span class="who">${esc(a.who)}</span><span>${esc(a.what)}</span></div>`)
              .join('')}
          </div>
        </details>
      </div>
      <div class="dhact">
        <span class="cochip"><b>${esc(t.company.split(' ').map((w) => w[0]).join('').slice(0, 2))}</b>${esc(t.company)}</span>
        ${
          ro
            ? `<button class="btn danger" disabled>Reset &amp; new link</button>
               <button class="btn ghost" disabled>Move to WC</button>`
            : `<button class="btn danger" id="btn-resend-top">Reset &amp; new link</button>
               <button class="btn ghost" data-inert="Move to WC">Move to WC</button>`
        }
        ${canDl ? `<button class="btn ghost" data-inert="Download case">${ICON.dl} Download case</button>` : ''}
      </div>
    </div>
    <div class="dhassign">
      Assigned to <span class="assignbox">Verifier</span>
      <span class="tiny muted">by System (round-robin) · ${esc(fmtDateTime(t.entryDate))}</span>
      ${t.hasPivc ? '' : `<span class="pill slate" style="margin-left:8px">WC ticket · no PIVC case</span>`}
    </div>
  </div>`;

  /* caller disposition */
  const disp = `<div class="card">
    <div class="card-body">
      <div class="sect">Caller disposition – PIVC status</div>
      <div class="nowline">Now: <b>${esc(t.hasPivc ? t.pivcStatus : '—')}</b>. The new status and the reason are sent to the portal and mailed to the RM / POSP.</div>
      <div class="radios">
        <label class="${ro ? 'dis' : ''}"><input type="radio" name="disp" value="Verified" ${ro ? 'disabled' : ''}> Verified</label>
        <label class="${ro ? 'dis' : ''}"><input type="radio" name="disp" value="Not Verified" ${ro ? 'disabled' : ''}> Not Verified</label>
        <label class="${ro ? 'dis' : ''}"><input type="radio" name="disp" value="Non Contactable" ${ro ? 'disabled' : ''}> Non Contactable</label>
      </div>
      <textarea id="disp-reason" class="dispbox" ${ro ? 'disabled' : ''} placeholder="Reason (e.g. another person is in the video / corrections confirmed with the insurer)">${t.hasPivc ? esc((((t.remarks.filter((m) => m.role === 'caller' && m.kind === 'system').slice(-1)[0] || {}).text) || '').replace(/^Marked [^.]+\.\s*Reason:\s*/i, '')) : ''}</textarea>
      <div class="flex mt8">
        ${ro
          ? `<button class="btn primary" disabled>Save status &amp; send mail</button>
             <span class="ro-lock">${ICON.lock} Read only. Compliance cannot change a status.</span>`
          : `<button class="btn primary" id="btn-save-disp">Save status &amp; send mail</button>
             <span class="tiny muted">Saved against ${esc(r.person)} with the date and time, and added to the remark log.</span>`}
      </div>
    </div>
  </div>`;

  /* customer link */
  const sends = [{ at: t.linkSentAt, e: 'Sent', w: 'Sent' }, ...resends.map((z) => ({ at: z.at, e: 'Sent', w: 'Sent' }))].sort((a, b) => (a.at < b.at ? 1 : -1));
  const link = `<div class="card">
    <div class="card-body">
      <div class="sect">Customer link</div>
      <div class="linkrow">
        <input class="linkinput mono" id="cust-link" value="${esc(x.link)}" readonly>
        <button class="btn ghost" id="btn-copy">Copy</button>
        <button class="btn dark" data-inert="Open customer link">Open</button>
      </div>
      <div class="tiny muted mt6">Status <b class="green">Active</b> · ${esc(x.expiry)} · opened ${esc(x.opened)} · failed logins ${esc(String(x.failedLogins))}</div>
      <div class="flex mt8" style="gap:10px">
        ${
          ro
            ? `<button class="btn small ghost" disabled>Send mail</button><span class="tiny muted">Mail to ${esc(x.email)}</span>
               <button class="btn small ghost" disabled>Send WhatsApp</button><span class="tiny muted">WhatsApp to the customer's mobile</span>`
            : `<button class="btn small ghost" id="btn-sendmail">${ICON.send} Send mail</button><span class="tiny muted">Mail to ${esc(x.email)}</span>
               <button class="btn small ghost" id="btn-sendwa">${ICON.send} Send WhatsApp</button><span class="tiny muted">WhatsApp to the customer's mobile</span>`
        }
      </div>
      <div class="sect mt10">Link sent · newest first</div>
      <table class="tbl sendtbl">
        <thead><tr><th style="width:34%"></th><th>Email</th><th>WhatsApp</th></tr></thead>
        <tbody>${sends.map((s) => `<tr><td class="mono">${esc(fmtDateTime(s.at))}</td><td>${s.e}</td><td>${s.w}</td></tr>`).join('')}</tbody>
      </table>
      <div class="tiny muted mt6">First sent ${esc(fmtDateTime(t.linkSentAt))} · sent ${1 + resends.length} time${resends.length ? 's' : ''} in total. Reasons are kept in the remark log.</div>
    </div>
  </div>`;

  /* identity */
  const identity = `<div class="card">
    <div class="card-body">
      <div class="sect">Identity check – PAN card · photo · video</div>
      <div class="tiles">
        ${['pan', 'photo', 'video'].map((k) => `<div class="tile">
          ${tile(k, x, t)}
          <div class="tileacts">
            <button class="linkish" data-zoom="${k}">Full screen</button>
            <button class="linkish" data-zoom="${k}" data-rot="1">Rotate</button>
          </div>
          <div class="tilecap">${k === 'pan' ? 'PAN card (on record)' : k === 'photo' ? 'Photo (on record)' : 'Live check video'}</div>
        </div>`).join('')}
      </div>
      <div class="match">
        <div class="matchhead">PAN card vs policy entry <span class="pill green">${x.verified ? 'all match' : x.notVerified ? '1 mismatch' : 'not checked yet'}</span></div>
        <div class="matchrow"><span>PAN Number</span><b class="mono">${esc(x.pan)}</b><span class="ok">${x.verified ? '✓' : x.notVerified ? '✗' : '·'} (proposer)</span></div>
        <div class="matchrow"><span>Name</span><b>${esc(t.customer.toUpperCase())}</b><span class="ok">${x.verified || x.notVerified ? '✓' : '·'}</span></div>
        <div class="matchrow"><span>Father's name</span><b>${esc(x.father)}</b><span class="mut">·</span></div>
        <div class="matchrow"><span>Date of Birth</span><b>${esc(x.dob)}</b><span class="ok">${x.verified ? '✓' : x.notVerified ? '✗' : '·'}</span></div>
        <div class="matchrow"><span>Mobile</span><b class="mono">${esc(x.mob)}</b><span class="ok">✓ (valid; ${x.verified ? 'customer logged in' : 'customer has not logged in yet'})</span></div>
      </div>
    </div>
  </div>`;

  /* portal data */
  const row = (k, v, mono) => `<div class="pr"><span class="pk">${esc(k)}</span><span class="pv${mono ? ' mono' : ''}">${esc(v)}</span></div>`;
  const portal = `<div class="card">
    <div class="card-body">
      <div class="sect">Policy data (from the portal)</div>
      <div class="subsect">Proposer details</div>
      <div class="pgrid">
        ${row('Name', t.customer.toUpperCase())}
        ${row('Date of Birth', x.dob)}
        ${row('Mobile Number', x.mob, 1)}
        ${row('Alternate Mobile Number', x.altMob, 1)}
        ${row('Email', x.email)}
        ${row('Address', x.address)}
        ${row('PAN Number', x.pan, 1)}
        ${row('Nationality', x.nationality)}
        ${row('NRI Mobile Number', x.nri)}
      </div>
      <div class="subsect">Life assured details</div>
      <div class="pgrid">
        ${row('Life Assured Name', x.life.name.toUpperCase())}
        ${row('Life Assured Date of Birth', x.life.dob)}
        ${row('Life Assured Mobile Number', x.life.mob, 1)}
        ${row('Life Assured PAN Number', x.life.pan, 1)}
        ${row('Life Assured Email', x.life.email)}
      </div>
      <div class="subsect">Nominee</div>
      <div class="pgrid">
        ${row('Name', x.nominee.name.toUpperCase())}
        ${row('Date of Birth', x.nominee.dob)}
        ${row('Relation', x.nominee.relation)}
      </div>
      <div class="subsect">Policy details</div>
      <div class="pgrid">
        ${row('Application Number', t.appNo, 1)}
        ${row('Policy Number', t.policyNo, 1)}
        ${row('Product', t.product)}
        ${row('Sub Product', t.subProduct)}
        ${row('Company', t.company)}
        ${row('Paying Mode', x.payMode)}
        ${row('Plan', x.plan)}
        ${row('Variant', x.variant)}
        ${row('Policy Term', x.term)}
        ${row('Premium Paying Term', x.ppt)}
        ${row('PPT Mode', x.pptMode)}
        ${row('Rider', x.rider)}
        ${row('Log date', fmtDate(x.logDate))}
        ${row('Start date', x.startDate === '—' ? '—' : fmtDate(x.startDate))}
        ${row('Issue date', x.issueDate === '—' ? '—' : fmtDate(x.issueDate))}
        ${row('Sum Assured', x.sumAssured)}
        ${row('Net Premium', x.netPremium)}
        ${row('Gross Premium', x.grossPremium)}
        ${row('Existing customer', x.existingCustomer)}
        ${row('Interstate', x.interstate)}
      </div>
      <div class="subsect">Other details</div>
      <div class="pgrid">
        ${row('Region', t.region)}
        ${row('Division', t.division)}
        ${row('Occupation', x.occupation)}
        ${row('Qualification', x.education)}
        ${row('Annual income', x.income)}
        <div class="pr"><span class="pk">RM</span><span class="pv">${esc(t.rm.toUpperCase())}<div class="sub">${esc(x.rmPhone)} &nbsp; ${esc(x.rmMail)}</div></span></div>
        <div class="pr"><span class="pk">POSP</span><span class="pv">${esc(t.partner.toUpperCase())}<div class="sub">${esc(x.pospPhone)} &nbsp; ${esc(x.pospMail)}</div></span></div>
      </div>
    </div>
  </div>`;

  /* mandatory questions */
  const ans = x.verified ? 'Yes' : x.notVerified ? 'No' : 'Pending';
  const qs = `<div class="card">
    <div class="card-body">
      <div class="sect">Mandatory questions</div>
      <table class="tbl">
        <thead><tr><th style="width:38px">#</th><th>Question</th><th style="width:90px">Expected</th><th style="width:110px">Answer</th></tr></thead>
        <tbody>${Q6.map((q, i) => `<tr><td>${i + 1}</td><td>${esc(q)}</td><td>YES</td><td>${i === 3 && x.notVerified ? '<span class="pill red">No</span>' : ans === 'Yes' ? '<span class="pill green">Yes</span>' : ans === 'No' ? 'Yes' : '<span class="mut">Pending</span>'}</td></tr>`).join('')}</tbody>
      </table>
    </div>
  </div>`;

  /* checks */
  const state_ = (ok, text) => (ok ? `<span class="pill green">${esc(text)}</span>` : `<span class="mut">${esc(text)}</span>`);
  const checks = `<div class="card">
    <div class="card-body">
      <div class="sect">Checks</div>
      <div class="checks">
        <div class="chk"><span class="ck">Login – PAN card scan</span><span class="cv">${state_(x.verified, x.verified ? 'Logged in · ' + fmtDateTime(t.linkSentAt) : 'Not logged in yet.')}</span></div>
        <div class="chk"><span class="ck">T&amp;C – customer consent</span><span class="cv">${state_(x.verified, x.verified ? 'Accepted · ' + fmtDateTime(t.linkSentAt) : 'Not accepted yet.')}</span></div>
        <div class="chk"><span class="ck">Live check – live person + spoken line</span><span class="cv">${state_(x.verified, x.verified ? 'Recorded · 0:12' : 'Not recorded yet.')}</span></div>
        <div class="chk"><span class="ck">Customer queries</span><span class="cv">${x.notVerified ? '1 query: "The nominee name is spelled wrong in the policy."' : 'No queries raised.'}</span></div>
      </div>
    </div>
  </div>`;

  /* phone calls */
  const calls = `<div class="card">
    <div class="card-body">
      <div class="sect">Phone calls with the customer</div>
      <div class="tiny muted">Upload the recording of your call with the customer (from your phone's call recorder). Saved in the system for callers and admins.</div>
      <div class="flex mt8">
        ${ro ? `<button class="btn small ghost" disabled>Upload recording</button>` : `<button class="btn small ghost" data-inert="Upload recording">Upload recording</button>`}
        <span class="tiny muted">${x.calls ? `${x.calls} recording${x.calls > 1 ? 's' : ''} on file (0:48${x.calls > 1 ? ' and 1:12' : ''}) · caller not shown` : 'No calls saved yet.'}</span>
      </div>
      ${x.calls ? `<div class="callrec">
        <div class="tiny muted">Verification call with the customer · 0:12 · sample tone</div>
        <audio controls src="recording-sample.wav" preload="none"></audio>
        <div class="flex mt6">${canDl ? `<a class="btn small ghost" href="recording-sample.wav" download="sample-recording.wav">${ICON.dl} Download recording</a>` : `<span class="tiny muted">Download not allowed in this view</span>`}</div>
      </div>` : ''}
      <div class="sect mt10">Note on the call (optional)</div>
      <textarea id="call-note" class="dispbox" style="min-height:54px" ${ro ? 'disabled' : ''} placeholder="Anything the next person should know before calling the customer.">${esc(t.callNote || '')}</textarea>
      <div class="flex mt6">
        ${ro ? `<button class="btn small" disabled>Save note</button>` : `<button class="btn small" id="btn-save-note">Save note</button>`}
        <span class="tiny muted">The note does not name the caller.</span>
      </div>
    </div>
  </div>`;

  /* remarks */
  const composer = rights.remark
    ? `<div class="composer">
        <textarea id="remark-text" placeholder="Add a remark for RM, VRM, SPOC and compliance to read. Example: correction received, re-call scheduled for 15 Dec 11:00."></textarea>
        <div class="composer-row">
          <button class="btn primary small" id="btn-remark">Add remark</button>
          <span class="hint">Saved against ${esc(r.person)} with the date and time.</span>
        </div>
      </div>`
    : `<div class="composer"><div class="ro-lock">${ICON.lock} Read only. Compliance can read every remark and download the documents, but cannot add a remark.</div></div>`;
  const remarks = `<div class="card">
    <div class="card-head"><div class="card-title">Remarks</div>
      <span class="spacer"></span>
      <span class="tiny muted">Why a case was marked not verified, what the partner corrected, why a link was resent</span></div>
    <div class="card-body" style="padding:2px 12px">${logHTML(t)}</div>
    ${composer}
  </div>`;

  /* collapsed sections */
  const audit = auditRows(t, x);
  const api = apiRows(t, x);
  const portalSec = `<details class="sec">
    <summary><span class="sect">Portal</span><span class="spacer"></span><span class="cnt">Show ▾</span></summary>
    <div class="secbody">
      <div class="pr"><span class="pk">Source</span><span class="pv">Portal API · OfflineEntryId ${esc(omeDigits)}</span></div>
      <div class="pr"><span class="pk">Proposal document</span><span class="pv">ProposalProof_${esc(x.ome)}.pdf · 42 KB · received ${esc(fmtDateTime(t.entryDate))} ${dlOrLock('proposal')}</span></div>
      <div class="pr"><span class="pk">Policy document</span><span class="pv">${x.verified ? `Policy_${esc(t.policyNo)}.pdf · 186 KB · received ${esc(fmtDateTime(t.linkSentAt))} ${dlOrLock('policy document')}` : 'Not received'}</span></div>
      <div class="pr"><span class="pk">Policy illustration</span><span class="pv">Illustration_${esc(x.ome)}.pdf · 2,720 KB · received ${esc(fmtDateTime(t.entryDate))} ${dlOrLock('illustration')}</span></div>
      <div class="pr"><span class="pk">Status for the portal</span><span class="pv">${esc(t.hasPivc ? t.pivcStatus : '—')} · sending ON</span></div>
      <table class="tbl mt8">
        <thead><tr><th>Queued</th><th>State</th><th>Code</th><th>Tries</th><th>Note</th></tr></thead>
        <tbody>
          <tr><td class="mono">${esc(fmtDateTime(t.entryDate))}</td><td>sent</td><td>1</td><td>1</td><td>PIVC status updated successfully!</td></tr>
          ${resends.length ? `<tr><td class="mono">${esc(fmtDateTime(resends[0].at))}</td><td>sent</td><td>1</td><td>1</td><td>Link resent on mail and WhatsApp</td></tr>` : ''}
        </tbody>
      </table>
    </div>
  </details>`;

  const collapsibles = `<div class="card collapsecard">
    <details class="sec">
      <summary><span class="sect">Audit (${audit.length})</span><span class="spacer"></span><span class="cnt">Show ▾</span></summary>
      <div class="secbody">
        <div class="tiny muted" style="margin-bottom:6px">Every change to this case by the team, the customer or PIVC: date, time, who changed what, newest first.</div>
        <table class="tbl"><thead><tr><th style="width:190px">When</th><th style="width:150px">Who</th><th>What changed</th></tr></thead>
          <tbody>${audit.map((a) => `<tr><td class="mono">${esc(fmtDateTime(a.when))}</td><td>${esc(a.who)}</td><td>${esc(a.what)}</td></tr>`).join('')}</tbody>
        </table>
      </div>
    </details>
    <details class="sec">
      <summary><span class="sect">API history (offline MIS) (${api.length})</span><span class="spacer"></span><span class="cnt">Show ▾</span></summary>
      <div class="secbody">
        <div class="tiny muted" style="margin-bottom:6px">Every time the offline MIS sent this policy through the API: what changed, the documents, what happened to the customer's link and what changed on the dashboard / portal, newest first.</div>
        <table class="tbl"><thead><tr><th style="width:180px">When</th><th>What changed</th><th style="width:200px">Documents</th><th style="width:190px">Customer link</th><th style="width:190px">Dashboard / portal</th></tr></thead>
          <tbody>${api.map((a) => `<tr><td class="mono">${esc(fmtDateTime(a.when))}</td><td>${esc(a.changed)}</td><td>${esc(a.docs)}</td><td>${esc(a.link)}</td><td>${esc(a.effect)}</td></tr>`).join('')}</tbody>
        </table>
      </div>
    </details>
    ${portalSec}
  </div>`;

  return `<div class="dwrap">
    ${header}
    ${disp}
    ${link}
    ${identity}
    ${portal}
    ${qs}
    ${checks}
    ${calls}
    ${remarks}
    ${collapsibles}
  </div>`;
}

function auditRows(t, x) {
  const rows = [{ when: t.entryDate, who: 'Portal API', what: 'Case created from the offline MIS' }];
  rows.push({ when: t.linkSentAt, who: 'system', what: 'Status set to Link Sent' });
  t.resends.forEach((z) => rows.push({ when: z.at, who: z.role + ' ' + z.by, what: 'Link resent · reason saved in the remark log' }));
  t.remarks.forEach((m) => {
    if (m.role === 'caller') rows.push({ when: m.at, who: 'Verifier', what: 'Status set to ' + (t.pivcStatus || 'Not Verified') + ' · reason recorded' });
    else if (m.kind === 'resend') return;
    else rows.push({ when: m.at, who: m.role === 'customer' ? 'customer' : m.by, what: m.tag });
  });
  return rows.sort((a, b) => (a.when < b.when ? 1 : -1)).slice(0, 9);
}

function apiRows(t, x) {
  const rows = [
    { when: t.entryDate, changed: 'Case created · status Link Sent', docs: 'Proposal, illustration', link: 'Sent on email and WhatsApp', effect: 'Case queued on the dashboard' },
  ];
  if (t.resends.length) {
    rows.push({ when: t.resends[0].at, changed: 'Link reset by the team', docs: '—', link: 'New link sent on email and WhatsApp', effect: 'Portal status updated' });
  }
  return rows.sort((a, b) => (a.when < b.when ? 1 : -1));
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
    ${modalHTML()}
    ${zoomHTML()}`;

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
  const el = e.target.closest('[data-kpi],[data-viewmode],[data-open],[data-dl],[data-resend],[data-inert],[data-zoom],[data-rot],#btn-search,#btn-reset,#btn-rail,#btn-back,#btn-resend,#btn-resend-top,#btn-remark,#modal-send,#modal-cancel,#modal-x,#overlay,#btn-resetdata,#btn-save-disp,#btn-save-note,#btn-copy,#btn-sendmail,#btn-sendwa,#zoom-x,#zoomoverlay');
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
  if (el.id === 'btn-resend' || el.id === 'btn-resend-top' || el.id === 'btn-sendmail' || el.id === 'btn-sendwa') {
    state.resendOpen = true; render();
    const b = document.getElementById('resend-reason'); if (b) b.focus();
    return;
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
  if (el.id === 'btn-save-disp') {
    const picked = document.querySelector('input[name="disp"]:checked');
    const box = document.getElementById('disp-reason');
    const text = (box.value || '').trim();
    if (!picked) { toast('Pick an outcome first: Verified, Not Verified or Non Contactable.'); return; }
    if (text.length < 8) { toast('Write the reason before saving (at least a few words).'); box.focus(); return; }
    const t = ticketById(state.id);
    const map = { Verified: 'Auditor Verified', 'Not Verified': 'Auditor Not Verified', 'Non Contactable': 'Non Contactable' };
    const stageMap = { Verified: 'RESOLVED', 'Not Verified': 'IN PROGRESS', 'Non Contactable': 'FOLLOW UP' };
    const at = nowIso();
    t.pivcStatus = map[picked.value];
    t.stage = stageMap[picked.value];
    t.remarks.push({ at, by: role().person, role: role().label, kind: 'system', tag: 'Status change', text: `Marked ${picked.value}. Reason: ${text}` });
    save(); render();
    toast('Status saved. The reason is in the remark log and the mail to the RM / POSP is queued.');
    return;
  }
  if (el.id === 'btn-save-note') {
    const box = document.getElementById('call-note');
    const t = ticketById(state.id);
    t.callNote = (box.value || '').trim();
    save(); render();
    toast('Note saved on the case.');
    return;
  }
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
