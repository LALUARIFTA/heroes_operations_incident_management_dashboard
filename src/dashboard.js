import '@fontsource-variable/inter';
import Chart from 'chart.js/auto';
import { getDefaultState } from './data/demo.js';
import './styles/dashboard.css';

const STORAGE_KEY = `heroes-ops-dashboard:${window.location.pathname}`;

const HUMAN_AVATARS = {
  Maya: { initials: 'MY', bg: '#4F46E5' },
  Daniel: { initials: 'DN', bg: '#0891B2' },
  Sarah: { initials: 'SR', bg: '#D97706' },
  Ben: { initials: 'BN', bg: '#059669' },
  Grace: { initials: 'GR', bg: '#7C3AED' },
  Claire: { initials: 'CL', bg: '#E11D48' },
  Marcus: { initials: 'MC', bg: '#4338CA' },
  Elena: { initials: 'EL', bg: '#4F46E5' }
};

const AGENT_BADGES = {
  Atlas: { color: '#4F46E5', label: 'AT' },
  Mia: { color: '#7C3AED', label: 'MI' },
  Ledger: { color: '#D97706', label: 'LG' },
  Nova: { color: '#0891B2', label: 'NV' },
  Sentinel: { color: '#059669', label: 'SN' },
  Pulse: { color: '#E11D48', label: 'PL' }
};

function renderOwnerPair(human, agent) {
  const h = HUMAN_AVATARS[human] || { initials: (human || 'U').slice(0, 2).toUpperCase(), bg: '#4F46E5' };
  const a = AGENT_BADGES[agent] || { color: '#7C3AED', label: (agent || 'AI').slice(0, 2).toUpperCase() };
  return `
    <div class="flex items-center gap-2.5">
      <div class="flex items-center -space-x-1.5 shrink-0">
        <span aria-hidden="true" class="flex size-6 items-center justify-center rounded-full text-[9.5px] font-bold text-white ring-2 ring-white" style="background:${h.bg}">${escapeHtml(h.initials)}</span>
        <span class="w-6 h-6 rounded-full flex items-center justify-center text-[9.5px] font-bold text-white ring-2 ring-white" style="background:${a.color}" title="Heroes AI Agent: ${escapeHtml(agent)}">
          ${escapeHtml(a.label)}
        </span>
      </div>
      <span class="text-[12.5px] text-slate-700 font-medium whitespace-nowrap">${escapeHtml(human)} and ${escapeHtml(agent)}</span>
    </div>
  `;
}

let appState = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.incidents)) return parsed;
    }
  } catch (e) {
    console.warn('Resetting corrupted state:', e);
  }
  return getDefaultState();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch (e) {
    console.error('Failed to persist state:', e);
  }
  renderSidebar();
}

/* =========================================================================
   3. UI STATE & CHART REGISTRY
   ========================================================================= */
const uiState = {
  currentView: 'incidents',
  // Incidents specific state
  incTab: 'All', // Open | Monitoring | Resolved | All
  incSearch: '',
  incSeverity: 'All',
  incWeekFilter: null,
  incChartRange: 8, // 4 | 8 | 12
  incHiddenSeries: { High: false, Medium: false, Low: false },
  incSort: { key: 'id', dir: 'desc' },
  incPage: 1,
  incPerPage: 10,
  incSelected: new Set(),
  // Home chart range
  homeRange: '30D',
  // Generic table states per secondary view
  tables: {}
};

function getTableState(viewKey) {
  if (!uiState.tables[viewKey]) {
    uiState.tables[viewKey] = { search: '', filter: 'All', sortKey: 'id', sortDir: 'asc', page: 1, perPage: 6, selected: new Set() };
  }
  return uiState.tables[viewKey];
}

const activeCharts = {};
function destroyCharts() {
  Object.keys(activeCharts).forEach(k => {
    if (activeCharts[k]) {
      activeCharts[k].destroy();
      delete activeCharts[k];
    }
  });
}

/* =========================================================================
   4. SIDEBAR NAVIGATION (11 VIEWS)
   ========================================================================= */
