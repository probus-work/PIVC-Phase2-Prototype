/* PIVC Phase 2 prototype - demo only, sample data, no backend. */

const ROLES = {
  rm: {
    key: 'rm', label: 'RM', person: 'Rohit Menon', initials: 'RM',
    rights: { remark: true, resend: true, download: true },
    line: 'Can open any PIVC case, add remarks and resend the link (with a reason).',
  },
  vrm: {
    key: 'vrm', label: 'VRM', person: 'Kavita Bhatia', initials: 'KB',
    rights: { remark: true, resend: true, download: true },
    line: 'Same rights as the RM: remarks and resend, with the reason saved against the resend.',
  },
  region: {
    key: 'region', label: 'Region Admin', person: 'Sandeep Kulkarni', initials: 'SK',
    region: 'West - 2',
    rights: { remark: true, resend: true, download: true },
    line: 'Same screen as RM and VRM, limited to West - 2 cases.',
  },
  compliance: {
    key: 'compliance', label: 'Compliance', person: 'Meera Shah', initials: 'MS',
    rights: { remark: false, resend: false, download: true },
    line: 'Read only: open a case, see what the customer updated, play and download the recording. No remark, no resend, no edit or delete.',
  },
};

const ROLE_ORDER = ['rm', 'vrm', 'region', 'compliance'];

const STORE_KEY = 'pivc-phase2-demo-v2';

const state = {
  role: 'rm',
  tab: 'pivc',
  view: 'list',
  id: null,
  quick: 'all',
  q: '',
  f: { filterOn: 'entry', from: '', to: '', product: 'all', company: 'all', region: 'all' },
  resendOpen: false,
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
  state.view = 'list'; state.id = null; state.quick = 'all'; state.q = '';
  state.f = { filterOn: 'entry', from: '', to: '', product: 'all', company: 'all', region: 'all' };
  render();
  toast('Sample data reset.');
}

/* ---------- helpers ---------- */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  return `${pad(d.getDate())} ${mon} ${d.getFullYear()}`;
}
function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  let h = d.getHours(); const ampm = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12;
  return `${fmtDate(iso)}, ${pad(h)}:${pad(d.getMinutes())} ${ampm}`;
}
function nowIso() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function pill(status) {
  const cls = STATUS_STYLE[status] || 'slate';
  return `<span class="pill ${cls}">${esc(status)}</span>`;
}
function verifierStatus(t) {
  if (t.wcStatus === 'WC Verified' || t.wcStatus === 'Moved to WC') return 'Verified';
  if (t.wcStatus === 'WC Rejected') return 'Rejected';
  return 'Pending';
}
function role() { return ROLES[state.role]; }
function ticketById(id) { return tickets.find((t) => t.id === id); }

/* scope: region admin sees only their region */
function scoped() {
  const r = role();
  return tickets.filter((t) => (r.region ? t.region === r.region : true));
}
function pivcTickets() { return scoped().filter((t) => t.hasPivc); }

function quickMatch(t) {
  const q = state.quick;
  if (q === 'all') return true;
  if (q === 'verified') return t.pivcStatus === 'System Verified' || t.pivcStatus === 'Auditor Verified';
  if (q === 'sent') return t.pivcStatus === 'Link Sent' || t.pivcStatus === 'Link Resent';
  if (q === 'review') return t.pivcStatus === 'Under Review';
  if (q === 'notverified') return t.pivcStatus === 'Auditor Not Verified';
  if (q === 'noncontact') return t.pivcStatus === 'Non Contactable';
  return true;
}
function searchMatch(t) {
  const q = state.q.trim().toLowerCase();
  if (!q) return true;
  return [t.policyNo, t.appNo, t.customer, t.id].join(' ').toLowerCase().includes(q);
}
function filterMatch(t) {
  const f = state.f;
  if (f.product !== 'all' && t.product !== f.product) return false;
  if (f.company !== 'all' && t.company !== f.company) return false;
  if (f.region !== 'all' && t.region !== f.region) return false;
  const dateOf = f.filterOn === 'log' ? t.lockDate : t.entryDate;
  if (f.from && dateOf < f.from) return false;
  if (f.to && dateOf > f.to) return false;
  return true;
}
function visibleRows() {
  const base = state.tab === 'pivc' ? pivcTickets() : scoped();
  return base.filter((t) => (state.tab === 'pivc' ? quickMatch(t) : true)).filter(searchMatch).filter(filterMatch);
}
function quickCounts() {
  const list = pivcTickets().filter(searchMatch).filter(filterMatch);
  const c = (fn) => list.filter(fn).length;
  return {
    all: list.length,
    sent: c((t) => t.pivcStatus === 'Link Sent' || t.pivcStatus === 'Link Resent'),
    review: c((t) => t.pivcStatus === 'Under Review'),
    verified: c((t) => t.pivcStatus === 'System Verified' || t.pivcStatus === 'Auditor Verified'),
    notverified: c((t) => t.pivcStatus === 'Auditor Not Verified'),
    noncontact: c((t) => t.pivcStatus === 'Non Contactable'),
  };
}

