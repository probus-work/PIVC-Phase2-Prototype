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
    rights: { remark: false, resend: false, download: false, watch: true },
    line: 'View only: their own cases, the customer link and the recording to watch. No comment, no resend, no download.',
  },
  compliance: {
    key: 'compliance', label: 'Compliance', person: 'Meera Shah', initials: 'MS',
    rights: { remark: false, resend: false, download: true, watch: true },
    line: 'Read only, all regions. Open a case, play the recording, download the case. No comment, no resend, no edit.',
  },
};

const ROLE_ORDER = ['rm', 'spok', 'region', 'partner', 'compliance'];
const STORE_KEY = 'pivc-phase2-demo-v5';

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
  product: 'all', company: 'all', region: 'all', branch: 'all', division: 'all',
  statusType: 'all', entryDate: '', issueDate: '', logDate: '', searchBy: 'all', q: '',
};

const state = {
  role: 'rm',
  view: 'board',
  layout: 'cards',
  tl: false,
  modalMode: 'resend',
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
  if (f.product !== 'all' && t.product !== f.product) return false;
  if (f.company !== 'all' && t.company !== f.company) return false;
  if (f.region !== 'all' && t.region !== f.region) return false;
  if (f.branch !== 'all' && branchOf(t) !== f.branch) return false;
  if (f.division !== 'all' && t.division !== f.division) return false;
  if (f.statusType !== 'all' && t.pivcStatus !== f.statusType) return false;
  if (f.entryDate && String(t.entryDate || '').slice(0, 10) < f.entryDate) return false;
  if (f.issueDate && String(t.lockDate || '').slice(0, 10) < f.issueDate) return false;
  if (f.logDate && String(t.entryDate || '').slice(0, 10) < f.logDate) return false;
  const q = String(f.q || '').trim().toLowerCase();
  if (q) {
    const pool =
      f.searchBy === 'policy' ? [t.policyNo]
      : f.searchBy === 'name' ? [t.customer]
      : [t.policyNo, t.customer];
    if (!pool.some((v) => String(v || '').toLowerCase().includes(q))) return false;
  }
  return true;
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
  const uniq = (k) => [...new Set(rows.map((t) => t[k]).filter(Boolean))].sort();
  const branches = [...new Set(rows.map(branchOf).filter(Boolean))].sort();
  const r = role();
  const f = state.f;
  const dateField = (key, label) =>
    `<div class="field"><label>${label}</label><input type="date" id="f-${key}" value="${esc(f[key])}" title="Shows cases on or after this date"></div>`;
  const regionField =
    r.key === 'compliance' || r.branches
      ? `<div class="field"><label>Region</label><select id="f-region">${opts(uniq('region'), f.region, 'All regions')}</select></div>`
      : r.region
        ? `<div class="field"><label>Region</label><select disabled title="Fixed for this role"><option>${esc(r.region)}</option></select></div>`
        : '';
  const branchField = r.branches
    ? `<div class="field"><label>Branch</label><select id="f-branch">${opts(branches, f.branch, 'All branches')}</select></div>`
    : r.branch
      ? `<div class="field"><label>Branch</label><select disabled title="Fixed for this role"><option>${esc(r.branch)}</option></select></div>`
      : '';
  return `
  <div class="card fcard">
    <div class="fgrid">
      <div class="field"><label>Product</label><select id="f-product">${opts(uniq('product'), f.product, 'All')}</select></div>
      <div class="field"><label>Company</label><select id="f-company">${opts(uniq('company'), f.company, 'All')}</select></div>
      ${regionField}
      ${branchField}
      <div class="field"><label>Division</label><select id="f-division">${opts(uniq('division'), f.division, 'All')}</select></div>
      <div class="field"><label>Status Type</label><select id="f-statusType">${opts(STAGES.map((s) => s.key), f.statusType, 'All')}</select></div>
      ${dateField('entryDate', 'Entry date')}
      ${dateField('issueDate', 'Issue date')}
      ${dateField('logDate', 'Log date')}
      <div class="field"><label>Search by</label>
        <select id="f-searchBy">
          <option value="all" ${f.searchBy === 'all' ? 'selected' : ''}>All</option>
          <option value="policy" ${f.searchBy === 'policy' ? 'selected' : ''}>Policy number</option>
          <option value="name" ${f.searchBy === 'name' ? 'selected' : ''}>Name</option>
        </select>
      </div>
      <div class="field"><label>Search value</label><input id="f-q" placeholder="Policy number or name" value="${esc(f.q)}"></div>
    </div>
    <div class="frow">
      <button class="btn primary" id="btn-search">Search</button>
      <button class="btn ghost" id="btn-reset">Reset</button>
      <span class="spacer"></span>
      <span class="tiny muted">Showing <b>${visible().length}</b> of ${scoped().length} tickets</span>
      <div class="seg" role="group" aria-label="Cards or list">
        <button class="segbtn ${state.layout === 'cards' ? 'on' : ''}" data-layout="cards">Cards</button>
        <button class="segbtn ${state.layout === 'list' ? 'on' : ''}" data-layout="list">List</button>
      </div>
    </div>
  </div>`;
}