const NAV_ITEMS_MAIN = [
  { id: 'home', label: 'Home', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5.5v-6.5h-5V21H4a1 1 0 01-1-1v-9.5z"/>' },
  { id: 'approvals', label: 'Approvals', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>', badgeType: 'approvals' },
  { id: 'incidents', label: 'Incidents', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"/>', badgeType: 'incidents' },
  { id: 'tasks', label: 'Tasks', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/>' },
  { id: 'agents', label: 'Agents', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"/>' },
  { id: 'operations', label: 'Operations', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9"/>' },
  { id: 'insights', label: 'Insights', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 18v-5.25m0 0a6.01 6.01 0 001.5-.189m-1.5.189a6.01 6.01 0 01-1.5-.189m3.75 7.478a12.06 12.06 0 01-4.5 0m3.75 2.383a14.406 14.406 0 01-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 10-7.517 0c.85.493 1.509 1.333 1.509 2.316V18"/>' },
  { id: 'workflows', label: 'Workflows', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"/>' },
  { id: 'control', label: 'Control', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"/>' }
];

const NAV_ITEMS_BOTTOM = [
  { id: 'help', label: 'Help', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z"/>' },
  { id: 'settings', label: 'Settings', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><circle cx="12" cy="12" r="3"/>' }
];

function renderSidebar() {
  const openIncidentsCount = appState.incidents.filter(i => i.status === 'Open').length;
  const pendingApprovalsCount = appState.approvals.filter(a => a.status === 'Pending').length;

  const buildItem = (item) => {
    const isActive = uiState.currentView === item.id;
    let badgeHtml = '';
    if (item.badgeType === 'approvals' && pendingApprovalsCount > 0) {
      badgeHtml = `<span class="absolute top-1 right-2.5 md:right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#4F46E5] text-white text-[9.5px] font-bold flex items-center justify-center tabular-nums ring-2 ring-white">${pendingApprovalsCount}</span>`;
    } else if (item.badgeType === 'incidents' && openIncidentsCount > 0) {
      badgeHtml = `<span class="absolute top-1 right-2.5 md:right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[9.5px] font-bold flex items-center justify-center tabular-nums ring-2 ring-white">${openIncidentsCount}</span>`;
    }

    return `
      <button onclick="heroesDashboard.navigate('${item.id}')" class="nav-btn relative flex flex-row md:flex-col items-center md:justify-center gap-3 md:gap-1 w-full py-2 md:py-2 px-3 md:px-1 rounded-xl text-slate-500 ${isActive ? 'active font-semibold' : 'font-medium'} focus:outline-none">
        <svg class="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24">${item.icon}</svg>
        <span class="text-[12.5px] md:text-[10.5px] leading-tight tracking-[-0.01em]">${item.label}</span>
        ${badgeHtml}
      </button>
    `;
  };

  document.getElementById('sidebar-nav-main').innerHTML = NAV_ITEMS_MAIN.map(buildItem).join('');
  document.getElementById('sidebar-nav-bottom').innerHTML = NAV_ITEMS_BOTTOM.map(buildItem).join('');
}

function navigate(viewId) {
  uiState.currentView = viewId;
  toggleMobileSidebar(false);
  closeAllPopovers();
  renderSidebar();
  renderCurrentView();
  document.getElementById('main-workspace').scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleMobileSidebar(open) {
  const sb = document.getElementById('sidebar');
  const bd = document.getElementById('mobile-backdrop');
  if (open) {
    sb.classList.remove('-translate-x-full');
    bd.classList.remove('hidden');
  } else {
    sb.classList.add('-translate-x-full');
    bd.classList.add('hidden');
  }
}

/* =========================================================================
   5. POPOVERS, WORKSPACE SWITCHER, NOTIFICATIONS & TOASTS
   ========================================================================= */
function togglePopover(id) {
  const target = document.getElementById(id);
  const isHidden = target.classList.contains('hidden');
  closeAllPopovers();
  if (isHidden) {
    target.classList.remove('hidden');
    if (id === 'notif-popover') renderNotifications();
  }
}

function closeAllPopovers() {
  ['org-popover', 'notif-popover', 'profile-popover'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('#org-dropdown-container') && !e.target.closest('[aria-label="Notifications"]') && !e.target.closest('#notif-popover') && !e.target.closest('[aria-label="Profile menu"]') && !e.target.closest('#profile-popover')) {
    closeAllPopovers();
  }
});

function switchWorkspace(name, tier) {
  appState.workspace = { name, tier };
  saveState();
  document.getElementById('current-org-name').textContent = name;
  document.getElementById('current-org-tier').textContent = tier;
  ['retail', 'logistics', 'cloud'].forEach(k => document.getElementById('ws-check-' + k).classList.add('hidden'));
  if (name.includes('Retail')) document.getElementById('ws-check-retail').classList.remove('hidden');
  if (name.includes('Logistics')) document.getElementById('ws-check-logistics').classList.remove('hidden');
  if (name.includes('Cloud')) document.getElementById('ws-check-cloud').classList.remove('hidden');
  closeAllPopovers();
  showToast(`Switched workspace to ${name} · ${tier}`, 'info');
}

function renderNotifications() {
  const list = document.getElementById('notif-list');
  const unreadCount = appState.notifications.filter(n => n.unread).length;
  document.getElementById('notif-unread-dot').classList.toggle('hidden', unreadCount === 0);

  list.innerHTML = appState.notifications.map(n => `
    <button onclick="heroesDashboard.clickNotification('${n.id}','${n.target}')" class="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-2.5 ${n.unread ? 'bg-brand-50/40' : ''}">
      <span class="mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.unread ? 'bg-brand-600' : 'bg-slate-200'}"></span>
      <div class="min-w-0 flex-1">
        <div class="text-[12.5px] font-medium text-slate-800 leading-snug">${n.title}</div>
        <div class="text-[11px] text-slate-400 mt-0.5">${n.time}</div>
      </div>
    </button>
  `).join('');
}

function clickNotification(id, target) {
  const n = appState.notifications.find(x => x.id === id);
  if (n) n.unread = false;
  saveState();
  renderNotifications();
  navigate(target);
}

function markAllNotificationsRead() {
  appState.notifications.forEach(n => n.unread = false);
  saveState();
  renderNotifications();
  showToast('All notifications marked as read', 'success');
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  const colors = {
    success: 'bg-slate-900 text-white border-slate-800',
    info: 'bg-brand-600 text-white border-brand-700',
    warning: 'bg-amber-600 text-white border-amber-700',
    error: 'bg-rose-600 text-white border-rose-700'
  };
  const el = document.createElement('div');
  el.className = `pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border shadow-lg text-[12.5px] font-medium animate-modal ${colors[type] || colors.success}`;
  el.innerHTML = `
    <span class="w-1.5 h-1.5 rounded-full bg-white/80 shrink-0"></span>
    <span>${message}</span>
  `;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 2800);
}

/* =========================================================================
   6. COUNT-UP ANIMATION HELPER
   ========================================================================= */
function animateCountUp(el, targetValue) {
  if (!el) return;
  const start = 0;
  const duration = 380;
  const startTime = performance.now();
  function step(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(start + (targetValue - start) * eased);
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

/* =========================================================================
   7. SEMANTIC PILL BADGES & SEVERITY ICONS
   ========================================================================= */
function renderSeverityPill(sev, onclickAttr = '') {
  const map = {
    High: { bg: '#FEF2F2', text: '#DC2626', dot: '#DC2626' },
    Medium: { bg: '#FFFBEB', text: '#D97706', dot: '#D97706' },
    Low: { bg: '#EEF2FF', text: '#4F46E5', dot: '#4F46E5' }
  };
  const s = map[sev] || map.Low;
  return `
    <span ${onclickAttr} title="Click to cycle severity" class="pill-clickable inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium cursor-pointer select-none" style="background:${s.bg};color:${s.text}">
      <span class="w-1.5 h-1.5 rounded-full" style="background:${s.dot}"></span>
      ${sev}
    </span>
  `;
}

function renderStatusPill(status, onclickAttr = '') {
  const map = {
    Open: { bg: '#FFF1F2', text: '#E11D48', dot: '#E11D48' },
    Monitoring: { bg: '#ECFEFF', text: '#0891B2', dot: '#0891B2' },
    Resolved: { bg: '#ECFDF5', text: '#059669', dot: '#059669' },
    Pending: { bg: '#FFFBEB', text: '#D97706', dot: '#D97706' },
    Approved: { bg: '#ECFDF5', text: '#059669', dot: '#059669' },
    Rejected: { bg: '#FFF1F2', text: '#E11D48', dot: '#E11D48' },
    Active: { bg: '#ECFDF5', text: '#059669', dot: '#059669' },
    Paused: { bg: '#F1F5F9', text: '#64748B', dot: '#94A3B8' },
    Healthy: { bg: '#ECFDF5', text: '#059669', dot: '#059669' },
    Degraded: { bg: '#FFF1F2', text: '#E11D48', dot: '#E11D48' },
    Compliant: { bg: '#ECFDF5', text: '#059669', dot: '#059669' },
    Review: { bg: '#FFFBEB', text: '#D97706', dot: '#D97706' },
    'In Progress': { bg: '#EEF2FF', text: '#4F46E5', dot: '#4F46E5' },
    Todo: { bg: '#F1F5F9', text: '#475569', dot: '#94A3B8' },
    Done: { bg: '#ECFDF5', text: '#059669', dot: '#059669' },
    Revoked: { bg: '#FFF1F2', text: '#E11D48', dot: '#E11D48' }
  };
  const s = map[status] || { bg: '#F1F5F9', text: '#475569', dot: '#94A3B8' };
  return `
    <span ${onclickAttr} title="Click to toggle status" class="pill-clickable inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium cursor-pointer select-none" style="background:${s.bg};color:${s.text}">
      <span class="w-1.5 h-1.5 rounded-full" style="background:${s.dot}"></span>
      ${status}
    </span>
  `;
}

function renderIncidentIconBadge(sev) {
  const map = {
    High: { bg: '#FEF2F2', stroke: '#DC2626' },
    Medium: { bg: '#FFFBEB', stroke: '#D97706' },
    Low: { bg: '#F1F5F9', stroke: '#64748B' }
  };
  const c = map[sev] || map.Low;
  return `
    <span class="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style="background:${c.bg}">
      <svg class="w-3.5 h-3.5" fill="none" stroke="${c.stroke}" stroke-width="2" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"/>
      </svg>
    </span>
  `;
}

/* =========================================================================
   8. VIEW ROUTER
   ========================================================================= */
function renderCurrentView() {
  destroyCharts();
  const container = document.getElementById('view-container');
  const v = uiState.currentView;

  if (v === 'incidents') renderIncidentsView(container);
  else if (v === 'home') renderHomeView(container);
  else if (v === 'approvals') renderApprovalsView(container);
  else if (v === 'tasks') renderTasksView(container);
  else if (v === 'agents') renderAgentsView(container);
  else if (v === 'operations') renderOperationsView(container);
  else if (v === 'insights') renderInsightsView(container);
  else if (v === 'workflows') renderWorkflowsView(container);
  else if (v === 'control') renderControlView(container);
  else if (v === 'help') renderHelpView(container);
  else if (v === 'settings') renderSettingsView(container);
}

/* =========================================================================
   9. INCIDENTS VIEW
   ========================================================================= */
function renderIncidentsView(container) {
  const all = appState.incidents;
  const openList = all.filter(i => i.status === 'Open');
  const monList = all.filter(i => i.status === 'Monitoring');
  const resList = all.filter(i => i.status === 'Resolved');

  const openHighCount = openList.filter(i => i.severity === 'High').length;
  const openSub = openList.length === 2 && openHighCount === 2
    ? 'both High · both have an owner'
    : `${openHighCount} High · ${openList.length} assigned`;

  const monSub = monList.length > 0
    ? 'agents watching, no action needed'
    : 'all clear · no active watches';

  container.innerHTML = `
    <div class="animate-view space-y-5">
      <!-- Header Row -->
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div class="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-1">WORK</div>
          <h1 class="text-[26px] leading-tight font-semibold text-slate-900 tracking-tight">Incidents</h1>
        </div>
        <button onclick="heroesDashboard.openIncidentModal()" class="inline-flex items-center justify-center gap-1.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white rounded-lg px-4 py-2 text-[13px] font-medium shadow-sm transition-all duration-150 hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-brand-500/30 self-start sm:self-auto">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          Declare an incident
        </button>
      </div>

      <!-- 4-Card KPI & Stacked Bar Chart Row -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <!-- Card 1: Open now -->
        <div onclick="heroesDashboard.setIncTab('Open')" class="kpi-card stagger-item cursor-pointer bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between min-h-[118px]" style="animation-delay:0ms">
          <div class="text-[12px] font-medium text-slate-500">Open now</div>
          <div id="kpi-open-num" class="text-3xl font-semibold text-amber-800 tabular-nums tracking-tight my-1">${openList.length}</div>
          <div class="text-[11.5px] text-slate-400 truncate">${openSub}</div>
        </div>

        <!-- Card 2: Monitoring -->
        <div onclick="heroesDashboard.setIncTab('Monitoring')" class="kpi-card stagger-item cursor-pointer bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between min-h-[118px]" style="animation-delay:40ms">
          <div class="text-[12px] font-medium text-slate-500">Monitoring</div>
          <div id="kpi-mon-num" class="text-3xl font-semibold text-slate-900 tabular-nums tracking-tight my-1">${monList.length}</div>
          <div class="text-[11.5px] text-slate-400 truncate">${monSub}</div>
        </div>

        <!-- Card 3: Time to resolve -->
        <div class="kpi-card stagger-item bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between min-h-[118px]" style="animation-delay:80ms">
          <div class="text-[12px] font-medium text-slate-500">Time to resolve</div>
          <div class="text-3xl font-semibold text-slate-900 tabular-nums tracking-tight my-1">3h 10m</div>
          <div class="text-[11.5px] text-slate-400">median, last 30 days</div>
        </div>

        <!-- Card 4: Per week · 8 weeks Stacked Bar Chart -->
        <div class="kpi-card stagger-item bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between min-h-[118px]" style="animation-delay:120ms">
          <div class="flex items-center justify-between gap-2 mb-1.5">
            <div class="flex items-center gap-1 text-[12px] font-semibold text-slate-800">
              <span>Per week ·</span>
              <select id="inc-chart-range" onchange="heroesDashboard.changeIncChartRange(this.value)" class="text-[12px] font-medium text-slate-500 bg-transparent hover:text-slate-800 focus:outline-none cursor-pointer">
                <option value="4" ${uiState.incChartRange == 4 ? 'selected' : ''}>4 weeks</option>
                <option value="8" ${uiState.incChartRange == 8 ? 'selected' : ''}>8 weeks</option>
                <option value="12" ${uiState.incChartRange == 12 ? 'selected' : ''}>12 weeks</option>
              </select>
            </div>
            <div class="flex items-center gap-2 text-[10.5px] font-medium">
              <button onclick="heroesDashboard.toggleIncSeries('High')" class="flex items-center gap-1 transition-opacity ${uiState.incHiddenSeries.High ? 'opacity-35 line-through' : 'text-slate-500 hover:text-slate-800'}">
                <span class="w-1.5 h-1.5 rounded-full bg-[#EA580C]"></span>High
              </button>
              <button onclick="heroesDashboard.toggleIncSeries('Medium')" class="flex items-center gap-1 transition-opacity ${uiState.incHiddenSeries.Medium ? 'opacity-35 line-through' : 'text-slate-500 hover:text-slate-800'}">
                <span class="w-1.5 h-1.5 rounded-full bg-[#F59E0B]"></span>Medium
              </button>
              <button onclick="heroesDashboard.toggleIncSeries('Low')" class="flex items-center gap-1 transition-opacity ${uiState.incHiddenSeries.Low ? 'opacity-35 line-through' : 'text-slate-500 hover:text-slate-800'}">
                <span class="w-1.5 h-1.5 rounded-full bg-[#CBD5E1]"></span>Low
              </button>
            </div>
          </div>
          <div class="relative h-[68px] w-full">
            <canvas id="incidents-weekly-chart"></canvas>
          </div>
        </div>
      </div>

      <!-- Filter Tabs & Controls Bar -->
      <div class="bg-white rounded-xl border border-slate-200/80 shadow-card overflow-hidden">
        <div class="px-4 pt-3 pb-2.5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <!-- Left Status Tabs -->
          <div class="flex items-center gap-1 overflow-x-auto pb-0.5 lg:pb-0">
            ${renderIncTabBtn('Open', openList.length)}
            ${renderIncTabBtn('Monitoring', monList.length)}
            ${renderIncTabBtn('Resolved', resList.length)}
            ${renderIncTabBtn('All', all.length)}
          </div>

          <!-- Right Search & Severity Filter -->
          <div class="flex flex-wrap items-center gap-2">
            ${uiState.incWeekFilter ? `
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 text-[12px] font-medium border border-brand-200">
                Week: ${uiState.incWeekFilter}
                <button onclick="heroesDashboard.clearIncWeekFilter()" class="hover:text-brand-900 font-bold">&times;</button>
              </span>
            ` : ''}

            <div class="relative flex-1 sm:flex-initial">
              <svg class="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"/></svg>
              <input
                id="inc-search-input"
                type="text"
                aria-label="Search incidents"
                value="${escapeHtml(uiState.incSearch)}"
                oninput="heroesDashboard.onIncSearch(this.value)"
                placeholder="Search incidents"
                class="w-full sm:w-56 h-8 pl-8 pr-3 rounded-lg bg-slate-50 border border-slate-200/90 text-[12.5px] text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 transition-all"
              />
            </div>

            <div class="relative">
              <select aria-label="Incident severity" onchange="heroesDashboard.onIncSeverityFilter(this.value)" class="h-8 pl-3 pr-7 rounded-lg bg-white border border-slate-200/90 text-[12.5px] font-medium text-slate-700 hover:border-slate-300 focus:outline-none focus:border-brand-500 cursor-pointer appearance-none">
                <option value="All" ${uiState.incSeverity === 'All' ? 'selected' : ''}>Severity: All</option>
                <option value="High" ${uiState.incSeverity === 'High' ? 'selected' : ''}>Severity: High</option>
                <option value="Medium" ${uiState.incSeverity === 'Medium' ? 'selected' : ''}>Severity: Medium</option>
                <option value="Low" ${uiState.incSeverity === 'Low' ? 'selected' : ''}>Severity: Low</option>
              </select>
              <svg class="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>
            </div>
          </div>
        </div>

        <!-- Bulk Actions Bar (Slides in when 1+ rows selected) -->
        <div id="inc-bulk-bar" class="${uiState.incSelected.size > 0 ? 'flex' : 'hidden'} items-center justify-between px-4 py-2 bg-brand-50 border-b border-brand-100 text-[12.5px]">
          <div class="font-medium text-brand-800">
            <span class="tabular-nums font-semibold">${uiState.incSelected.size}</span> incident(s) selected
          </div>
          <div class="flex items-center gap-2">
            <button onclick="heroesDashboard.bulkUpdateIncidents('Monitoring')" class="px-2.5 py-1 rounded-md bg-white border border-brand-200 text-brand-700 hover:bg-brand-100/60 font-medium text-[12px] transition-colors">Set Monitoring</button>
            <button onclick="heroesDashboard.bulkUpdateIncidents('Resolved')" class="px-2.5 py-1 rounded-md bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 font-medium text-[12px] transition-colors">Set Resolved</button>
            <button onclick="heroesDashboard.bulkDeleteIncidents()" class="px-2.5 py-1 rounded-md bg-rose-600 text-white hover:bg-rose-700 font-medium text-[12px] transition-colors">Delete</button>
          </div>
        </div>

        <!-- Incidents Data Table -->
        <div id="inc-table-wrapper" class="overflow-x-auto">
          <!-- Populated by renderIncidentsTable() -->
        </div>
      </div>
    </div>
  `;

  // Animate KPI counts
  animateCountUp(document.getElementById('kpi-open-num'), openList.length);
  animateCountUp(document.getElementById('kpi-mon-num'), monList.length);

  renderIncidentsTable();
  renderIncidentsWeeklyChart();
}

function renderIncTabBtn(tabName, count) {
  const active = uiState.incTab === tabName;
  return `
    <button onclick="heroesDashboard.setIncTab('${tabName}')" class="relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] transition-colors whitespace-nowrap ${active ? 'text-brand-700 font-semibold bg-brand-50/70' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50 font-medium'}">
      <span>${tabName}</span>
      <span class="px-1.5 py-0.2 rounded-md text-[11px] tabular-nums ${active ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-500'}">${count}</span>
    </button>
  `;
}

function getFilteredIncidents() {
  let list = [...appState.incidents];
  if (uiState.incTab !== 'All') list = list.filter(i => i.status === uiState.incTab);
  if (uiState.incSeverity !== 'All') list = list.filter(i => i.severity === uiState.incSeverity);
  if (uiState.incWeekFilter) list = list.filter(i => i.week === uiState.incWeekFilter);
  if (uiState.incSearch.trim()) {
    const q = uiState.incSearch.toLowerCase();
    list = list.filter(i =>
      i.title.toLowerCase().includes(q) ||
      i.id.toLowerCase().includes(q) ||
      i.desc.toLowerCase().includes(q) ||
      i.human.toLowerCase().includes(q) ||
      i.agent.toLowerCase().includes(q) ||
      i.impact.toLowerCase().includes(q)
    );
  }

  const { key, dir } = uiState.incSort;
  const sevOrder = { High: 3, Medium: 2, Low: 1 };
  const statOrder = { Open: 3, Monitoring: 2, Resolved: 1 };

  list.sort((a, b) => {
    let va = a[key], vb = b[key];
    if (key === 'severity') { va = sevOrder[va] || 0; vb = sevOrder[vb] || 0; }
    else if (key === 'status') { va = statOrder[va] || 0; vb = statOrder[vb] || 0; }
    else { va = String(va || '').toLowerCase(); vb = String(vb || '').toLowerCase(); }
    if (va < vb) return dir === 'asc' ? -1 : 1;
    if (va > vb) return dir === 'asc' ? 1 : -1;
    return 0;
  });
  return list;
}

function renderIncidentsTable() {
  const wrapper = document.getElementById('inc-table-wrapper');
  if (!wrapper) return;

  const filtered = getFilteredIncidents();
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / uiState.incPerPage));
  if (uiState.incPage > totalPages) uiState.incPage = totalPages;

  const startIdx = (uiState.incPage - 1) * uiState.incPerPage;
  const pageItems = filtered.slice(startIdx, startIdx + uiState.incPerPage);

  const allPageSelected = pageItems.length > 0 && pageItems.every(i => uiState.incSelected.has(i.id));

  const sortIcon = (col) => {
    if (uiState.incSort.key !== col) return '<span class="text-slate-300 ml-1">↕</span>';
    return uiState.incSort.dir === 'asc' ? '<span class="text-brand-600 ml-1">↑</span>' : '<span class="text-brand-600 ml-1">↓</span>';
  };

  if (total === 0) {
    wrapper.innerHTML = `
      <div class="py-14 px-6 text-center">
        <div class="w-11 h-11 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"/></svg>
        </div>
        <div class="text-[14px] font-semibold text-slate-800">No matching incidents</div>
        <div class="text-[12.5px] text-slate-400 mt-1 mb-4">Try adjusting your search query, status tab, or severity filter.</div>
        <button onclick="heroesDashboard.resetIncFilters()" class="px-3.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[12.5px] font-medium transition-colors">Reset Filters</button>
      </div>
    `;
    return;
  }

  wrapper.innerHTML = `
    <table class="w-full text-left border-collapse min-w-[820px]">
      <thead>
        <tr class="border-b border-slate-100 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-slate-400 bg-slate-50/40">
          <th class="py-2.5 pl-4 pr-2 w-10">
            <input type="checkbox" class="custom-check" ${allPageSelected ? 'checked' : ''} onchange="heroesDashboard.toggleSelectAllInc(this.checked)" />
          </th>
          <th onclick="heroesDashboard.sortInc('title')" class="py-2.5 px-3 cursor-pointer hover:text-slate-700 select-none">INCIDENT ${sortIcon('title')}</th>
          <th onclick="heroesDashboard.sortInc('severity')" class="py-2.5 px-3 cursor-pointer hover:text-slate-700 select-none w-28">SEVERITY ${sortIcon('severity')}</th>
          <th onclick="heroesDashboard.sortInc('status')" class="py-2.5 px-3 cursor-pointer hover:text-slate-700 select-none w-32">STATUS ${sortIcon('status')}</th>
          <th class="py-2.5 px-3 w-48">OWNERS</th>
          <th onclick="heroesDashboard.sortInc('impact')" class="py-2.5 px-3 cursor-pointer hover:text-slate-700 select-none">IMPACT ${sortIcon('impact')}</th>
          <th onclick="heroesDashboard.sortInc('started')" class="py-2.5 pl-3 pr-4 cursor-pointer hover:text-slate-700 select-none text-right w-40">STARTED ${sortIcon('started')}</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-slate-100">
        ${pageItems.map(item => `
          <tr onclick="heroesDashboard.openIncidentDrawer('${item.id}')" class="data-row cursor-pointer group">
            <td class="py-3 pl-4 pr-2" onclick="event.stopPropagation()">
              <input type="checkbox" class="custom-check" ${uiState.incSelected.has(item.id) ? 'checked' : ''} onchange="heroesDashboard.toggleSelectInc('${item.id}', this.checked)" />
            </td>
            <td class="py-3 px-3">
              <div class="flex items-center gap-3">
                ${renderIncidentIconBadge(item.severity)}
                <div class="min-w-0">
                  <div class="flex items-center gap-2">
                    <span class="text-[13px] font-semibold text-slate-900 truncate">${escapeHtml(item.title)}</span>
                    <span class="text-[11.5px] font-medium text-slate-400 tabular-nums shrink-0">${item.id}</span>
                  </div>
                  <div class="text-[12px] text-slate-400 truncate mt-0.5">${escapeHtml(item.desc)}</div>
                </div>
              </div>
            </td>
            <td class="py-3 px-3" onclick="event.stopPropagation()">
              ${renderSeverityPill(item.severity, `onclick="heroesDashboard.cycleIncidentSeverity('${item.id}')"`)}
            </td>
            <td class="py-3 px-3" onclick="event.stopPropagation()">
              ${renderStatusPill(item.status, `onclick="heroesDashboard.cycleIncidentStatus('${item.id}')"`)}
            </td>
            <td class="py-3 px-3">
              ${renderOwnerPair(item.human, item.agent)}
            </td>
            <td class="py-3 px-3 text-[12.5px] text-slate-600 tabular-nums">
              ${escapeHtml(item.impact)}
            </td>
            <td class="py-3 pl-3 pr-4 text-right">
              <div class="flex items-center justify-end gap-2">
                <div class="row-actions flex items-center gap-1" onclick="event.stopPropagation()">
                  <button onclick="heroesDashboard.openIncidentModal('${item.id}')" title="Edit" class="p-1 rounded-md text-slate-400 hover:text-brand-600 hover:bg-brand-50">
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/></svg>
                  </button>
                  <button onclick="heroesDashboard.confirmDeleteIncident('${item.id}')" title="Delete" class="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50">
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>
                  </button>
                </div>
                <span class="text-[12px] text-slate-400 tabular-nums whitespace-nowrap">${escapeHtml(item.started)}</span>
                <svg class="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 transition-colors shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg>
              </div>
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <!-- Pagination Footer -->
    <div class="px-4 py-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-slate-500 bg-white">
      <div class="flex items-center gap-3">
        <span class="tabular-nums">Showing <strong class="text-slate-700">${startIdx + 1}–${Math.min(startIdx + uiState.incPerPage, total)}</strong> of <strong class="text-slate-700">${total}</strong></span>
        <select onchange="heroesDashboard.changeIncPerPage(this.value)" class="h-7 px-2 rounded-md border border-slate-200 bg-slate-50 text-[11.5px] text-slate-600 focus:outline-none">
          <option value="5" ${uiState.incPerPage === 5 ? 'selected' : ''}>5 / page</option>
          <option value="10" ${uiState.incPerPage === 10 ? 'selected' : ''}>10 / page</option>
          <option value="18" ${uiState.incPerPage === 18 ? 'selected' : ''}>18 / page</option>
        </select>
      </div>
      <div class="flex items-center gap-1">
        <button onclick="heroesDashboard.goIncPage(${uiState.incPage - 1})" ${uiState.incPage <= 1 ? 'disabled' : ''} class="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium">Previous</button>
        ${Array.from({ length: totalPages }, (_, idx) => idx + 1).map(p => `
          <button onclick="heroesDashboard.goIncPage(${p})" class="w-7 h-7 rounded-md font-medium tabular-nums ${p === uiState.incPage ? 'bg-brand-600 text-white' : 'hover:bg-slate-100 text-slate-600'}">${p}</button>
        `).join('')}
        <button onclick="heroesDashboard.goIncPage(${uiState.incPage + 1})" ${uiState.incPage >= totalPages ? 'disabled' : ''} class="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium">Next</button>
      </div>
    </div>
  `;
}

function renderIncidentsWeeklyChart() {
  const ctx = document.getElementById('incidents-weekly-chart');
  if (!ctx) return;
  if (activeCharts.incWeekly) activeCharts.incWeekly.destroy();

  const count = Number(uiState.incChartRange) || 8;
  const allWeeks = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8', 'W9', 'W10', 'W11', 'W12'];
  const labels = count === 4 ? allWeeks.slice(4, 8) : count === 8 ? allWeeks.slice(0, 8) : allWeeks;

  // Aggregate real counts from appState.incidents + realistic baseline for older weeks
  const baseLow = [2, 1, 2, 2, 1, 2, 1, 2, 1, 2, 1, 2];
  const baseMed = [2, 2, 1, 1, 1, 2, 1, 2, 2, 1, 2, 1];
  const baseHigh = [1, 1, 1, 1, 0, 1, 1, 2, 1, 0, 1, 1];

  const lowData = [], medData = [], highData = [];
  labels.forEach((w, idx) => {
    const inWeek = appState.incidents.filter(i => i.week === w);
    const hC = inWeek.filter(i => i.severity === 'High').length;
    const mC = inWeek.filter(i => i.severity === 'Medium').length;
    const lC = inWeek.filter(i => i.severity === 'Low').length;
    highData.push(hC > 0 ? hC : baseHigh[idx % 12]);
    medData.push(mC > 0 ? mC : baseMed[idx % 12]);
    lowData.push(lC > 0 ? lC : baseLow[idx % 12]);
  });

  activeCharts.incWeekly = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Low',
          data: lowData,
          backgroundColor: '#CBD5E1',
          borderColor: '#FFFFFF',
          borderWidth: 1.5,
          borderRadius: 3,
          borderSkipped: false,
          hidden: uiState.incHiddenSeries.Low,
          barPercentage: 0.82,
          categoryPercentage: 0.86
        },
        {
          label: 'Medium',
          data: medData,
          backgroundColor: '#F59E0B',
          borderColor: '#FFFFFF',
          borderWidth: 1.5,
          borderRadius: 3,
          borderSkipped: false,
          hidden: uiState.incHiddenSeries.Medium,
          barPercentage: 0.82,
          categoryPercentage: 0.86
        },
        {
          label: 'High',
          data: highData,
          backgroundColor: '#EA580C',
          borderColor: '#FFFFFF',
          borderWidth: 1.5,
          borderRadius: 3,
          borderSkipped: false,
          hidden: uiState.incHiddenSeries.High,
          barPercentage: 0.82,
          categoryPercentage: 0.86
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      onClick: (evt, elements) => {
        if (elements.length > 0) {
          const w = labels[elements[0].index];
          uiState.incWeekFilter = uiState.incWeekFilter === w ? null : w;
          uiState.incPage = 1;
          renderCurrentView();
          showToast(uiState.incWeekFilter ? `Filtered table to week ${w}` : 'Cleared week filter', 'info');
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0F172A',
          titleFont: { family: 'Inter', size: 11, weight: '600' },
          bodyFont: { family: 'Inter', size: 11 },
          padding: 8,
          cornerRadius: 8,
          callbacks: {
            title: (items) => `Week ${items[0].label} (Click to filter)`,
            label: (ctx) => {
              const total = ctx.chart.data.datasets.reduce((s, d) => s + (d.hidden ? 0 : (d.data[ctx.dataIndex] || 0)), 0);
              const pct = total ? Math.round((ctx.raw / total) * 100) : 0;
              return ` ${ctx.dataset.label}: ${ctx.raw} (${pct}%)`;
            }
          }
        }
      },
      scales: {
        x: { stacked: true, display: false, grid: { display: false } },
        y: { stacked: true, display: false, grid: { display: false }, beginAtZero: true }
      },
      animation: { duration: 420 }
    }
  });
}

// Incidents Interactive Handlers
function setHomeRange(range) { uiState.homeRange = range; renderCurrentView(); }

function setIncTab(tab) { uiState.incTab = tab; uiState.incPage = 1; renderCurrentView(); }
function onIncSearch(val) { uiState.incSearch = val; uiState.incPage = 1; renderIncidentsTable(); }
function onIncSeverityFilter(val) { uiState.incSeverity = val; uiState.incPage = 1; renderIncidentsTable(); }
function clearIncWeekFilter() { uiState.incWeekFilter = null; renderCurrentView(); }
function resetIncFilters() { uiState.incTab = 'All'; uiState.incSearch = ''; uiState.incSeverity = 'All'; uiState.incWeekFilter = null; uiState.incPage = 1; renderCurrentView(); }
function changeIncChartRange(val) { uiState.incChartRange = Number(val); renderIncidentsWeeklyChart(); }
function toggleIncSeries(name) { uiState.incHiddenSeries[name] = !uiState.incHiddenSeries[name]; renderCurrentView(); }
function sortInc(key) {
  if (uiState.incSort.key === key) uiState.incSort.dir = uiState.incSort.dir === 'asc' ? 'desc' : 'asc';
  else { uiState.incSort.key = key; uiState.incSort.dir = 'asc'; }
  renderIncidentsTable();
}
function goIncPage(p) { uiState.incPage = p; renderIncidentsTable(); }
function changeIncPerPage(n) { uiState.incPerPage = Number(n); uiState.incPage = 1; renderIncidentsTable(); }

function toggleSelectInc(id, checked) {
  if (checked) uiState.incSelected.add(id);
  else uiState.incSelected.delete(id);
  const bar = document.getElementById('inc-bulk-bar');
  if (bar) {
    bar.classList.toggle('hidden', uiState.incSelected.size === 0);
    bar.classList.toggle('flex', uiState.incSelected.size > 0);
    bar.querySelector('span').textContent = uiState.incSelected.size;
  }
}

function toggleSelectAllInc(checked) {
  const filtered = getFilteredIncidents();
  const startIdx = (uiState.incPage - 1) * uiState.incPerPage;
  const pageItems = filtered.slice(startIdx, startIdx + uiState.incPerPage);
  pageItems.forEach(i => checked ? uiState.incSelected.add(i.id) : uiState.incSelected.delete(i.id));
  renderCurrentView();
}

function bulkUpdateIncidents(newStatus) {
  const count = uiState.incSelected.size;
  appState.incidents.forEach(i => { if (uiState.incSelected.has(i.id)) i.status = newStatus; });
  uiState.incSelected.clear();
  saveState();
  renderCurrentView();
  showToast(`Updated ${count} incident(s) to ${newStatus}`, 'success');
}

function bulkDeleteIncidents() {
  const count = uiState.incSelected.size;
  openConfirmModal('Delete Selected Incidents', `Are you sure you want to permanently delete ${count} selected incident(s)?`, () => {
    appState.incidents = appState.incidents.filter(i => !uiState.incSelected.has(i.id));
    uiState.incSelected.clear();
    saveState();
    renderCurrentView();
    showToast(`Deleted ${count} incident(s)`, 'warning');
  });
}

function cycleIncidentSeverity(id) {
  const order = ['High', 'Medium', 'Low'];
  const item = appState.incidents.find(i => i.id === id);
  if (!item) return;
  item.severity = order[(order.indexOf(item.severity) + 1) % order.length];
  saveState();
  renderCurrentView();
  showToast(`${id} severity changed to ${item.severity}`, 'info');
}

function cycleIncidentStatus(id) {
  const order = ['Open', 'Monitoring', 'Resolved'];
  const item = appState.incidents.find(i => i.id === id);
  if (!item) return;
  item.status = order[(order.indexOf(item.status) + 1) % order.length];
  saveState();
  renderCurrentView();
  showToast(`${id} status changed to ${item.status}`, 'success');
}

function openIncidentDrawer(id) {
  const item = appState.incidents.find(i => i.id === id);
  if (!item) return;
  const panel = document.getElementById('detail-drawer-panel');
  panel.innerHTML = `
    <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        ${renderIncidentIconBadge(item.severity)}
        <div>
          <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">${item.id} · ${item.week}</div>
          <h2 class="text-[15px] font-semibold text-slate-900 leading-tight">${escapeHtml(item.title)}</h2>
        </div>
      </div>
      <button onclick="heroesDashboard.closeDetailDrawer()" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
      </button>
    </div>

    <div class="flex-1 overflow-y-auto p-5 space-y-5">
      <div class="flex items-center gap-2">
        ${renderSeverityPill(item.severity, `onclick="heroesDashboard.cycleIncidentSeverity('${item.id}'); heroesDashboard.openIncidentDrawer('${item.id}')"`)}
        ${renderStatusPill(item.status, `onclick="heroesDashboard.cycleIncidentStatus('${item.id}'); heroesDashboard.openIncidentDrawer('${item.id}')"`)}
        <span class="ml-auto text-[11.5px] text-slate-400">Started ${escapeHtml(item.started)}</span>
      </div>

      <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1.5">
        <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Summary & Impact</div>
        <div class="text-[13px] text-slate-800">${escapeHtml(item.desc)}</div>
        <div class="text-[12.5px] font-medium text-brand-700 pt-1">Impact: ${escapeHtml(item.impact)}</div>
      </div>

      <div>
        <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">Assigned Owners</div>
        <div class="p-3 rounded-xl border border-slate-200/80 flex items-center justify-between">
          ${renderOwnerPair(item.human, item.agent)}
          <span class="text-[11px] px-2 py-0.5 rounded bg-brand-50 text-brand-700 font-medium">AI Co-Pilot Active</span>
        </div>
      </div>

      <div>
        <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5">Activity Timeline</div>
        <div class="space-y-3 border-l-2 border-slate-100 pl-3.5 ml-1.5">
          <div>
            <div class="text-[12.5px] font-medium text-slate-800">${item.agent} AI detected anomaly & attached diagnostics</div>
            <div class="text-[11px] text-slate-400">${item.started} · Automated</div>
          </div>
          <div>
            <div class="text-[12.5px] font-medium text-slate-800">${item.human} acknowledged incident ownership</div>
            <div class="text-[11px] text-slate-400">2 mins after detection</div>
          </div>
          <div>
            <div class="text-[12.5px] font-medium text-slate-800">Current status: ${item.status}</div>
            <div class="text-[11px] text-slate-400">Root cause category: ${item.rootCause || 'Operations'}</div>
          </div>
        </div>
      </div>
    </div>

    <div class="p-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
      <button onclick="heroesDashboard.closeDetailDrawer(); heroesDashboard.confirmDeleteIncident('${item.id}')" class="px-3 py-1.5 rounded-lg text-[12.5px] font-medium text-rose-600 hover:bg-rose-50 transition-colors">Delete</button>
      <div class="flex items-center gap-2">
        <button onclick="heroesDashboard.closeDetailDrawer(); heroesDashboard.openIncidentModal('${item.id}')" class="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[12.5px] font-medium text-slate-700">Edit Incident</button>
        ${item.status !== 'Resolved' ? `<button onclick="heroesDashboard.cycleIncidentStatus('${item.id}'); heroesDashboard.closeDetailDrawer()" class="px-3.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[12.5px] font-medium">Advance Status</button>` : ''}
      </div>
    </div>
  `;
  document.getElementById('detail-drawer-root').classList.remove('hidden');
}

function openIncidentModal(editId = null) {
  const existing = editId ? appState.incidents.find(i => i.id === editId) : null;
  const title = existing ? `Edit ${existing.id}` : 'Declare New Incident';
  const panel = document.getElementById('crud-modal-panel');
  panel.innerHTML = `
    <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
      <h3 class="text-[15px] font-semibold text-slate-900">${title}</h3>
      <button onclick="heroesDashboard.closeCrudModal()" class="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">&times;</button>
    </div>
    <form onsubmit="heroesDashboard.saveIncidentForm(event, '${editId || ''}')" class="p-5 space-y-3.5 overflow-y-auto">
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Incident Title *</label>
        <input name="title" required value="${escapeHtml(existing?.title || '')}" placeholder="e.g., Carrier API latency spike" class="w-full h-9 px-3 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15" />
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Description *</label>
        <input name="desc" required value="${escapeHtml(existing?.desc || '')}" placeholder="Short operational summary" class="w-full h-9 px-3 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:border-brand-500" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-[12px] font-medium text-slate-700 mb-1">Severity</label>
          <select name="severity" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-[13px] bg-white focus:outline-none focus:border-brand-500">
            ${['High', 'Medium', 'Low'].map(s => `<option value="${s}" ${existing?.severity === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-[12px] font-medium text-slate-700 mb-1">Status</label>
          <select name="status" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-[13px] bg-white focus:outline-none focus:border-brand-500">
            ${['Open', 'Monitoring', 'Resolved'].map(s => `<option value="${s}" ${existing?.status === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-[12px] font-medium text-slate-700 mb-1">Human Owner</label>
          <select name="human" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-[13px] bg-white focus:outline-none focus:border-brand-500">
            ${Object.keys(HUMAN_AVATARS).map(h => `<option value="${h}" ${existing?.human === h ? 'selected' : ''}>${h}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-[12px] font-medium text-slate-700 mb-1">AI Agent</label>
          <select name="agent" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-[13px] bg-white focus:outline-none focus:border-brand-500">
            ${Object.keys(AGENT_BADGES).map(a => `<option value="${a}" ${existing?.agent === a ? 'selected' : ''}>${a}</option>`).join('')}
          </select>
        </div>
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Business Impact *</label>
        <input name="impact" required value="${escapeHtml(existing?.impact || '')}" placeholder="e.g., 14 orders delayed · $24k value" class="w-full h-9 px-3 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:border-brand-500" />
      </div>
      <div class="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
        <button type="button" onclick="heroesDashboard.closeCrudModal()" class="px-3.5 py-2 rounded-lg border border-slate-200 text-[12.5px] font-medium text-slate-600 hover:bg-slate-50">Cancel</button>
        <button type="submit" class="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[12.5px] font-medium shadow-sm">${existing ? 'Save Changes' : 'Declare Incident'}</button>
      </div>
    </form>
  `;
  document.getElementById('crud-modal-root').classList.remove('hidden');
}

function saveIncidentForm(e, editId) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const data = {
    title: fd.get('title').trim(),
    desc: fd.get('desc').trim(),
    severity: fd.get('severity'),
    status: fd.get('status'),
    human: fd.get('human'),
    agent: fd.get('agent'),
    impact: fd.get('impact').trim()
  };
  if (editId) {
    const idx = appState.incidents.findIndex(i => i.id === editId);
    if (idx !== -1) appState.incidents[idx] = { ...appState.incidents[idx], ...data };
    showToast(`Updated ${editId}`, 'success');
  } else {
    const nextNum = 210 + appState.incidents.length;
    appState.incidents.unshift({
      id: `INC-${nextNum}`,
      ...data,
      started: 'Just now',
      week: 'W8',
      rootCause: 'Operations'
    });
    showToast(`Declared incident INC-${nextNum}`, 'success');
  }
  saveState();
  closeCrudModal();
  renderCurrentView();
}

function confirmDeleteIncident(id) {
  openConfirmModal('Delete Incident', `Are you sure you want to delete ${id}? This will also update KPIs and weekly charts.`, () => {
    appState.incidents = appState.incidents.filter(i => i.id !== id);
    uiState.incSelected.delete(id);
    saveState();
    renderCurrentView();
    showToast(`Deleted ${id}`, 'warning');
  });
}

/* =========================================================================
   10. SECONDARY VIEWS
   ========================================================================= */

// --- VIEW 1: HOME (Executive Dashboard) ---
function renderHomeView(container) {
  const openInc = appState.incidents.filter(i => i.status === 'Open').length;
  const pendApr = appState.approvals.filter(a => a.status === 'Pending').length;
  const activeAgt = appState.agents.filter(a => a.status === 'Active').length;
  const resolvedTotal = appState.incidents.filter(i => i.status === 'Resolved').length;

  container.innerHTML = `
    <div class="animate-view space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div class="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-1">OVERVIEW</div>
          <h1 class="text-[26px] leading-tight font-semibold text-slate-900 tracking-tight">Executive Command</h1>
        </div>
        <div class="flex items-center gap-2">
          <button onclick="heroesDashboard.navigate('incidents')" class="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[12.5px] font-medium text-slate-700">View Incidents</button>
          <button onclick="heroesDashboard.openIncidentModal()" class="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-[12.5px] font-medium shadow-sm">+ Declare Incident</button>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div onclick="heroesDashboard.navigate('incidents')" class="kpi-card cursor-pointer bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
          <div class="text-[12px] font-medium text-slate-500">Active Incidents</div>
          <div class="text-3xl font-semibold text-amber-800 tabular-nums my-1">${openInc}</div>
          <div class="text-[11.5px] text-slate-400">Requires immediate attention</div>
        </div>
        <div onclick="heroesDashboard.navigate('approvals')" class="kpi-card cursor-pointer bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
          <div class="text-[12px] font-medium text-slate-500">Pending Approvals</div>
          <div class="text-3xl font-semibold text-brand-600 tabular-nums my-1">${pendApr}</div>
          <div class="text-[11.5px] text-slate-400">Awaiting leadership sign-off</div>
        </div>
        <div onclick="heroesDashboard.navigate('agents')" class="kpi-card cursor-pointer bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
          <div class="text-[12px] font-medium text-slate-500">Active AI Agents</div>
          <div class="text-3xl font-semibold text-slate-900 tabular-nums my-1">${activeAgt}/${appState.agents.length}</div>
          <div class="text-[11.5px] text-emerald-600 font-medium">98.9% autonomous accuracy</div>
        </div>
        <div class="kpi-card bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
          <div class="text-[12px] font-medium text-slate-500">Resolved (30d)</div>
          <div class="text-3xl font-semibold text-slate-900 tabular-nums my-1">${resolvedTotal}</div>
          <div class="text-[11.5px] text-slate-400">3h 10m median resolution</div>
        </div>
      </div>

      <!-- Area/Line Velocity Chart -->
      <div class="bg-white rounded-xl border border-slate-200/80 p-5 shadow-card">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 class="text-[14px] font-semibold text-slate-900">Incident & Resolution Velocity</h2>
            <p class="text-[12px] text-slate-400">Detected vs. resolved operational events across ${appState.workspace.name}</p>
          </div>
          <div class="inline-flex bg-slate-100 p-0.5 rounded-lg self-start">
            ${['7D', '30D', '90D'].map(r => `
              <button onclick="heroesDashboard.setHomeRange('${r}')" class="px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors ${uiState.homeRange === r ? 'bg-white text-brand-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'}">${r}</button>
            `).join('')}
          </div>
        </div>
        <div class="h-60 w-full">
          <canvas id="home-velocity-chart"></canvas>
        </div>
      </div>

      <!-- Live Operations Snapshot Table -->
      <div id="home-ops-table"></div>
    </div>
  `;

  // Render Velocity Chart
  const ctx = document.getElementById('home-velocity-chart');
  const labels = uiState.homeRange === '7D'
    ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    : uiState.homeRange === '30D'
    ? ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8']
    : ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const detected = uiState.homeRange === '7D' ? [3, 5, 2, 4, 6, 2, 4] : uiState.homeRange === '30D' ? [5, 4, 4, 5, 3, 5, 4, 6] : [18, 22, 19, 25, 21, 18];
  const resolved = uiState.homeRange === '7D' ? [3, 4, 3, 4, 5, 2, 3] : uiState.homeRange === '30D' ? [5, 4, 4, 5, 3, 5, 3, 4] : [17, 21, 19, 24, 20, 16];

  activeCharts.homeVel = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: 'Resolved', data: resolved, borderColor: '#4F46E5', backgroundColor: 'rgba(79, 70, 229, 0.10)', fill: true, tension: 0.35, borderWidth: 2, pointRadius: 3, pointHoverRadius: 5 },
        { label: 'Detected', data: detected, borderColor: '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.06)', fill: true, tension: 0.35, borderWidth: 2, pointRadius: 3, pointHoverRadius: 5 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 7, font: { family: 'Inter', size: 11.5 } } } },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#94A3B8', font: { size: 11 } } },
        y: { beginAtZero: true, grid: { color: '#F1F5F9' }, ticks: { color: '#94A3B8', font: { size: 11 } } }
      }
    }
  });

  renderGenericCrudModule({
    mountId: 'home-ops-table',
    viewKey: 'home_ops',
    title: 'Live Fulfillment Hubs',
    collectionKey: 'operations',
    idPrefix: 'OPS',
    columns: [
      { key: 'hub', label: 'Hub Name', bold: true },
      { key: 'region', label: 'Region' },
      { key: 'throughput', label: 'Throughput' },
      { key: 'sla', label: 'SLA' },
      { key: 'status', label: 'Status', type: 'status', cycle: ['Healthy', 'Monitoring', 'Degraded'] }
    ],
    fields: [
      { name: 'hub', label: 'Hub Name', required: true },
      { name: 'region', label: 'Region', required: true },
      { name: 'throughput', label: 'Throughput', required: true },
      { name: 'sla', label: 'SLA %', required: true },
      { name: 'status', label: 'Status', type: 'select', options: ['Healthy', 'Monitoring', 'Degraded'] },
      { name: 'manager', label: 'Manager', type: 'select', options: Object.keys(HUMAN_AVATARS) }
    ]
  });
}

// --- VIEW 2: APPROVALS ---
function renderApprovalsView(container) {
  const pending = appState.approvals.filter(a => a.status === 'Pending').length;
  const approved = appState.approvals.filter(a => a.status === 'Approved').length;
  const rejected = appState.approvals.filter(a => a.status === 'Rejected').length;

  container.innerHTML = `
    <div class="animate-view space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div class="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-1">GOVERNANCE</div>
          <h1 class="text-[26px] leading-tight font-semibold text-slate-900 tracking-tight">Approvals</h1>
        </div>
        <button onclick="heroesDashboard.openGenericModal('approvals','APR')" class="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-[13px] font-medium shadow-sm">+ New Request</button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        <div class="kpi-card bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between">
          <div class="text-[12px] font-medium text-slate-500">Pending Review</div>
          <div class="text-3xl font-semibold text-brand-600 tabular-nums my-1">${pending}</div>
          <div class="text-[11.5px] text-slate-400">Synced with sidebar badge</div>
        </div>
        <div class="kpi-card bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between">
          <div class="text-[12px] font-medium text-slate-500">Approved / Rejected</div>
          <div class="text-3xl font-semibold text-slate-900 tabular-nums my-1">${approved} <span class="text-slate-300 font-normal">/</span> ${rejected}</div>
          <div class="text-[11.5px] text-emerald-600 font-medium">Avg turnaround: 42 mins</div>
        </div>
        <div class="kpi-card bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex items-center justify-between gap-4">
          <div>
            <div class="text-[12px] font-semibold text-slate-800">By Category</div>
            <div class="text-[11.5px] text-slate-400 mt-0.5">Live distribution</div>
          </div>
          <div class="w-24 h-24 shrink-0"><canvas id="approvals-donut-chart"></canvas></div>
        </div>
      </div>

      <div id="approvals-table-mount"></div>
    </div>
  `;

  // Category Doughnut
  const cats = {};
  appState.approvals.forEach(a => { cats[a.category] = (cats[a.category] || 0) + 1; });
  activeCharts.aprDonut = new Chart(document.getElementById('approvals-donut-chart'), {
    type: 'doughnut',
    data: {
      labels: Object.keys(cats),
      datasets: [{ data: Object.values(cats), backgroundColor: ['#4F46E5', '#F59E0B', '#7C3AED', '#0891B2', '#059669', '#E11D48'], borderWidth: 2, borderColor: '#FFFFFF' }]
    },
    options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { display: false } } }
  });

  renderGenericCrudModule({
    mountId: 'approvals-table-mount',
    viewKey: 'approvals',
    title: 'Approval Queue',
    collectionKey: 'approvals',
    idPrefix: 'APR',
    filterKey: 'status',
    filterOptions: ['All', 'Pending', 'Approved', 'Rejected'],
    columns: [
      { key: 'title', label: 'Request', bold: true },
      { key: 'category', label: 'Category' },
      { key: 'requester', label: 'Requester' },
      { key: 'amount', label: 'Amount' },
      { key: 'status', label: 'Status', type: 'status', cycle: ['Pending', 'Approved', 'Rejected'] },
      { key: 'submitted', label: 'Submitted' }
    ],
    fields: [
      { name: 'title', label: 'Request Title', required: true },
      { name: 'category', label: 'Category', type: 'select', options: ['Logistics', 'Finance', 'Inventory', 'Security', 'Compliance', 'Infrastructure'] },
      { name: 'requester', label: 'Requester', type: 'select', options: Object.keys(HUMAN_AVATARS) },
      { name: 'amount', label: 'Amount / Impact', required: true },
      { name: 'status', label: 'Status', type: 'select', options: ['Pending', 'Approved', 'Rejected'] },
      { name: 'notes', label: 'Justification', required: true }
    ]
  });
}

// --- VIEW 3: TASKS ---
function renderTasksView(container) {
  const todo = appState.tasks.filter(t => t.status === 'Todo').length;
  const inProg = appState.tasks.filter(t => t.status === 'In Progress').length;
  const done = appState.tasks.filter(t => t.status === 'Done').length;

  container.innerHTML = `
    <div class="animate-view space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div class="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-1">WORK</div>
          <h1 class="text-[26px] leading-tight font-semibold text-slate-900 tracking-tight">Tasks</h1>
        </div>
        <button onclick="heroesDashboard.openGenericModal('tasks','TSK')" class="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-[13px] font-medium shadow-sm">+ Add Task</button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-4 gap-3.5">
        <div class="kpi-card bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
          <div class="text-[12px] font-medium text-slate-500">In Progress</div>
          <div class="text-3xl font-semibold text-brand-600 tabular-nums my-1">${inProg}</div>
          <div class="text-[11.5px] text-slate-400">Active operational tasks</div>
        </div>
        <div class="kpi-card bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
          <div class="text-[12px] font-medium text-slate-500">To Do</div>
          <div class="text-3xl font-semibold text-slate-900 tabular-nums my-1">${todo}</div>
          <div class="text-[11.5px] text-slate-400">Queued for sprint</div>
        </div>
        <div class="kpi-card bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
          <div class="text-[12px] font-medium text-slate-500">Completed</div>
          <div class="text-3xl font-semibold text-emerald-600 tabular-nums my-1">${done}</div>
          <div class="text-[11.5px] text-slate-400">This week</div>
        </div>
        <div class="kpi-card bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
          <div class="text-[12px] font-semibold text-slate-800 mb-1">By Priority</div>
          <div class="h-16"><canvas id="tasks-priority-chart"></canvas></div>
        </div>
      </div>

      <div id="tasks-table-mount"></div>
    </div>
  `;

  const pHigh = appState.tasks.filter(t => t.priority === 'High').length;
  const pMed = appState.tasks.filter(t => t.priority === 'Medium').length;
  const pLow = appState.tasks.filter(t => t.priority === 'Low').length;
  activeCharts.taskBar = new Chart(document.getElementById('tasks-priority-chart'), {
    type: 'bar',
    data: {
      labels: ['High', 'Med', 'Low'],
      datasets: [{ data: [pHigh, pMed, pLow], backgroundColor: ['#EA580C', '#F59E0B', '#4F46E5'], borderRadius: 4 }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, ticks: { font: { size: 10 } } }, y: { display: false, beginAtZero: true } } }
  });

  renderGenericCrudModule({
    mountId: 'tasks-table-mount',
    viewKey: 'tasks',
    title: 'Operations Task Board',
    collectionKey: 'tasks',
    idPrefix: 'TSK',
    filterKey: 'status',
    filterOptions: ['All', 'Todo', 'In Progress', 'Done'],
    columns: [
      { key: 'title', label: 'Task', bold: true },
      { key: 'module', label: 'Module' },
      { key: 'assignee', label: 'Assignee' },
      { key: 'priority', label: 'Priority', type: 'severity', cycle: ['High', 'Medium', 'Low'] },
      { key: 'status', label: 'Status', type: 'status', cycle: ['Todo', 'In Progress', 'Done'] },
      { key: 'due', label: 'Due' }
    ],
    fields: [
      { name: 'title', label: 'Task Title', required: true },
      { name: 'module', label: 'Module', type: 'select', options: ['Logistics', 'Engineering', 'Finance', 'Security', 'Operations', 'Growth'] },
      { name: 'assignee', label: 'Assignee', type: 'select', options: Object.keys(HUMAN_AVATARS) },
      { name: 'priority', label: 'Priority', type: 'select', options: ['High', 'Medium', 'Low'] },
      { name: 'status', label: 'Status', type: 'select', options: ['Todo', 'In Progress', 'Done'] },
      { name: 'due', label: 'Due Date', required: true }
    ]
  });
}

// --- VIEW 4: AGENTS ---
function renderAgentsView(container) {
  const totalRes = appState.agents.reduce((s, a) => s + Number(a.resolved || 0), 0);
  container.innerHTML = `
    <div class="animate-view space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div class="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-1">HEROES AI</div>
          <h1 class="text-[26px] leading-tight font-semibold text-slate-900 tracking-tight">AI Agents Fleet</h1>
        </div>
        <button onclick="heroesDashboard.openGenericModal('agents','AGT')" class="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-[13px] font-medium shadow-sm">+ Deploy Agent</button>
      </div>

      <div class="bg-white rounded-xl border border-slate-200/80 p-5 shadow-card">
        <div class="flex items-center justify-between mb-3">
          <div>
            <h2 class="text-[14px] font-semibold text-slate-900">Autonomous Resolutions by Agent</h2>
            <p class="text-[12px] text-slate-400">${totalRes} total incidents triaged & resolved autonomously</p>
          </div>
        </div>
        <div class="h-44"><canvas id="agents-bar-chart"></canvas></div>
      </div>

      <div id="agents-table-mount"></div>
    </div>
  `;

  activeCharts.agtBar = new Chart(document.getElementById('agents-bar-chart'), {
    type: 'bar',
    data: {
      labels: appState.agents.map(a => a.name),
      datasets: [{ label: 'Resolved', data: appState.agents.map(a => a.resolved), backgroundColor: '#4F46E5', borderRadius: 5, barThickness: 18 }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { grid: { color: '#F1F5F9' }, ticks: { color: '#94A3B8', font: { size: 11 } } }, y: { grid: { display: false }, ticks: { color: '#334155', font: { size: 12, weight: '500' } } } }
    }
  });

  renderGenericCrudModule({
    mountId: 'agents-table-mount',
    viewKey: 'agents',
    title: 'Deployed AI Agents',
    collectionKey: 'agents',
    idPrefix: 'AGT',
    filterKey: 'status',
    filterOptions: ['All', 'Active', 'Paused'],
    columns: [
      { key: 'name', label: 'Agent', bold: true, type: 'avatar' },
      { key: 'role', label: 'Specialization' },
      { key: 'resolved', label: 'Resolved' },
      { key: 'accuracy', label: 'Accuracy' },
      { key: 'latency', label: 'Avg Latency' },
      { key: 'status', label: 'Status', type: 'status', cycle: ['Active', 'Paused'] }
    ],
    fields: [
      { name: 'name', label: 'Agent Name', required: true },
      { name: 'role', label: 'Specialization', required: true },
      { name: 'resolved', label: 'Resolutions Count', type: 'number', required: true },
      { name: 'accuracy', label: 'Accuracy %', required: true },
      { name: 'latency', label: 'Avg Latency', required: true },
      { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Paused'] }
    ]
  });
}

// --- VIEW 5: OPERATIONS ---
function renderOperationsView(container) {
  container.innerHTML = `
    <div class="animate-view space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div class="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-1">LOGISTICS</div>
          <h1 class="text-[26px] leading-tight font-semibold text-slate-900 tracking-tight">Operations</h1>
        </div>
        <button onclick="heroesDashboard.openGenericModal('operations','OPS')" class="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-[13px] font-medium shadow-sm">+ Add Hub</button>
      </div>

      <div class="bg-white rounded-xl border border-slate-200/80 p-5 shadow-card">
        <h2 class="text-[14px] font-semibold text-slate-900 mb-1">Daily Fulfillment Throughput (Orders)</h2>
        <p class="text-[12px] text-slate-400 mb-4">Real-time parcel volume across regional warehouses</p>
        <div class="h-52"><canvas id="ops-line-chart"></canvas></div>
      </div>

      <div id="ops-table-mount"></div>
    </div>
  `;

  activeCharts.opsLine = new Chart(document.getElementById('ops-line-chart'), {
    type: 'line',
    data: {
      labels: ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00'],
      datasets: [{ label: 'Orders / hr', data: [1240, 2480, 3890, 4210, 3950, 4620, 3180], borderColor: '#4F46E5', backgroundColor: 'rgba(79,70,229,0.08)', fill: true, tension: 0.38, borderWidth: 2 }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { grid: { color: '#F1F5F9' } } } }
  });

  renderGenericCrudModule({
    mountId: 'ops-table-mount',
    viewKey: 'operations',
    title: 'Fulfillment & Store Network',
    collectionKey: 'operations',
    idPrefix: 'OPS',
    filterKey: 'status',
    filterOptions: ['All', 'Healthy', 'Monitoring', 'Degraded'],
    columns: [
      { key: 'hub', label: 'Facility', bold: true },
      { key: 'region', label: 'Region' },
      { key: 'throughput', label: 'Throughput' },
      { key: 'sla', label: 'SLA' },
      { key: 'manager', label: 'Manager' },
      { key: 'status', label: 'Status', type: 'status', cycle: ['Healthy', 'Monitoring', 'Degraded'] }
    ],
    fields: [
      { name: 'hub', label: 'Facility Name', required: true },
      { name: 'region', label: 'Region', required: true },
      { name: 'throughput', label: 'Throughput', required: true },
      { name: 'sla', label: 'SLA %', required: true },
      { name: 'manager', label: 'Manager', type: 'select', options: Object.keys(HUMAN_AVATARS) },
      { name: 'status', label: 'Status', type: 'select', options: ['Healthy', 'Monitoring', 'Degraded'] }
    ]
  });
}

// --- VIEW 6: INSIGHTS (3 Interactive Charts + Reports Table) ---
function renderInsightsView(container) {
  container.innerHTML = `
    <div class="animate-view space-y-5">
      <div>
        <div class="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-1">ANALYTICS</div>
        <h1 class="text-[26px] leading-tight font-semibold text-slate-900 tracking-tight">Insights</h1>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div class="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
          <div class="text-[13px] font-semibold text-slate-900">MTTR Trend (Hours)</div>
          <div class="text-[11.5px] text-slate-400 mb-3">Down 24% over 6 weeks</div>
          <div class="h-44"><canvas id="ins-mttr-chart"></canvas></div>
        </div>
        <div class="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
          <div class="text-[13px] font-semibold text-slate-900">Root Cause Breakdown</div>
          <div class="text-[11.5px] text-slate-400 mb-3">Synced with live incidents</div>
          <div class="h-44"><canvas id="ins-root-chart"></canvas></div>
        </div>
        <div class="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
          <div class="text-[13px] font-semibold text-slate-900">Severity Distribution</div>
          <div class="text-[11.5px] text-slate-400 mb-3">Open vs Resolved</div>
          <div class="h-44"><canvas id="ins-sev-chart"></canvas></div>
        </div>
      </div>

      <div id="insights-table-mount"></div>
    </div>
  `;

  activeCharts.insMttr = new Chart(document.getElementById('ins-mttr-chart'), {
    type: 'line',
    data: { labels: ['W3', 'W4', 'W5', 'W6', 'W7', 'W8'], datasets: [{ label: 'MTTR (hrs)', data: [4.6, 4.1, 3.8, 3.5, 3.3, 3.16], borderColor: '#4F46E5', backgroundColor: 'rgba(79,70,229,0.1)', fill: true, tension: 0.35 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, grid: { color: '#F1F5F9' } } } }
  });

  const rc = {};
  appState.incidents.forEach(i => { const k = i.rootCause || 'Other'; rc[k] = (rc[k] || 0) + 1; });
  activeCharts.insRoot = new Chart(document.getElementById('ins-root-chart'), {
    type: 'doughnut',
    data: { labels: Object.keys(rc), datasets: [{ data: Object.values(rc), backgroundColor: ['#4F46E5', '#F59E0B', '#7C3AED', '#0891B2', '#059669', '#EA580C', '#CBD5E1'], borderWidth: 2, borderColor: '#FFF' }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '58%', plugins: { legend: { position: 'right', labels: { boxWidth: 8, font: { size: 10.5 } } } } }
  });

  const sevs = ['High', 'Medium', 'Low'];
  activeCharts.insSev = new Chart(document.getElementById('ins-sev-chart'), {
    type: 'bar',
    data: {
      labels: sevs,
      datasets: [
        { label: 'Active', data: sevs.map(s => appState.incidents.filter(i => i.severity === s && i.status !== 'Resolved').length), backgroundColor: '#EA580C', borderRadius: 4 },
        { label: 'Resolved', data: sevs.map(s => appState.incidents.filter(i => i.severity === s && i.status === 'Resolved').length), backgroundColor: '#4F46E5', borderRadius: 4 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 8, font: { size: 10.5 } } } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, grid: { color: '#F1F5F9' } } } }
  });

  renderGenericCrudModule({
    mountId: 'insights-table-mount',
    viewKey: 'insights_reports',
    title: 'Incident Root Cause Ledger',
    collectionKey: 'incidents',
    idPrefix: 'INC',
    columns: [
      { key: 'title', label: 'Incident', bold: true },
      { key: 'rootCause', label: 'Root Cause' },
      { key: 'severity', label: 'Severity', type: 'severity', cycle: ['High', 'Medium', 'Low'] },
      { key: 'status', label: 'Status', type: 'status', cycle: ['Open', 'Monitoring', 'Resolved'] },
      { key: 'impact', label: 'Impact' }
    ],
    fields: [
      { name: 'title', label: 'Title', required: true },
      { name: 'desc', label: 'Description', required: true },
      { name: 'rootCause', label: 'Root Cause', required: true },
      { name: 'severity', label: 'Severity', type: 'select', options: ['High', 'Medium', 'Low'] },
      { name: 'status', label: 'Status', type: 'select', options: ['Open', 'Monitoring', 'Resolved'] },
      { name: 'impact', label: 'Impact', required: true }
    ]
  });
}

// --- VIEW 7: WORKFLOWS ---
function renderWorkflowsView(container) {
  container.innerHTML = `
    <div class="animate-view space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div class="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-1">AUTOMATION</div>
          <h1 class="text-[26px] leading-tight font-semibold text-slate-900 tracking-tight">Workflows</h1>
        </div>
        <button onclick="heroesDashboard.openGenericModal('workflows','WFL')" class="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-[13px] font-medium shadow-sm">+ New Playbook</button>
      </div>

      <div class="bg-white rounded-xl border border-slate-200/80 p-5 shadow-card">
        <h2 class="text-[14px] font-semibold text-slate-900 mb-3">Playbook Execution Volume</h2>
        <div class="h-44"><canvas id="wfl-bar-chart"></canvas></div>
      </div>

      <div id="workflows-table-mount"></div>
    </div>
  `;

  activeCharts.wflBar = new Chart(document.getElementById('wfl-bar-chart'), {
    type: 'bar',
    data: { labels: appState.workflows.map(w => w.name.split(' ').slice(0, 2).join(' ')), datasets: [{ label: 'Runs', data: appState.workflows.map(w => w.runs), backgroundColor: '#7C3AED', borderRadius: 5, barThickness: 28 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { grid: { color: '#F1F5F9' } } } }
  });

  renderGenericCrudModule({
    mountId: 'workflows-table-mount',
    viewKey: 'workflows',
    title: 'Automation Playbooks',
    collectionKey: 'workflows',
    idPrefix: 'WFL',
    filterKey: 'status',
    filterOptions: ['All', 'Active', 'Paused'],
    columns: [
      { key: 'name', label: 'Playbook', bold: true },
      { key: 'trigger', label: 'Trigger' },
      { key: 'runs', label: 'Total Runs' },
      { key: 'successRate', label: 'Success Rate' },
      { key: 'owner', label: 'AI Owner' },
      { key: 'status', label: 'Status', type: 'status', cycle: ['Active', 'Paused'] }
    ],
    fields: [
      { name: 'name', label: 'Playbook Name', required: true },
      { name: 'trigger', label: 'Trigger Event', required: true },
      { name: 'runs', label: 'Runs', type: 'number', required: true },
      { name: 'successRate', label: 'Success Rate', required: true },
      { name: 'owner', label: 'AI Owner', type: 'select', options: Object.keys(AGENT_BADGES) },
      { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Paused'] }
    ]
  });
}

// --- VIEW 8: CONTROL ---
function renderControlView(container) {
  const comp = appState.controls.filter(c => c.status === 'Compliant').length;
  const rev = appState.controls.filter(c => c.status === 'Review').length;

  container.innerHTML = `
    <div class="animate-view space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div class="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-1">SECURITY</div>
          <h1 class="text-[26px] leading-tight font-semibold text-slate-900 tracking-tight">Control & Governance</h1>
        </div>
        <button onclick="heroesDashboard.openGenericModal('controls','CTL')" class="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-[13px] font-medium shadow-sm">+ Add Policy</button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div class="kpi-card bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
          <div class="text-[12px] font-medium text-slate-500">Compliant Policies</div>
          <div class="text-3xl font-semibold text-emerald-600 tabular-nums my-1">${comp}</div>
          <div class="text-[11.5px] text-slate-400">Continuously enforced</div>
        </div>
        <div class="kpi-card bg-white rounded-xl border border-slate-200/80 p-4 shadow-card">
          <div class="text-[12px] font-medium text-slate-500">Needs Review</div>
          <div class="text-3xl font-semibold text-amber-600 tabular-nums my-1">${rev}</div>
          <div class="text-[11.5px] text-slate-400">Scheduled audit</div>
        </div>
        <div class="kpi-card bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex items-center justify-between">
          <div>
            <div class="text-[12px] font-semibold text-slate-800">Posture Score</div>
            <div class="text-2xl font-bold text-brand-600 tabular-nums mt-1">98%</div>
          </div>
          <div class="w-20 h-20"><canvas id="ctl-donut-chart"></canvas></div>
        </div>
      </div>

      <div id="control-table-mount"></div>
    </div>
  `;

  activeCharts.ctlDonut = new Chart(document.getElementById('ctl-donut-chart'), {
    type: 'doughnut',
    data: { labels: ['Compliant', 'Review'], datasets: [{ data: [comp, rev], backgroundColor: ['#059669', '#F59E0B'], borderWidth: 2, borderColor: '#FFF' }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { display: false } } }
  });

  renderGenericCrudModule({
    mountId: 'control-table-mount',
    viewKey: 'controls',
    title: 'Security & Governance Policies',
    collectionKey: 'controls',
    idPrefix: 'CTL',
    filterKey: 'status',
    filterOptions: ['All', 'Compliant', 'Review'],
    columns: [
      { key: 'policy', label: 'Policy Name', bold: true },
      { key: 'category', label: 'Category' },
      { key: 'enforcement', label: 'Enforcement' },
      { key: 'coverage', label: 'Coverage' },
      { key: 'status', label: 'Status', type: 'status', cycle: ['Compliant', 'Review'] },
      { key: 'updated', label: 'Updated' }
    ],
    fields: [
      { name: 'policy', label: 'Policy Name', required: true },
      { name: 'category', label: 'Category', type: 'select', options: ['Compliance', 'Finance', 'Security', 'Privacy', 'Resilience'] },
      { name: 'enforcement', label: 'Enforcement', type: 'select', options: ['Strict', 'Advisory'] },
      { name: 'coverage', label: 'Coverage %', required: true },
      { name: 'status', label: 'Status', type: 'select', options: ['Compliant', 'Review'] },
      { name: 'updated', label: 'Last Updated', required: true }
    ]
  });
}

// --- VIEW 9: HELP (Runbooks & Knowledge Base) ---
function renderHelpView(container) {
  container.innerHTML = `
    <div class="animate-view space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div class="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-1">DOCUMENTATION</div>
          <h1 class="text-[26px] leading-tight font-semibold text-slate-900 tracking-tight">Help & Runbooks</h1>
        </div>
        <button onclick="heroesDashboard.openGenericModal('runbooks','RBK')" class="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-[13px] font-medium shadow-sm">+ Create Runbook</button>
      </div>
      <div id="help-table-mount"></div>
    </div>
  `;

  renderGenericCrudModule({
    mountId: 'help-table-mount',
    viewKey: 'runbooks',
    title: 'Operational Runbooks',
    collectionKey: 'runbooks',
    idPrefix: 'RBK',
    columns: [
      { key: 'title', label: 'Runbook Title', bold: true },
      { key: 'category', label: 'Category' },
      { key: 'author', label: 'Author' },
      { key: 'views', label: 'Views' },
      { key: 'updated', label: 'Updated' }
    ],
    fields: [
      { name: 'title', label: 'Runbook Title', required: true },
      { name: 'category', label: 'Category', type: 'select', options: ['Logistics', 'Finance', 'Engineering', 'Hardware', 'Security'] },
      { name: 'author', label: 'Author', type: 'select', options: Object.keys(HUMAN_AVATARS) },
      { name: 'views', label: 'Views', type: 'number', required: true },
      { name: 'updated', label: 'Updated', required: true },
      { name: 'summary', label: 'Summary', required: true }
    ]
  });
}

// --- VIEW 10: SETTINGS ---
function renderSettingsView(container) {
  const s = appState.settings;
  container.innerHTML = `
    <div class="animate-view space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div class="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-1">CONFIGURATION</div>
          <h1 class="text-[26px] leading-tight font-semibold text-slate-900 tracking-tight">Workspace Settings</h1>
        </div>
        <button onclick="heroesDashboard.confirmResetDefaultData()" class="px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[12.5px] font-medium transition-colors">Reset Data Default</button>
      </div>

      <form onsubmit="heroesDashboard.saveSettingsForm(event)" class="bg-white rounded-xl border border-slate-200/80 p-5 shadow-card space-y-4">
        <h2 class="text-[14px] font-semibold text-slate-900">Organization & SLA Targets</h2>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label class="block text-[12px] font-medium text-slate-700 mb-1">Organization Name</label>
            <input name="orgName" value="${escapeHtml(s.orgName)}" class="w-full h-9 px-3 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:border-brand-500" />
          </div>
          <div>
            <label class="block text-[12px] font-medium text-slate-700 mb-1">High Severity SLA Target</label>
            <input name="slaHigh" value="${escapeHtml(s.slaHigh)}" class="w-full h-9 px-3 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:border-brand-500" />
          </div>
          <div>
            <label class="block text-[12px] font-medium text-slate-700 mb-1">Medium Severity SLA Target</label>
            <input name="slaMedium" value="${escapeHtml(s.slaMedium)}" class="w-full h-9 px-3 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:border-brand-500" />
          </div>
        </div>
        <div class="flex items-center justify-between pt-2 border-t border-slate-100">
          <label class="flex items-center gap-2 text-[12.5px] text-slate-700 cursor-pointer">
            <input type="checkbox" name="autoAssignAI" class="custom-check" ${s.autoAssignAI ? 'checked' : ''} />
            Automatically assign Heroes AI co-pilot to new incidents
          </label>
          <button type="submit" class="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[12.5px] font-medium">Save Settings</button>
        </div>
      </form>

      <div id="apikeys-table-mount"></div>
    </div>
  `;

  renderGenericCrudModule({
    mountId: 'apikeys-table-mount',
    viewKey: 'apiKeys',
    title: 'Sample API Key Records',
    collectionKey: 'apiKeys',
    idPrefix: 'KEY',
    addButtonLabel: '+ Add Sample Record',
    columns: [
      { key: 'name', label: 'Key Name', bold: true },
      { key: 'prefix', label: 'Token Prefix' },
      { key: 'scope', label: 'Scope' },
      { key: 'status', label: 'Status', type: 'status', cycle: ['Active', 'Revoked'] },
      { key: 'created', label: 'Created' }
    ],
    fields: [
      { name: 'name', label: 'Key Name', required: true },
      { name: 'prefix', label: 'Prefix', required: true },
      { name: 'scope', label: 'Scope', type: 'select', options: ['Read Only', 'Read / Write', 'Full Access'] },
      { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Revoked'] },
      { name: 'created', label: 'Created Date', required: true }
    ]
  });
}

function saveSettingsForm(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  appState.settings.orgName = fd.get('orgName').trim();
  appState.settings.slaHigh = fd.get('slaHigh').trim();
  appState.settings.slaMedium = fd.get('slaMedium').trim();
  appState.settings.autoAssignAI = fd.get('autoAssignAI') === 'on';
  appState.workspace.name = appState.settings.orgName;
  document.getElementById('current-org-name').textContent = appState.workspace.name;
  saveState();
  showToast('Workspace settings saved', 'success');
}

/* =========================================================================
   11. REUSABLE GENERIC CRUD TABLE ENGINE (FOR ALL SECONDARY VIEWS)
   ========================================================================= */
const activeGenericConfigs = {};

function renderGenericCrudModule(cfg) {
  activeGenericConfigs[cfg.collectionKey] = cfg;
  const mount = document.getElementById(cfg.mountId);
  if (!mount) return;

  const ts = getTableState(cfg.viewKey);
  let items = [...(appState[cfg.collectionKey] || [])];

  if (cfg.filterKey && ts.filter !== 'All') {
    items = items.filter(x => x[cfg.filterKey] === ts.filter);
  }
  if (ts.search.trim()) {
    const q = ts.search.toLowerCase();
    items = items.filter(x => Object.values(x).some(v => String(v).toLowerCase().includes(q)));
  }

  items.sort((a, b) => {
    const va = String(a[ts.sortKey] || '').toLowerCase();
    const vb = String(b[ts.sortKey] || '').toLowerCase();
    if (va < vb) return ts.sortDir === 'asc' ? -1 : 1;
    if (va > vb) return ts.sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / ts.perPage));
  if (ts.page > totalPages) ts.page = totalPages;
  const start = (ts.page - 1) * ts.perPage;
  const pageItems = items.slice(start, start + ts.perPage);

  mount.innerHTML = `
    <div class="bg-white rounded-xl border border-slate-200/80 shadow-card overflow-hidden">
      <div class="px-4 py-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div class="flex items-center gap-2.5">
          <h3 class="text-[13.5px] font-semibold text-slate-900">${cfg.title}</h3>
          <span class="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-medium tabular-nums">${total}</span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value="${escapeHtml(ts.search)}"
            oninput="heroesDashboard.genericSearch('${cfg.viewKey}','${cfg.collectionKey}', this.value)"
            placeholder="Search..."
            class="h-8 px-3 rounded-lg bg-slate-50 border border-slate-200 text-[12.5px] focus:outline-none focus:bg-white focus:border-brand-500 w-44"
          />
          ${cfg.filterOptions ? `
            <select onchange="heroesDashboard.genericFilter('${cfg.viewKey}','${cfg.collectionKey}', this.value)" class="h-8 px-2.5 rounded-lg border border-slate-200 text-[12.5px] bg-white text-slate-700 focus:outline-none">
              ${cfg.filterOptions.map(opt => `<option value="${opt}" ${ts.filter === opt ? 'selected' : ''}>${opt}</option>`).join('')}
            </select>
          ` : ''}
          ${cfg.addButtonLabel ? `<button onclick="heroesDashboard.openGenericModal('${cfg.collectionKey}','${cfg.idPrefix}')" class="h-8 px-3 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[12px] font-medium">${cfg.addButtonLabel}</button>` : ''}
        </div>
      </div>

      ${total === 0 ? `
        <div class="py-10 text-center">
          <div class="text-[13px] font-medium text-slate-700">No records found</div>
          <button onclick="heroesDashboard.genericReset('${cfg.viewKey}','${cfg.collectionKey}')" class="mt-2 px-3 py-1 rounded-lg bg-brand-50 text-brand-700 text-[12px] font-medium">Reset Filters</button>
        </div>
      ` : `
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr class="border-b border-slate-100 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-slate-400 bg-slate-50/40">
                ${cfg.columns.map(c => `<th onclick="heroesDashboard.genericSort('${cfg.viewKey}','${cfg.collectionKey}','${c.key}')" class="py-2.5 px-4 cursor-pointer hover:text-slate-700 select-none">${c.label} ${ts.sortKey === c.key ? (ts.sortDir === 'asc' ? '↑' : '↓') : ''}</th>`).join('')}
                <th class="py-2.5 px-4 text-right w-24">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${pageItems.map(row => `
                <tr class="data-row">
                  ${cfg.columns.map(c => {
                    const val = row[c.key] ?? '';
                    if (c.type === 'status') {
                      return `<td class="py-3 px-4">${renderStatusPill(val, `onclick="heroesDashboard.genericCycleField('${cfg.collectionKey}','${row.id}','${c.key}', ${JSON.stringify(c.cycle).replace(/"/g, '&quot;')})"`)}</td>`;
                    }
                    if (c.type === 'severity') {
                      return `<td class="py-3 px-4">${renderSeverityPill(val, `onclick="heroesDashboard.genericCycleField('${cfg.collectionKey}','${row.id}','${c.key}', ${JSON.stringify(c.cycle).replace(/"/g, '&quot;')})"`)}</td>`;
                    }
                    if (c.type === 'avatar') {
                      return `<td class="py-3 px-4"><div class="flex items-center gap-2.5"><span aria-hidden="true" class="flex size-7 items-center justify-center rounded-full bg-brand-600 text-[10px] font-bold text-white ring-2 ring-slate-100">${escapeHtml(String(val).slice(0, 2).toUpperCase())}</span><span class="text-[13px] font-semibold text-slate-900">${escapeHtml(val)}</span></div></td>`;
                    }
                    return `<td class="py-3 px-4 text-[12.5px] ${c.bold ? 'font-semibold text-slate-900' : 'text-slate-600'}">${escapeHtml(val)} ${c.bold ? `<span class="text-[11px] font-normal text-slate-400 ml-1">${row.id}</span>` : ''}</td>`;
                  }).join('')}
                  <td class="py-3 px-4 text-right">
                    <div class="inline-flex items-center gap-1">
                      <button onclick="heroesDashboard.openGenericModal('${cfg.collectionKey}','${cfg.idPrefix}','${row.id}')" class="p-1.5 rounded-md text-slate-400 hover:text-brand-600 hover:bg-brand-50" title="Edit">
                        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/></svg>
                      </button>
                      <button onclick="heroesDashboard.confirmGenericDelete('${cfg.collectionKey}','${row.id}')" class="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="Delete">
                        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="px-4 py-2.5 border-t border-slate-100 flex items-center justify-between text-[12px] text-slate-500">
          <span class="tabular-nums">Showing ${start + 1}–${Math.min(start + ts.perPage, total)} of ${total}</span>
          <div class="flex items-center gap-1">
            <button onclick="heroesDashboard.genericPage('${cfg.viewKey}','${cfg.collectionKey}', ${ts.page - 1})" ${ts.page <= 1 ? 'disabled' : ''} class="px-2.5 py-1 rounded-md border border-slate-200 disabled:opacity-40">Prev</button>
            <button onclick="heroesDashboard.genericPage('${cfg.viewKey}','${cfg.collectionKey}', ${ts.page + 1})" ${ts.page >= totalPages ? 'disabled' : ''} class="px-2.5 py-1 rounded-md border border-slate-200 disabled:opacity-40">Next</button>
          </div>
        </div>
      `}
    </div>
  `;
}

function genericSearch(vk, ck, val) { const ts = getTableState(vk); ts.search = val; ts.page = 1; renderGenericCrudModule(activeGenericConfigs[ck]); }
function genericFilter(vk, ck, val) { const ts = getTableState(vk); ts.filter = val; ts.page = 1; renderGenericCrudModule(activeGenericConfigs[ck]); }
function genericReset(vk, ck) { const ts = getTableState(vk); ts.search = ''; ts.filter = 'All'; ts.page = 1; renderGenericCrudModule(activeGenericConfigs[ck]); }
function genericSort(vk, ck, key) { const ts = getTableState(vk); if (ts.sortKey === key) ts.sortDir = ts.sortDir === 'asc' ? 'desc' : 'asc'; else { ts.sortKey = key; ts.sortDir = 'asc'; } renderGenericCrudModule(activeGenericConfigs[ck]); }
function genericPage(vk, ck, p) { const ts = getTableState(vk); ts.page = p; renderGenericCrudModule(activeGenericConfigs[ck]); }

function genericCycleField(ck, id, field, cycleArr) {
  const item = appState[ck].find(x => x.id === id);
  if (!item) return;
  item[field] = cycleArr[(cycleArr.indexOf(item[field]) + 1) % cycleArr.length];
  saveState();
  renderCurrentView();
  showToast(`${id} updated to ${item[field]}`, 'success');
}

function openGenericModal(ck, prefix, editId = null) {
  const cfg = activeGenericConfigs[ck];
  if (!cfg) return;
  const existing = editId ? appState[ck].find(x => x.id === editId) : null;
  const panel = document.getElementById('crud-modal-panel');
  panel.innerHTML = `
    <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
      <h3 class="text-[15px] font-semibold text-slate-900">${existing ? 'Edit ' + existing.id : 'Create New Entry'}</h3>
      <button onclick="heroesDashboard.closeCrudModal()" class="p-1 rounded-lg text-slate-400 hover:text-slate-700">&times;</button>
    </div>
    <form onsubmit="heroesDashboard.saveGenericForm(event, '${ck}', '${prefix}', '${editId || ''}')" class="p-5 space-y-3 overflow-y-auto">
      ${cfg.fields.map(f => `
        <div>
          <label class="block text-[12px] font-medium text-slate-700 mb-1">${f.label}</label>
          ${f.type === 'select' ? `
            <select name="${f.name}" class="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-[13px] bg-white focus:outline-none focus:border-brand-500">
              ${f.options.map(o => `<option value="${o}" ${existing?.[f.name] === o ? 'selected' : ''}>${o}</option>`).join('')}
            </select>
          ` : `
            <input name="${f.name}" type="${f.type || 'text'}" ${f.required ? 'required' : ''} value="${escapeHtml(existing?.[f.name] ?? '')}" class="w-full h-9 px-3 rounded-lg border border-slate-200 text-[13px] focus:outline-none focus:border-brand-500" />
          `}
        </div>
      `).join('')}
      <div class="pt-3 flex justify-end gap-2 border-t border-slate-100">
        <button type="button" onclick="heroesDashboard.closeCrudModal()" class="px-3.5 py-2 rounded-lg border border-slate-200 text-[12.5px] font-medium text-slate-600">Cancel</button>
        <button type="submit" class="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[12.5px] font-medium">${existing ? 'Save Changes' : 'Create'}</button>
      </div>
    </form>
  `;
  document.getElementById('crud-modal-root').classList.remove('hidden');
}

function saveGenericForm(e, ck, prefix, editId) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const obj = {};
  for (const [k, v] of fd.entries()) obj[k] = v.trim();
  if (editId) {
    const idx = appState[ck].findIndex(x => x.id === editId);
    if (idx !== -1) appState[ck][idx] = { ...appState[ck][idx], ...obj };
    showToast(`Updated ${editId}`, 'success');
  } else {
    const newId = `${prefix}-${Math.floor(500 + Math.random() * 499)}`;
    appState[ck].unshift({ id: newId, submitted: 'Just now', started: 'Just now', week: 'W8', human: 'Maya', agent: 'Atlas', ...obj });
    showToast(`Created ${newId}`, 'success');
  }
  saveState();
  closeCrudModal();
  renderCurrentView();
}

function confirmGenericDelete(ck, id) {
  openConfirmModal('Delete Record', `Are you sure you want to permanently delete ${id}?`, () => {
    appState[ck] = appState[ck].filter(x => x.id !== id);
    saveState();
    renderCurrentView();
    showToast(`Deleted ${id}`, 'warning');
  });
}

/* =========================================================================
   12. MODALS, DRAWERS, COMMAND PALETTE (⌘K) & RESET
   ========================================================================= */
function closeDetailDrawer() { document.getElementById('detail-drawer-root').classList.add('hidden'); }
function closeCrudModal() { document.getElementById('crud-modal-root').classList.add('hidden'); }
function closeConfirmModal() { document.getElementById('confirm-modal-root').classList.add('hidden'); }

let pendingConfirmCb = null;
function openConfirmModal(title, message, onConfirm) {
  pendingConfirmCb = onConfirm;
  document.getElementById('confirm-modal-panel').innerHTML = `
    <h3 class="text-[15px] font-semibold text-slate-900">${title}</h3>
    <p class="text-[12.5px] text-slate-500 mt-1.5 leading-relaxed">${message}</p>
    <div class="mt-5 flex items-center justify-end gap-2">
      <button onclick="heroesDashboard.closeConfirmModal()" class="px-3.5 py-1.5 rounded-lg border border-slate-200 text-[12.5px] font-medium text-slate-600 hover:bg-slate-50">Cancel</button>
      <button onclick="heroesDashboard.executeConfirm()" class="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[12.5px] font-medium">Confirm</button>
    </div>
  `;
  document.getElementById('confirm-modal-root').classList.remove('hidden');
}

function executeConfirm() {
  const cb = pendingConfirmCb;
  closeConfirmModal();
  if (cb) cb();
}

function confirmResetDefaultData() {
  openConfirmModal('Reset Data Default', 'This will restore all 18 default incidents, 6 pending approvals, agents, workflows, and settings.', () => {
    appState = getDefaultState();
    saveState();
    uiState.incSelected.clear();
    renderCurrentView();
    showToast('All data restored to factory defaults', 'info');
  });
}

// Command Palette (⌘K / Ctrl+K)
function openCommandPalette() {
  document.getElementById('cmd-modal-root').classList.remove('hidden');
  const input = document.getElementById('cmd-input');
  input.value = '';
  renderCommandResults();
  setTimeout(() => input.focus(), 40);
}

function closeCommandPalette() {
  document.getElementById('cmd-modal-root').classList.add('hidden');
}

function renderCommandResults() {
  const q = (document.getElementById('cmd-input')?.value || '').toLowerCase();
  const res = document.getElementById('cmd-results');
  const pages = [...NAV_ITEMS_MAIN, ...NAV_ITEMS_BOTTOM].filter(p => p.label.toLowerCase().includes(q));
  const incs = appState.incidents.filter(i => i.title.toLowerCase().includes(q) || i.id.toLowerCase().includes(q)).slice(0, 5);

  let html = '';
  if (!q || 'declare incident new'.includes(q)) {
    html += `<button onclick="heroesDashboard.closeCommandPalette(); heroesDashboard.openIncidentModal()" class="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-brand-50 text-left text-[13px] font-medium text-brand-700"><span>+ Declare a new incident</span><span class="text-[11px] text-brand-500">Quick Action</span></button>`;
  }
  if (pages.length) {
    html += `<div class="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Pages</div>`;
    html += pages.map(p => `<button onclick="heroesDashboard.closeCommandPalette(); heroesDashboard.navigate('${p.id}')" class="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-50 text-left text-[13px] text-slate-700"><span>Go to <strong>${p.label}</strong></span><span class="text-[11px] text-slate-400">View</span></button>`).join('');
  }
  if (incs.length) {
    html += `<div class="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Incidents</div>`;
    html += incs.map(i => `<button onclick="heroesDashboard.closeCommandPalette(); heroesDashboard.navigate('incidents'); heroesDashboard.openIncidentDrawer('${i.id}')" class="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-50 text-left text-[12.5px] text-slate-700"><span class="truncate"><strong>${i.id}</strong> · ${escapeHtml(i.title)}</span><span class="text-[11px] text-slate-400 shrink-0 ml-2">${i.status}</span></button>`).join('');
  }
  if (!html) {
    html = `<div class="py-6 text-center text-[12.5px] text-slate-400">No matching results for "${escapeHtml(q)}"</div>`;
  }
  res.innerHTML = html;
}

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openCommandPalette();
  } else if (e.key === 'Escape') {
    closeCommandPalette();
    closeCrudModal();
    closeDetailDrawer();
    closeConfirmModal();
    closeAllPopovers();
  }
});

function escapeHtml(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* =========================================================================
   13. BOOTSTRAP APPLICATION
   ========================================================================= */
// Event handlers referenced by the shell and rendered templates.
window.heroesDashboard = {
  bulkDeleteIncidents,
  bulkUpdateIncidents,
  changeIncChartRange,
  changeIncPerPage,
  clearIncWeekFilter,
  clickNotification,
  closeAllPopovers,
  closeCommandPalette,
  closeConfirmModal,
  closeCrudModal,
  closeDetailDrawer,
  confirmDeleteIncident,
  confirmGenericDelete,
  confirmResetDefaultData,
  cycleIncidentSeverity,
  cycleIncidentStatus,
  executeConfirm,
  genericCycleField,
  genericFilter,
  genericPage,
  genericReset,
  genericSearch,
  genericSort,
  goIncPage,
  markAllNotificationsRead,
  navigate,
  onIncSearch,
  onIncSeverityFilter,
  openCommandPalette,
  openGenericModal,
  openIncidentDrawer,
  openIncidentModal,
  renderCommandResults,
  resetIncFilters,
  saveGenericForm,
  saveIncidentForm,
  saveSettingsForm,
  setHomeRange,
  setIncTab,
  sortInc,
  switchWorkspace,
  toggleIncSeries,
  toggleMobileSidebar,
  togglePopover,
  toggleSelectAllInc,
  toggleSelectInc,
};

window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('current-org-name').textContent = appState.workspace.name;
  document.getElementById('current-org-tier').textContent = appState.workspace.tier;
  renderSidebar();
  renderNotifications();
  renderCurrentView();
});