/* ---------- icons ---------- */
const ICON = {
  eye: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
  dl: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg>',
  bell: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>',
  gear: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  send: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 2 11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>',
  back: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>',
  lock: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
};

/* ---------- shell ---------- */
function railHTML() {
  const pCount = pivcTickets().length;
  const wcCount = scoped().length;
  return `
  <aside class="rail">
    <div class="rail-toggle">
      <button class="${state.tab === 'wc' ? 'on' : ''}" data-tab="wc">WC Tickets</button>
      <button class="${state.tab === 'pivc' ? 'on' : ''}" data-tab="pivc">PIVC Tickets</button>
    </div>
    <div class="rail-group">
      <button class="rail-item ${state.tab === 'wc' ? 'active' : ''}" data-tab="wc"><span class="dot"></span>WC Tickets<span class="rail-count">${wcCount}</span></button>
      <button class="rail-item ${state.tab === 'pivc' ? 'active' : ''}" data-tab="pivc"><span class="dot"></span>PIVC Tickets<span class="rail-count">${pCount}</span></button>
      <button class="rail-item" data-inert="Dashboard"><span class="dot"></span>Dashboard</button>
    </div>
    <div class="rail-group">
      <div class="rail-head">Reports</div>
      <button class="rail-item active"><span class="dot"></span>Offline Report / MIS</button>
      <button class="rail-item" data-inert="Description Report"><span class="dot"></span>Description Report</button>
      <button class="rail-item" data-inert="Leads Agent"><span class="dot"></span>Leads Agent</button>
      <button class="rail-item" data-inert="Officer"><span class="dot"></span>Officer</button>
    </div>
    <div class="rail-group">
      <div class="rail-head">Policies</div>
      <button class="rail-item" data-inert="Add Motor Policy"><span class="dot"></span>Add Motor Policy</button>
      <button class="rail-item" data-inert="Add Travel Policy"><span class="dot"></span>Add Travel Policy</button>
      <button class="rail-item" data-inert="Add Health Policy"><span class="dot"></span>Add Health Policy</button>
      <button class="rail-item" data-inert="Add Life Policy"><span class="dot"></span>Add Life Policy</button>
      <button class="rail-item" data-inert="Add SME Policy"><span class="dot"></span>Add SME Policy</button>
      <button class="rail-item" data-inert="All Product"><span class="dot"></span>All Product</button>
    </div>
    <div class="rail-group">
      <div class="rail-head">Finance</div>
      <button class="rail-item" data-inert="Early Payout Requests"><span class="dot"></span>Early Payout Requests</button>
      <button class="rail-item" data-inert="Payment Process"><span class="dot"></span>Payment Process</button>
      <button class="rail-item" data-inert="Reversal Report"><span class="dot"></span>Reversal Report</button>
      <button class="rail-item" data-inert="POS"><span class="dot"></span>POS</button>
      <button class="rail-item" data-inert="Premium Report"><span class="dot"></span>Premium Report</button>
    </div>
  </aside>`;
}