function cardActions(t) {
  const r = role();
  if (r.key === 'compliance') {
    return `<button class="btn small ghost" data-dl="${esc(t.id)}">${ICON.dl} Download</button>`;
  }
  return `<button class="btn small primary" data-open="${esc(t.id)}">Open</button>${
    r.rights.resend ? `<button class="btn small ghost" data-resend="${esc(t.id)}">${ICON.send} Resend link</button>` : ''
  }`;
}

function cardHTML(t) {
  const stage = STAGES.find((s) => s.key === t.pivcStatus) || STAGES[0];
  return `
  <article class="tcard tone-${stage.tone}" ${role().key === 'compliance' ? '' : `data-open="${esc(t.id)}"`}>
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
      <div class="k">Product</div><div class="v">${esc(t.product)}</div>
      <div class="k">Company</div><div class="v">${esc(t.company)}</div>
      <div class="k">Partner Name</div><div class="v">${esc(t.partner)}</div>
    </div>
    <div class="tc-pill">${pill(t.pivcStatus)}</div>
    <div class="tc-actions">${cardActions(t)}</div>
    <div class="tc-foot">${esc(t.linkSentAt ? fmtDateTime(t.linkSentAt) : fmtDate(t.entryDate))} <span class="dot">·</span> PIVC</div>
  </article>`;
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

/* ---------- list view: the same rows as a dense table ---------- */
function listHTML() {
  const rows = visible();
  const canDl = role().key === 'compliance';
  return `<div class="card listcard">
    <table class="tbl listtbl">
      <thead><tr>
        <th>Ticket</th><th>CRM</th><th>Customer</th><th>Policy No</th><th>Application No</th>
        <th>Product</th><th>Company</th><th>Partner</th><th>Region / Branch</th><th>Status</th><th>Last link</th><th></th>
      </tr></thead>
      <tbody>
        ${rows.length ? rows.map((t) => `<tr class="lrow" ${canDl ? '' : `data-open="${esc(t.id)}"`}>
          <td class="mono">${esc(tno(t))}</td>
          <td class="mono">${esc(t.crmId || '—')}</td>
          <td><b>${esc(t.customer)}</b></td>
          <td class="mono">${esc(t.policyNo)}</td>
          <td class="mono">${esc(t.appNo)}</td>
          <td>${esc(t.product)}</td>
          <td>${esc(t.company)}</td>
          <td>${esc(t.partner)}</td>
          <td>${esc(t.region)} · ${esc(branchOf(t))}</td>
          <td>${pill(t.pivcStatus)}</td>
          <td class="mono">${esc(t.linkSentAt ? fmtDateTime(t.linkSentAt) : fmtDate(t.entryDate))}</td>
          <td>${canDl ? `<button class="btn small ghost" data-dl="${esc(t.id)}">${ICON.dl} Download</button>` : ''}</td>
        </tr>`).join('') : `<tr><td colspan="12" class="noitems">No tickets match the filter.</td></tr>`}
      </tbody>
    </table>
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
  const linkUrl = t.link || x.link;
  const resends = [...t.resends].sort((a, b) => (a.at < b.at ? 1 : -1));
  const canComment = (r.key === 'rm' || r.key === 'spok') && t.pivcStatus === 'Under Review';

  /* header */
  const header = `<div class="card dhead">
    <div class="dhrow">
      <div style="min-width:0">
        <button class="backbtn" id="btn-back">${ICON.back} Back to tickets</button>
        <div class="dhname">${esc(t.customer.toUpperCase())} ${pill(t.pivcStatus)}</div>
        <div class="dhmeta">
          <span>Policy No. <b class="mono">${esc(t.policyNo)}</b></span><span class="sep">·</span>
          <span>Application No. <b class="mono">${esc(t.appNo)}</b></span><span class="sep">·</span>
          <span class="mono">${esc(x.ome)}</span><span class="sep">·</span>
          <span>${esc(t.company.toUpperCase())}</span><span class="sep">·</span>
          <span>${esc(t.product.toUpperCase())}</span><span class="sep">·</span>
          <span>MIS language: ${esc(x.misLanguage)}</span>
        </div>
        <button class="tltoggle" id="btn-tl">${state.tl ? 'Hide timeline' : 'Show timeline'}</button>
        ${state.tl
          ? `<div class="tlbody">${auditRows(t, x)
              .map((a) => `<div class="tlrow"><span class="mono">${esc(fmtDateTime(a.when))}</span><span class="who">${esc(a.who)}</span><span>${esc(a.what)}</span></div>`)
              .join('')}</div>`
          : ''}
      </div>
      <div class="dhact">
        <span class="cochip"><b>${esc(t.company.split(' ').map((w) => w[0]).join('').slice(0, 2))}</b>${esc(t.company)}</span>
        ${rights.resend ? `<button class="btn danger" id="btn-resend-top">Reset &amp; send link</button>` : ''}
        ${canDl ? `<button class="btn ghost" data-inert="Download case">${ICON.dl} Download case</button>` : ''}
      </div>
    </div>
  </div>`;

  /* customer link: no copy, no open, only the two sends */
  const sends = [
    { at: t.linkSentAt, e: 'Sent', w: 'Sent', reason: 'First send' },
    ...resends.map((z) => ({ at: z.at, e: 'Sent', w: 'Sent', reason: z.reason || (z.kind === 'reset' ? 'Reset and sent a new link' : 'Resent') })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1));
  const latestReason = sends[0] ? sends[0].reason : '';
  const link = `<div class="card">
    <div class="card-body">
      <div class="sect">Customer link</div>
      <div class="linkline mono">${esc(linkUrl)}</div>
      <div class="tiny muted mt6">Status <b class="green">Active</b> · ${esc(x.expiry)} · opened ${esc(x.opened)} · failed logins ${esc(String(x.failedLogins))}</div>
      <div class="sendrow">
        ${
          rights.resend
            ? `<button class="btn small ghost" id="btn-sendmail">${ICON.send} Send email</button>`
            : `<button class="btn small ghost" disabled>Send email</button>`
        }
        <span class="to">To <b>${esc(x.email)}</b></span>
        ${
          rights.resend
            ? `<button class="btn small ghost" id="btn-sendwa">${ICON.send} Send WhatsApp</button>`
            : `<button class="btn small ghost" disabled>Send WhatsApp</button>`
        }
        <span class="to">To <b class="mono">${esc(x.mob)}</b></span>
      </div>
      <div class="sect mt10">Link history · newest first</div>
      <table class="tbl sendtbl">
        <thead><tr><th style="width:26%">When</th><th style="width:12%">Email</th><th style="width:14%">WhatsApp</th><th>Reason</th></tr></thead>
        <tbody>${sends.map((s) => `<tr><td class="mono">${esc(fmtDateTime(s.at))}</td><td>${s.e}</td><td>${s.w}</td><td>${esc(s.reason)}</td></tr>`).join('')}</tbody>
      </table>
      <div class="tiny muted mt6">First sent ${esc(fmtDateTime(t.linkSentAt))} · sent ${1 + resends.length} time${resends.length ? 's' : ''} in total${latestReason ? ` · last reason: ${esc(latestReason)}` : ''}.</div>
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
            ${k === 'video' ? (canDl ? `<a class="linkish" href="#" data-inert="Download recording">${ICON.dl} Download</a>` : `<span class="tiny muted">Watch only</span>`) : ''}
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

  const row = (k, v, mono) => `<div class="pr"><span class="pk">${esc(k)}</span><span class="pv${mono ? ' mono' : ''}">${esc(v)}</span></div>`;
  const block = (title, grid) => `<div class="card">
    <div class="card-body">
      <div class="sect blockhead">${esc(title)}</div>
      <div class="pgrid">${grid}</div>
    </div>
  </div>`;

  const proposal = block('Proposal', [
    row('Name', t.customer.toUpperCase()),
    row('Date of Birth', x.dob),
    row('Mobile Number', x.mob, 1),
    row('Alternate Mobile Number', x.altMob, 1),
    row('Email', x.email),
    row('Address', x.address),
    row('PAN Number', x.pan, 1),
    row('Nationality', x.nationality),
    row('NRI Mobile Number', x.nri),
  ].join(''));

  const la = block('LA – life assured', [
    row('Life Assured Name', x.life.name.toUpperCase()),
    row('Date of Birth', x.life.dob),
    row('Mobile Number', x.life.mob, 1),
    row('PAN Number', x.life.pan, 1),
    row('Email', x.life.email),
  ].join(''));

  const nominee = block('Nominee', [
    row('Name', x.nominee.name.toUpperCase()),
    row('Date of Birth', x.nominee.dob),
    row('Relation', x.nominee.relation),
  ].join(''));

  const policy = block('Policy', [
    row('Application Number', t.appNo, 1),
    row('Policy Number', t.policyNo, 1),
    row('Product', t.product),
    row('Sub Product', t.subProduct),
    row('Company', t.company),
    row('Paying Mode', x.payMode),
    row('Plan', x.plan),
    row('Variant', x.variant),
    row('Policy Term', x.term),
    row('Premium Paying Term', x.ppt),
    row('PPT Mode', x.pptMode),
    row('Rider', x.rider),
    row('Log date', fmtDate(x.logDate)),
    row('Start date', x.startDate === '—' ? '—' : fmtDate(x.startDate)),
    row('Issue date', x.issueDate === '—' ? '—' : fmtDate(x.issueDate)),
    row('Sum Assured', x.sumAssured),
    row('Net Premium', x.netPremium),
    row('Gross Premium', x.grossPremium),
    row('Existing customer', x.existingCustomer),
    row('Interstate', x.interstate),
  ].join(''));

  const other = block('Partner and other details', [
    row('Partner name', t.partner),
    row('Partner code', t.partnerCode || '—', 1),
    row('RM', t.rm.toUpperCase()),
    row('Region', t.region),
    row('Branch', branchOf(t)),
    row('Division', t.division),
    row('Occupation', x.occupation),
    row('Qualification', x.education),
    row('Annual income', x.income),
    row('RM contact', x.rmPhone + '   ' + x.rmMail, 1),
    row('POSP contact', x.pospPhone + '   ' + x.pospMail, 1),
  ].join(''));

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

  /* remarks: the log, plus a comment box only where comments are allowed */
  const composer = canComment
    ? `<div class="composer">
        <textarea id="remark-text" placeholder="Comment for the record. Only RM and SPOK can comment, and only while a case is Under Review."></textarea>
        <div class="composer-row">
          <button class="btn primary small" id="btn-remark">Add comment</button>
          <span class="hint">Saved against ${esc(r.person)} with the date and time.</span>
        </div>
      </div>`
    : `<div class="composer"><div class="ro-lock">${ICON.lock} ${
        r.key === 'partner' ? 'Partner cannot comment on a case.'
        : r.key === 'compliance' ? 'Compliance reads the log and downloads the case. No comment.'
        : r.key === 'region' ? 'Region Admin cannot comment on a case.'
        : 'Comments open only while a case is Under Review.'
      }</div></div>`;
  const remarks = `<div class="card">
    <div class="card-head"><div class="card-title">Remarks</div>
      <span class="spacer"></span>
      <span class="tiny muted">Why a case was marked not verified, what the partner corrected, why a link was sent again</span></div>
    <div class="card-body" style="padding:2px 12px">${logHTML(t)}</div>
    ${composer}
  </div>`;

  return `<div class="dwrap">
    ${header}
    ${link}
    ${identity}
    ${proposal}
    ${la}
    ${nominee}
    ${policy}
    ${other}
    ${qs}
    ${checks}
    ${remarks}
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

/* ---------- resend modal ---------- */
function modalHTML() {
  if (!state.resendOpen) return '';
  const t = ticketById(state.id);
  if (!t) return '';
  const reset = state.modalMode === 'reset';
  return `
  <div class="overlay" id="overlay">
    <div class="modal" role="dialog" aria-modal="true">
      <div class="modal-head">
        <div>
          <div class="modal-title">${reset ? 'Reset and send a new link' : 'Send the verification link again'}</div>
          <div class="modal-sub">${esc(t.customer)} · ${esc(t.policyNo)}. ${
            reset
              ? 'The link that is out now stops working. A new link is created and sent to the customer on email and WhatsApp.'
              : 'The same link goes to the customer again on email and WhatsApp.'
          } The reason you type here is saved in the link history and the remark log.</div>
        </div>
        <span class="spacer"></span>
        <button class="icon-btn" id="modal-x" title="Close">✕</button>
      </div>
      <div class="modal-body">
        <label for="resend-reason">Reason (required)</label>
        <textarea id="resend-reason" placeholder="Example: the original link was never opened and the customer confirmed the mobile number on call."></textarea>
      </div>
      <div class="modal-foot">
        <span class="err" id="resend-err"></span>
        <span class="spacer"></span>
        <button class="btn ghost" id="modal-cancel">Cancel</button>
        <button class="btn primary" id="modal-send">${ICON.send} ${reset ? 'Reset &amp; send link' : 'Send link'}</button>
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
            : `<div class="crumb"><span>PIVC</span>${ICON.chev}<b>Tickets</b></div>
               ${rolebarHTML()}
               ${filtersHTML()}
               ${state.layout === 'list' ? listHTML() : boardHTML()}`
        }
      </main>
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
  const el = e.target.closest('[data-layout],[data-open],[data-dl],[data-resend],[data-inert],[data-zoom],[data-rot],#btn-search,#btn-reset,#btn-rail,#btn-back,#btn-tl,#btn-resend,#btn-resend-top,#btn-remark,#modal-send,#modal-cancel,#modal-x,#overlay,#btn-sendmail,#btn-sendwa,#zoom-x,#zoomoverlay');
  if (!el) return;

  if (el.dataset.layout) { state.layout = el.dataset.layout; render(); return; }
  if (el.dataset.open) { state.view = 'detail'; state.id = el.dataset.open; render(); window.scrollTo(0, 0); return; }
  if (el.dataset.resend) { state.id = el.dataset.resend; state.modalMode = 'resend'; state.resendOpen = true; render(); const b = document.getElementById('resend-reason'); if (b) b.focus(); return; }
  if (el.dataset.dl) { toast('Sample: the case PDF would download here.'); return; }
  if (el.dataset.inert) { toast(`"${el.dataset.inert}" is part of the product shell, not built in this prototype.`); return; }
  if (el.id === 'btn-rail') { state.rail = !state.rail; render(); return; }
  if (el.id === 'btn-search') { render(); toast('Filters applied.'); return; }
  if (el.id === 'btn-reset') {
    state.f = Object.assign({}, BLANK_FILTERS);
    render(); return;
  }
  if (el.id === 'btn-back') { state.view = 'board'; state.id = null; state.tl = false; render(); window.scrollTo(0, 0); return; }
  if (el.id === 'btn-tl') { state.tl = !state.tl; render(); return; }
  if (el.id === 'btn-resend' || el.id === 'btn-resend-top' || el.id === 'btn-sendmail' || el.id === 'btn-sendwa') {
    state.modalMode = el.id === 'btn-resend-top' ? 'reset' : 'resend';
    state.resendOpen = true; render();
    const b = document.getElementById('resend-reason'); if (b) b.focus();
    return;
  }
  if (el.id === 'modal-cancel' || el.id === 'modal-x' || (el.id === 'overlay' && e.target === el)) {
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
    if (text.length < 8) { err.textContent = 'Write the reason before sending (at least a few words).'; box.focus(); return; }
    const t = ticketById(state.id);
    const at = nowIso();
    const reset = state.modalMode === 'reset';
    if (reset) {
      const base = extra(t).link;
      t.link = base + (base.indexOf('?') >= 0 ? '&' : '?') + 'v=' + Date.now().toString(36);
      t.opened = '—';
      t.failedLogins = 0;
    }
    t.resends.push({ at, by: role().person, role: role().label, reason: text, kind: reset ? 'reset' : 'resend' });
    t.remarks.push({
      at, by: role().person, role: role().label, kind: 'resend', tag: reset ? 'Link reset & sent' : 'Link sent',
      text: `${reset ? 'Link reset and a new link sent' : 'Link sent again'}. Reason: ${text}`,
    });
    state.resendOpen = false;
    save(); render();
    toast(reset ? 'New link created and sent. The reason is saved in the link history.' : 'Link sent. The reason is saved in the link history.');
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