function topbarHTML() {
  const r = role();
  return `
  <header class="topbar">
    <div class="brand">
      <div class="brand-mark">P</div>
      <div>
        <div class="brand-name">Probus</div>
        <div class="brand-sub">Insurance</div>
      </div>
    </div>
    <div class="page-title">Admin Dashboard</div>
    <div class="topbar-spacer"></div>
    <div class="demo-switch" title="Demo only: change whose eyes you are looking through">
      <span class="lbl">Demo view</span>
      <select id="roleswitch">
        ${ROLE_ORDER.map((k) => `<option value="${k}" ${k === state.role ? 'selected' : ''}>${ROLES[k].label}</option>`).join('')}
      </select>
    </div>
    <div class="top-actions">
      <button class="icon-btn" data-inert="Notifications">${ICON.bell}</button>
      <div class="user-chip">
        <div class="avatar">${esc(r.initials)}</div>
        <div>
          <div class="user-name">${esc(r.person)}</div>
          <div class="user-role">${esc(r.label)}</div>
        </div>
      </div>
      <button class="icon-btn" data-inert="Settings">${ICON.gear}</button>
    </div>
  </header>`;
}

function rolebarHTML() {
  const r = role();
  const ro = !r.rights.remark && !r.rights.resend;
  return `
  <div class="rolebar">
    <span class="tag ${ro ? 'ro' : ''}">Viewing as ${esc(r.label)}</span>
    <span><b>${esc(r.person)}</b> — ${esc(r.line)}</span>
    <span class="spacer"></span>
    <span class="samplebadge">Sample data</span>
  </div>`;
}

/* ---------- list view ---------- */
function filtersHTML() {
  const companies = [...new Set(tickets.map((t) => t.company))];
  const products = [...new Set(tickets.map((t) => t.product))];
  const regions = [...new Set(tickets.map((t) => t.region))];
  const sel = (opts, cur, name) =>
    opts.map((o) => `<option value="${esc(o)}" ${o === cur ? 'selected' : ''}>${esc(o)}</option>`).join('');
  return `
  <div class="card">
    <div class="card-head">
      <div class="card-title">Offline Report <span class="crumb">&gt; MIS</span></div>
      <span class="spacer"></span>
      <div class="seg">
        <button class="${state.tab === 'wc' ? 'on' : ''}" data-tab="wc">WC Tickets <span class="n">${scoped().length}</span></button>
        <button class="${state.tab === 'pivc' ? 'on' : ''}" data-tab="pivc">PIVC Tickets <span class="n">${pivcTickets().length}</span></button>
      </div>
    </div>
    <div class="card-body">
      <div class="filters">
        <div class="field"><label>Filter on</label>
          <select id="f-filterOn">
            <option value="entry" ${state.f.filterOn === 'entry' ? 'selected' : ''}>Entry date</option>
            <option value="issue" ${state.f.filterOn === 'issue' ? 'selected' : ''}>Issue date</option>
            <option value="log" ${state.f.filterOn === 'log' ? 'selected' : ''}>Log date</option>
          </select>
        </div>
        <div class="field"><label>Date from</label><input type="date" id="f-from" value="${esc(state.f.from)}"></div>
        <div class="field"><label>Date to</label><input type="date" id="f-to" value="${esc(state.f.to)}"></div>
        <div class="field"><label>Product name</label><select id="f-product"><option value="all">All</option>${sel(products, state.f.product)}</select></div>
        <div class="field"><label>Company</label><select id="f-company"><option value="all">All</option>${sel(companies, state.f.company)}</select></div>
        <div class="field"><label>Region</label>${
          role().region
            ? `<select id="f-region" disabled title="Region Admin sees only their own region"><option>${esc(role().region)}</option></select>`
            : `<select id="f-region"><option value="all">All</option>${sel(regions, state.f.region)}</select>`
        }</div>
      </div>
      <div class="searchrow">
        <div class="field sby"><label>Search by</label>
          <select id="f-searchby">
            <option value="policy">Policy No</option>
            <option value="vehicle">Vehicle Registration No</option>
            <option value="application">Application No</option>
          </select>
        </div>
        <div class="field q"><label>&nbsp;</label>
          <input id="f-q" placeholder="Policy no, application no or customer name" value="${esc(state.q)}">
        </div>
        <button class="btn primary" id="btn-search">Search</button>
        <button class="btn ghost" id="btn-reset">Reset</button>
      </div>
      <div class="addrow">
        <button class="btn" data-inert="Add Motor Policy">Add Motor Policy</button>
        <button class="btn" data-inert="Add Travel Policy">Add Travel Policy</button>
        <button class="btn" data-inert="Add Health Policy">Add Health Policy</button>
        <button class="btn" data-inert="Add Life Policy">Add Life Policy</button>
        <button class="btn" data-inert="Add SME Policy">Add SME Policy</button>
        <button class="btn" data-inert="Add Other">Add Other</button>
      </div>
    </div>
  </div>`;
}

function quickHTML() {
  if (state.tab !== 'pivc') return '';
  const c = quickCounts();
  const chip = (k, label, n) => `<button class="chip ${state.quick === k ? 'on' : ''}" data-quick="${k}">${label}<span class="n">${n}</span></button>`;
  return `<div class="chips mt10">
    ${chip('all', 'All PIVC', c.all)}
    ${chip('sent', 'Link sent', c.sent)}
    ${chip('review', 'Under review', c.review)}
    ${chip('verified', 'Verified', c.verified)}
    ${chip('notverified', 'Not verified', c.notverified)}
    ${chip('noncontact', 'Non contactable', c.noncontact)}
  </div>`;
}

function tableHTML() {
  const rows = visibleRows();
  const canDl = role().rights.download;
  const head =
    state.tab === 'pivc'
      ? `<tr>
          <th style="width:62px">Action</th>
          <th>Policy no</th>
          <th>Customer</th>
          <th>Company</th>
          <th>Product</th>
          <th>Verifier</th>
          <th>WC status</th>
          <th>PIVC status</th>
          <th>PIVC remark</th>
          <th>Method</th>
          <th>Allocated to</th>
        </tr>`
      : `<tr>
          <th style="width:62px">Action</th>
          <th>Policy no</th>
          <th>Customer</th>
          <th>Company</th>
          <th>Product</th>
          <th>Verifier</th>
          <th>WC status</th>
          <th>WC remark</th>
          <th>Waiver status</th>
          <th>Method</th>
          <th>Allocated to</th>
        </tr>`;

  const body = rows
    .map((t) => {
      const base = `<td><div class="rowacts">
          <button class="icon-btn" data-open="${esc(t.id)}" title="Open case">${ICON.eye}</button>
          ${canDl ? `<button class="icon-btn" data-dl="${esc(t.id)}" title="Download case">${ICON.dl}</button>` : ''}
        </div></td>
        <td class="mono">${esc(t.policyNo)}<div class="sub mono">${esc(t.id)}</div></td>
        <td><span class="cust">${esc(t.customer)}</span><div class="sub">${esc(t.region)}</div></td>
        <td>${esc(t.company)}</td>
        <td>${esc(t.product)}<div class="sub">${esc(t.subProduct)}</div></td>
        <td>${esc(t.verifier)}<div class="sub">${esc(verifierStatus(t))}</div></td>`;
      if (state.tab === 'pivc') {
        return `<tr data-row="${esc(t.id)}">${base}
          <td>${pill(t.wcStatus)}</td>
          <td>${pill(t.pivcStatus)}</td>
          <td><span class="linkish" data-open="${esc(t.id)}">View</span></td>
          <td>${esc(t.method)}</td>
          <td>Parul Jain<div class="sub">fixed today</div></td>
        </tr>`;
      }
      return `<tr data-row="${esc(t.id)}">${base}
        <td>${pill(t.wcStatus)}</td>
        <td class="sub" style="max-width:190px">${esc(t.wcRemark)}</td>
        <td>${esc(t.waiver)}</td>
        <td>${esc(t.method)}</td>
        <td>Parul Jain<div class="sub">fixed today</div></td>
      </tr>`;
    })
    .join('');

  return `
  <div class="card">
    <div class="card-head">
      <div class="card-title">All Policies</div>
      <span class="muted tiny">Showing ${rows.length} of ${state.tab === 'pivc' ? pivcTickets().length : scoped().length}</span>
      <span class="spacer"></span>
      <button class="btn small ghost" data-inert="Download CSV">${ICON.dl} Download CSV</button>
    </div>
    ${rows.length ? `<div class="tablewrap"><table class="grid"><thead>${head}</thead><tbody>${body}</tbody></table></div>`
      : `<div class="empty">No cases match these filters.</div>`}
  </div>`;
}

function allocationNoteHTML() {
  if (state.tab !== 'pivc') return '';
  return `<div class="note mt10">
    <span class="x">!</span>
    <div><b>Allocation is not live yet.</b> Every case today goes to <b>Parul Jain</b>. <b>Shipra Dubey</b> is active with nothing allocated.
    Dynamic allocation (round robin, by region, by load) is coming in Phase 2 and is not built in this prototype.</div>
  </div>`;
}

/* ---------- detail view ---------- */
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
      <button class="backbtn" id="btn-back">${ICON.back} Back to ${state.tab === 'pivc' ? 'PIVC' : 'WC'} tickets</button>
      <div class="dname">${esc(t.customer)} ${t.hasPivc ? pill(t.pivcStatus) : pill(t.wcStatus)}</div>
      <div class="dmeta">
        <span class="mono">${esc(t.id)}</span><span class="sep">·</span>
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
        ${rolebarHTML()}
        ${
          detail
            ? detailHTML(detail)
            : `${filtersHTML()}
               ${quickHTML()}
               ${allocationNoteHTML()}
               <div class="mt10">${tableHTML()}</div>`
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
  if (sw) sw.onchange = (e) => { state.role = e.target.value; state.view = 'list'; state.id = null; render(); };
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
  const el = e.target.closest('[data-tab],[data-open],[data-dl],[data-quick],[data-inert],#btn-search,#btn-reset,#btn-back,#btn-resend,#btn-resend-top,#btn-remark,#modal-send,#modal-cancel,#modal-x,#overlay,#btn-resetdata');
  if (!el) return;

  if (el.dataset.tab) { state.tab = el.dataset.tab; state.view = 'list'; state.id = null; state.quick = 'all'; render(); return; }
  if (el.dataset.open) { state.view = 'detail'; state.id = el.dataset.open; render(); window.scrollTo(0, 0); return; }
  if (el.dataset.dl) { toast('Sample: the case PDF would download here.'); return; }
  if (el.dataset.quick) { state.quick = el.dataset.quick; render(); return; }
  if (el.dataset.inert) { toast(`"${el.dataset.inert}" is part of the dashboard shell, not built in this prototype.`); return; }
  if (el.id === 'btn-search') { state.q = document.getElementById('f-q').value; render(); return; }
  if (el.id === 'btn-reset') {
    state.q = ''; state.quick = 'all';
    state.f = { filterOn: 'entry', from: '', to: '', product: 'all', company: 'all', region: 'all' };
    render(); return;
  }
  if (el.id === 'btn-resetdata') { resetData(); return; }
  if (el.id === 'btn-back') { state.view = 'list'; state.id = null; render(); window.scrollTo(0, 0); return; }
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
  if (id === 'f-filterOn') state.f.filterOn = e.target.value;
  if (id === 'f-from') state.f.from = e.target.value;
  if (id === 'f-to') state.f.to = e.target.value;
  if (id === 'f-product') state.f.product = e.target.value;
  if (id === 'f-company') state.f.company = e.target.value;
  if (id === 'f-region') state.f.region = e.target.value;
  if (id === 'f-q') state.q = e.target.value;
  render();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'f-q') { state.q = e.target.value; render(); }
  if (e.key === 'Escape' && state.resendOpen) { state.resendOpen = false; render(); }
});

render();
