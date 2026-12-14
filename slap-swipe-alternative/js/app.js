/* Slap — application shell, views and interactions */
(function () {
  'use strict';

  var DB = window.DB;
  var root = document.getElementById('root');
  var modalRoot = document.getElementById('modal-root');
  var toastRoot = document.getElementById('toast-root');
  var THEME_KEY = 'slap_theme';

  function readTheme() {
    try { return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'; } catch (e) { return 'light'; }
  }
  function applyTheme(theme) {
    var dark = theme === 'dark';
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#101113' : '#2754ff');
  }
  function currentTheme() { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function setTheme(theme) {
    var next = theme === 'dark' ? 'dark' : 'light';
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
    applyTheme(next);
  }
  applyTheme(readTheme());

  /* =========================================================
     Utilities
  ========================================================= */
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function attr(v) { return esc(v); }
  function q(el, sel) { return el ? el.querySelector(sel) : null; }
  function qa(el, sel) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function initials(name) {
    var parts = String(name || '?').trim().split(/\s+/);
    return ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }
  function greeting() {
    var h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  }
  function formatDateLong(d) {
    return new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
  function nowTime() {
    return new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  }
  function debounce(fn, ms) {
    var t;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, ms);
    };
  }

  /* =========================================================
     Icons (stroke SVG)
  ========================================================= */
  var P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.8V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.8"/>',
    monitor: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    invoice: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8.5 13h7M8.5 17h4.5"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20"/><path d="M6 15h4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    package: '<path d="m21 8-9-5-9 5v8l9 5 9-5z"/><path d="M3.3 8.3 12 13l8.7-4.7"/><path d="M12 22V13"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    trendDown: '<path d="M22 17 13.5 8.5 8.5 13.5 2 7"/><path d="M16 17h6v-6"/>',
    trendUp: '<path d="M22 7 13.5 15.5 8.5 10.5 2 17"/><path d="M16 7h6v6"/>',
    bar: '<path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6" rx="1"/><rect x="12" y="8" width="3" height="10" rx="1"/><rect x="17" y="5" width="3" height="13" rx="1"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    arrowLeft: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
    arrowUp: '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
    arrowDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
    arrowUpRight: '<path d="M7 17 17 7"/><path d="M7 7h10v10"/>',
    arrowDownLeft: '<path d="M17 7 7 17"/><path d="M17 17H7V7"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6M14 11v6"/>',
    printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    message: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    more: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',
    alert: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><path d="M12 9v4M12 17h.01"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    sparkles: '<path d="m12 3 1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/><path d="M19 15l.9 2.1 2.1.9-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>',
    scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    wallet: '<path d="M21 12V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5z"/><path d="M16 12h5"/><circle cx="16" cy="12" r="1"/>',
    truck: '<path d="M10 17h4V5H2v12h3"/><path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5v8h1"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    receipt: '<path d="M4 2v20l3-2 3 2 3-2 3 2 3-2V2l-3 2-3-2-3 2-3-2-3 2Z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    rotate: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    bolt: '<path d="M13 2 4.5 13.5H11l-1 8.5 8.5-11.5H12l1-8.5Z"/>',
    briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    percent: '<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    tag: '<path d="M20.6 13.4 12 22l-9-9V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/>',
    zap: '<path d="M13 2 4.5 13.5H11l-1 8.5 8.5-11.5H12l1-8.5Z"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/>'
  };
  function icon(name, cls) {
    var path = P[name] || P.file;
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }

  /* =========================================================
     State
  ========================================================= */
  var SESSION_KEY = 'swipe_demo_session';
  var UI = {
    authed: false,
    user: { name: 'Rahul Sharma', phone: '98765 43210', role: 'Owner' },
    loginStep: 1,
    loginPhone: '98765 43210',
    loginError: '',
    sidebarOpen: false,
    invoiceTab: 'all',
    invoiceQuery: '',
    customerQuery: '',
    productQuery: '',
    productCategory: 'all',
    reportDays: 30,
    pos: { cart: [], customerId: 'c6', query: '', category: 'All' },
    searchOpen: false,
    editor: null
  };
  try {
    var sess = JSON.parse(sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY) || 'null');
    if (sess && sess.authed) { UI.authed = true; if (sess.user) UI.user = sess.user; }
  } catch (e) { /* ignore */ }

  function saveSession() {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ authed: UI.authed, user: UI.user }));
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ authed: UI.authed, user: UI.user }));
    } catch (e) { /* ignore */ }
  }

  /* =========================================================
     Router
  ========================================================= */
  function currentRoute() {
    var h = location.hash.replace(/^#\/?/, '');
    if (!h) return { name: 'home', parts: [] };
    var clean = h.split('?')[0];
    var parts = clean.split('/').filter(Boolean);
    return { name: parts[0] || 'home', parts: parts.slice(1), query: parseQuery(h) };
  }
  function parseQuery(hash) {
    var out = {};
    var qi = hash.indexOf('?');
    if (qi === -1) return out;
    hash.slice(qi + 1).split('&').forEach(function (pair) {
      var kv = pair.split('=');
      if (kv[0]) out[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '');
    });
    return out;
  }
  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  /* =========================================================
     Modal / toast / confirm
  ========================================================= */
  var confirmCb = null;
  function openModal(html, opts) {
    opts = opts || {};
    modalRoot.innerHTML = '<div class="modal-backdrop" id="modal-backdrop"><div class="modal ' + (opts.cls || '') + '" role="dialog" aria-modal="true">' + html + '</div></div>';
    var back = document.getElementById('modal-backdrop');
    back.addEventListener('mousedown', function (e) {
      if (e.target === back && !opts.locked) closeModal();
    });
    var first = modalRoot.querySelector('input,select,textarea,button');
    if (first && !opts.noFocus) setTimeout(function () { try { first.focus(); } catch (e) {} }, 30);
  }
  function closeModal() {
    modalRoot.innerHTML = '';
    confirmCb = null;
  }
  function modalHead(title, sub) {
    return '<div class="modal-head"><div><h3>' + esc(title) + '</h3>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div>' +
      '<button class="x" onclick="App.closeModal()" aria-label="Close">' + icon('x') + '</button></div>';
  }
  function toast(msg, kind) {
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = '<span class="ti">' + icon(kind === 'error' ? 'x' : kind === 'info' ? 'bell' : 'check') + '</span><span>' + esc(msg) + '</span>';
    toastRoot.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .2s, transform .2s';
      el.style.opacity = '0'; el.style.transform = 'translateY(6px)';
      setTimeout(function () { el.remove(); }, 220);
    }, 3200);
  }
  function confirmDialog(title, message, label, danger, cb) {
    confirmCb = cb;
    openModal(
      modalHead(title) +
      '<div class="modal-body"><p style="font-size:13px;color:var(--muted);line-height:1.6;margin:4px 0 8px">' + esc(message) + '</p></div>' +
      '<div class="modal-foot"><div class="spacer"></div><button class="btn btn-outline" onclick="App.closeModal()">Cancel</button>' +
      '<button class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" onclick="App.confirmYes()">' + esc(label) + '</button></div>',
      { cls: 'narrow', locked: false });
  }

  /* =========================================================
     Shared UI fragments
  ========================================================= */
  function logoMark(size) {
    return '<div class="brand-mark" style="' + (size ? 'width:' + size + 'px;height:' + size + 'px' : '') + '">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 6.3c-1.3-1.6-5.1-1.7-6.7.4-1.5 2 .1 3.5 2.8 4.4 2.9 1 5.2 2.1 4.1 4.9-1 2.5-5.4 2.4-7.2.2"/></svg></div>';
  }
  function statusBadge(status) {
    var map = { paid: 'Paid', unpaid: 'Unpaid', partial: 'Part paid', overdue: 'Overdue', draft: 'Draft', open: 'Open', converted: 'Converted' };
    return '<span class="status ' + status + '"><span class="s-dot"></span>' + (map[status] || status) + '</span>';
  }
  function avatarHtml(name, size, cls) {
    var c = DB.avatarColor(name);
    return '<div class="' + (cls || 'cust-avatar') + '" style="background:' + c[0] + ';color:' + c[1] + (size ? ';width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size / 3) + 'px' : '') + '">' + esc(initials(name)) + '</div>';
  }
  function emptyState(iconName, title, sub, actionHtml) {
    return '<div class="empty"><div class="ei">' + icon(iconName) + '</div><b>' + esc(title) + '</b><span>' + esc(sub) + '</span>' + (actionHtml || '') + '</div>';
  }
  function docTypeLabel(type) {
    return type === 'estimate' ? 'Estimate' : type === 'purchase' ? 'Purchase' : 'Tax Invoice';
  }

  /* =========================================================
     Login
  ========================================================= */
  function loginView() {
    var step1 = UI.loginStep === 1;
    var avatars =
      '<span style="background:#eef2ff;color:#2045d1">RS</span>' +
      '<span style="background:#fff3e0;color:#a45b14">LK</span>' +
      '<span style="background:#e6f6ea;color:#09864a">AM</span>' +
      '<span style="background:#f3edff;color:#6d28d9">PV</span>';

    var content;
    if (step1) {
      content =
        '<h1>Log in or sign up</h1>' +
        '<p class="lc-sub">We\'ll send a 6-digit code to your phone.</p>' +
        '<form onsubmit="App.sendOtp(event)">' +
        '<div class="login-field"><label for="login-phone">Mobile number</label>' +
        '<div class="phone-box"><span class="cc">+91</span><input id="login-phone" inputmode="numeric" autocomplete="tel" maxlength="14" placeholder="10-digit mobile number" value="' + esc(UI.loginPhone) + '" oninput="App.phoneInput(this)" /></div></div>' +
        '<button class="login-btn" id="login-btn" type="submit" ' + (String(UI.loginPhone).replace(/\D/g, '').length === 10 ? '' : 'disabled') + '>Login</button>' +
        '</form>' +
        '<div class="login-or">or</div>' +
        '<button class="google-btn" onclick="App.googleLogin()"><svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.07.56 4.21 1.64l3.16-3.16C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/></svg>Continue with Google</button>';
    } else {
      content =
        '<button class="back-link" onclick="App.backToPhone()">' + icon('arrowLeft') + 'Change number</button>' +
        '<h1>Enter the code</h1>' +
        '<p class="lc-sub">Sent to +91 ' + esc(UI.loginPhone) + '</p>' +
        '<form onsubmit="App.verifyOtp(event)">' +
        '<div class="otp-row" id="otp-row">' +
        '<input inputmode="numeric" maxlength="1" aria-label="Digit 1" oninput="App.otpInput(this,0)" onkeydown="App.otpKey(event,0)" />' +
        '<input inputmode="numeric" maxlength="1" aria-label="Digit 2" oninput="App.otpInput(this,1)" onkeydown="App.otpKey(event,1)" />' +
        '<input inputmode="numeric" maxlength="1" aria-label="Digit 3" oninput="App.otpInput(this,2)" onkeydown="App.otpKey(event,2)" />' +
        '<input inputmode="numeric" maxlength="1" aria-label="Digit 4" oninput="App.otpInput(this,3)" onkeydown="App.otpKey(event,3)" />' +
        '<input inputmode="numeric" maxlength="1" aria-label="Digit 5" oninput="App.otpInput(this,4)" onkeydown="App.otpKey(event,4)" />' +
        '<input inputmode="numeric" maxlength="1" aria-label="Digit 6" oninput="App.otpInput(this,5)" onkeydown="App.otpKey(event,5)" />' +
        '</div>' +
        '<p class="otp-hint">Demo OTP: <b>123456</b> &nbsp;·&nbsp; <span id="otp-timer">Resend in 0:30</span></p>' +
        (UI.loginError ? '<div class="info-banner" style="background:var(--red-soft);border-color:#ffc3d3;color:var(--red);margin-bottom:12px">' + icon('alert') + '<span>' + esc(UI.loginError) + '</span></div>' : '') +
        '<button class="login-btn" type="submit">Verify &amp; continue</button>' +
        '</form>';
    }

    return '<div class="login-wrap"><div class="login-card">' +
      '<div class="login-country"><button class="country-select" type="button" onclick="App.showToast(\'India is the only region in this demo\',\'info\')">🇮🇳 India ' + icon('chevronDown') + '</button></div>' +
      '<div class="login-logo-row"><div class="login-wordmark">' + logoMark(40) + '<div><div class="lw-name">Slap</div><div class="lw-tag">Billing, simplified</div></div></div></div>' +
      '<div class="login-avatars">' + avatars + '</div>' +
      '<p class="login-proof">Built for GST-ready businesses across India</p>' +
      content +
      '</div>' +
      '<p class="login-terms">By continuing you agree to our <b>Terms</b> &amp; <b>Privacy Policy</b><br>Demo mode · any 10-digit number · OTP <b>123456</b></p>' +
      '<div class="login-foot">© ' + new Date().getFullYear() + ' Slap · Independent recreation, not affiliated with Swipe</div></div>';
  }

  function phoneInput(el) {
    var digits = el.value.replace(/\D/g, '').slice(0, 10);
    el.value = digits.length > 5 ? digits.slice(0, 5) + ' ' + digits.slice(5) : digits;
    UI.loginPhone = el.value;
    var btn = document.getElementById('login-btn');
    if (btn) btn.disabled = digits.length !== 10;
  }
  function sendOtp(e) {
    if (e) e.preventDefault();
    var digits = String(UI.loginPhone).replace(/\D/g, '');
    if (digits.length !== 10) { toast('Enter a valid 10-digit mobile number', 'error'); return; }
    UI.loginStep = 2; UI.loginError = '';
    render();
    setTimeout(function () { var f = document.querySelector('#otp-row input'); if (f) f.focus(); }, 60);
    startOtpTimer();
  }
  var otpTimer = null;
  function startOtpTimer() {
    clearInterval(otpTimer);
    var left = 30;
    var el = document.getElementById('otp-timer');
    if (!el) return;
    otpTimer = setInterval(function () {
      left--;
      var n = document.getElementById('otp-timer');
      if (!n) { clearInterval(otpTimer); return; }
      if (left <= 0) { n.textContent = 'Resend code'; n.style.color = 'var(--brand-700)'; n.style.cursor = 'pointer'; n.onclick = function () { toast('Demo code is 123456', 'info'); }; clearInterval(otpTimer); }
      else n.textContent = 'Resend in 0:' + String(left).padStart(2, '0');
    }, 1000);
  }
  function backToPhone() { UI.loginStep = 1; UI.loginError = ''; render(); }
  function otpInput(el, idx) {
    el.value = el.value.replace(/\D/g, '').slice(0, 1);
    if (el.value) {
      var inputs = qa(document, '#otp-row input');
      if (inputs[idx + 1]) inputs[idx + 1].focus();
    }
  }
  function otpKey(e, idx) {
    var inputs = qa(document, '#otp-row input');
    if (e.key === 'Backspace' && !e.target.value && inputs[idx - 1]) { inputs[idx - 1].focus(); inputs[idx - 1].value = ''; }
  }
  function verifyOtp(e) {
    if (e) e.preventDefault();
    var code = qa(document, '#otp-row input').map(function (i) { return i.value; }).join('');
    if (code.length !== 6) { UI.loginError = 'Enter all 6 digits.'; render(); return; }
    if (code !== '123456') { UI.loginError = 'That code is incorrect. Try 123456.'; render(); return; }
    signIn();
  }
  function googleLogin() { signIn('Google'); }
  function signIn(via) {
    UI.authed = true;
    UI.user = { name: 'Rahul Sharma', phone: UI.loginPhone || '98765 43210', role: 'Owner' };
    saveSession();
    clearInterval(otpTimer);
    toast(via ? 'Signed in with Google — welcome back!' : 'Welcome back, Rahul!');
    go('#/home');
  }
  function signOut() {
    confirmDialog('Log out?', 'You will need your mobile number and OTP to sign back in.', 'Log out', false, function () {
      UI.authed = false; saveSession(); closeModal(); UI.loginStep = 1;
      location.hash = '#/login';
      render();
      toast('Logged out', 'info');
    });
  }

  /* =========================================================
     Shell
  ========================================================= */
  var NAV = [
    { label: 'Main', items: [
      { key: 'home', label: 'Home', icon: 'home', href: '#/home' },
      { key: 'pos', label: 'POS billing', icon: 'monitor', href: '#/pos' }
    ]},
    { label: 'Sales', items: [
      { key: 'invoices', label: 'Invoices', icon: 'invoice', href: '#/invoices', count: function () { return DB.invoices().filter(function (d) { return !d.draft; }).length; } },
      { key: 'estimates', label: 'Estimates', icon: 'file', href: '#/estimates' },
      { key: 'payments', label: 'Payments', icon: 'card', href: '#/payments' },
      { key: 'customers', label: 'Customers', icon: 'users', href: '#/customers' }
    ]},
    { label: 'Catalog', items: [
      { key: 'products', label: 'Products', icon: 'package', href: '#/products' },
      { key: 'inventory', label: 'Inventory', icon: 'layers', href: '#/inventory', count: function () { return DB.lowStock().length || null; } }
    ]},
    { label: 'Purchases', items: [
      { key: 'purchases', label: 'Purchases', icon: 'bag', href: '#/purchases' },
      { key: 'expenses', label: 'Expenses', icon: 'trendDown', href: '#/expenses' }
    ]},
    { label: 'Business', items: [
      { key: 'reports', label: 'Reports', icon: 'bar', href: '#/reports' },
      { key: 'settings', label: 'Settings', icon: 'settings', href: '#/settings' }
    ]}
  ];
  function navActive(route) {
    var n = route.name;
    if (n === 'invoice' || n === 'invoices') return 'invoices';
    if (n === 'estimate' || n === 'estimates') return 'estimates';
    return n;
  }
  function shell(route, content) {
    var active = navActive(route);
    var company = DB.data().company;
    var navHtml = NAV.map(function (group) {
      return '<div class="nav-label">' + group.label + '</div>' + group.items.map(function (it) {
        var count = it.count ? it.count() : null;
        return '<a class="nav-item ' + (active === it.key ? 'active' : '') + '" href="' + it.href + '">' +
          icon(it.icon) + '<span>' + it.label + '</span>' + (count ? '<span class="count">' + count + '</span>' : '') + '</a>';
      }).join('');
    }).join('');

    return '<div class="app">' +
      (UI.sidebarOpen ? '<div class="scrim" onclick="App.closeSidebar()"></div>' : '') +
      '<aside class="sidebar ' + (UI.sidebarOpen ? 'open' : '') + '">' +
      '<div class="sidebar-top">' +
      '<a class="brand" href="#/home">' + logoMark() + '<div><div class="brand-word">Slap</div><div class="brand-tag">Billing, simplified</div></div></a>' +
      '<button class="company-switch" onclick="App.companyMenu()">' +
      '<span class="company-avatar">' + esc(initials(company.name)) + '</span>' +
      '<span class="company-meta"><b>' + esc(company.name) + '</b><span>GSTIN ' + esc(company.gstin) + '</span></span>' +
      icon('chevronDown') + '</button>' +
      '</div>' +
      '<nav class="nav">' + navHtml + '</nav>' +
      '<div class="sidebar-foot">' +
      '<button class="install-link" onclick="App.promptInstall()" data-install>' + icon('download') + '<span>Install app</span></button>' +
      '<div class="plan-card"><div class="pc-top"><b>Slap Pro</b><span class="plan-pill">ACTIVE</span></div>' +
      '<p>Unlimited invoices, inventory &amp; reports. Renews on 1 Jan.</p>' +
      '<button class="btn" onclick="App.showToast(\'You are on the Pro plan in this demo\',\'info\')">Manage plan</button></div>' +
      '<div class="user-card"><div class="avatar">' + esc(initials(UI.user.name)) + '</div>' +
      '<div class="um"><b>' + esc(UI.user.name) + '</b><span>' + esc(UI.user.role) + ' · ' + esc(UI.user.phone) + '</span></div>' +
      '<button class="icon-btn" onclick="App.profileMenu()" aria-label="Profile">' + icon('more') + '</button></div>' +
      '</div></aside>' +
      '<div class="main">' +
      '<header class="topbar">' +
      '<button class="icon-btn menu-btn" onclick="App.openSidebar()" aria-label="Menu" style="width:36px;height:36px">' + icon('menu') + '</button>' +
      '<button class="searchbar" onclick="App.openSearch()">' + icon('search') + '<span>Search invoices, customers, items…</span><kbd>⌘K</kbd></button>' +
      '<div class="topbar-right">' +
      '<span class="beta"><i></i>All changes saved</span>' +
      '<button class="notif" onclick="App.notifications()" aria-label="Notifications">' + icon('bell') + '<span class="dot"></span></button>' +
      '<button class="top-avatar" onclick="App.profileMenu()" aria-label="Account">' + esc(initials(UI.user.name)) + '</button>' +
      '<button class="btn btn-primary btn-sm" onclick="App.newInvoice()">' + icon('plus') + '<span>New invoice</span></button>' +
      '</div></header>' +
      '<main class="view" id="view">' + content + '</main>' +
      '</div></div>';
  }

  /* =========================================================
     Dashboard
  ========================================================= */
  function chartSvg(series) {
    var w = 700, h = 210, padL = 12, padR = 12, padT = 16, padB = 16;
    var max = Math.max.apply(null, series.map(function (p) { return p.total; }).concat([1]));
    max = max * 1.15;
    var innerW = w - padL - padR, innerH = h - padT - padB;
    var pts = series.map(function (p, i) {
      var x = padL + (series.length === 1 ? innerW / 2 : (i / (series.length - 1)) * innerW);
      var y = padT + innerH - (p.total / max) * innerH;
      return [x, y];
    });
    var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    var area = line + ' L' + pts[pts.length - 1][0].toFixed(1) + ',' + (padT + innerH) + ' L' + pts[0][0].toFixed(1) + ',' + (padT + innerH) + ' Z';
    var grid = '';
    for (var g = 0; g < 4; g++) {
      var gy = padT + (innerH / 3) * g;
      grid += '<line class="gridline" x1="' + padL + '" x2="' + (w - padR) + '" y1="' + gy + '" y2="' + gy + '"/>';
    }
    var dots = pts.map(function (p, i) {
      if (i !== pts.length - 1 && i % Math.ceil(series.length / 7) !== 0) return '';
      return '<circle class="dot" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.2"><title>' + DB.shortDate(series[i].date) + ': ' + DB.formatINR(series[i].total) + '</title></circle>';
    }).join('');
    return '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" role="img" aria-label="Sales trend">' +
      '<defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2754ff" stop-opacity=".22"/><stop offset="100%" stop-color="#2754ff" stop-opacity="0"/></linearGradient></defs>' +
      grid + '<path class="area" d="' + area + '"/><path class="line" d="' + line + '"/>' + dots + '</svg>';
  }

  function homeView() {
    var st = DB.stats(30);
    var company = DB.data().company;
    var recent = DB.invoices().filter(function (d) { return !d.draft; }).sort(function (a, b) { return (b.date + b.number).localeCompare(a.date + a.number); }).slice(0, 5);
    var low = DB.lowStock().slice(0, 4);
    var tops = DB.topCustomers(30).slice(0, 4);
    var activity = DB.data().activity.slice(0, 5);
    var series = st.series;

    var kpis =
      '<div class="grid grid-4 mb16">' +
      '<div class="card kpi"><div class="kpi-top"><span class="kpi-ico">' + icon('trendUp') + '</span><span class="kpi-label">Sales (30 days)</span></div>' +
      '<div class="kpi-value">' + DB.formatINR(st.sales, false) + '</div>' +
      '<div class="kpi-meta"><span class="trend ' + (st.trend >= 0 ? 'up' : 'down') + '">' + icon(st.trend >= 0 ? 'arrowUp' : 'arrowDown') + Math.abs(Math.round(st.trend)) + '%</span> vs previous 30 days</div></div>' +
      '<div class="card kpi red"><div class="kpi-top"><span class="kpi-ico">' + icon('clock') + '</span><span class="kpi-label">To be collected</span></div>' +
      '<div class="kpi-value">' + DB.formatINR(st.outstanding, false) + '</div>' +
      '<div class="kpi-meta">' + (st.overdue > 0 ? '<span class="trend down">' + icon('alert') + DB.formatINR(st.overdue, false) + ' overdue</span>' : '<span class="trend up">' + icon('check') + 'All on time</span>') + '</div></div>' +
      '<div class="card kpi green"><div class="kpi-top"><span class="kpi-ico">' + icon('wallet') + '</span><span class="kpi-label">Cash in hand</span></div>' +
      '<div class="kpi-value">' + DB.formatINR(st.cashInHand, false) + '</div>' +
      '<div class="kpi-meta">Cash payments minus cash expenses</div></div>' +
      '<div class="card kpi amber"><div class="kpi-top"><span class="kpi-ico">' + icon('trendDown') + '</span><span class="kpi-label">Expenses (30 days)</span></div>' +
      '<div class="kpi-value">' + DB.formatINR(st.expenses, false) + '</div>' +
      '<div class="kpi-meta">' + (st.sales > 0 ? Math.round(st.expenses / st.sales * 100) : 0) + '% of sales this month</div></div>' +
      '</div>';

    var quickActions = [
      { icon: 'invoice', label: 'New invoice', sub: 'GST bill in 10s', act: "App.newInvoice()" },
      { icon: 'monitor', label: 'POS billing', sub: 'Counter checkout', act: "App.go('#/pos')" },
      { icon: 'package', label: 'Add product', sub: 'Item + stock', act: "App.productModal()" },
      { icon: 'users', label: 'Add customer', sub: 'Party details', act: "App.customerModal()" },
      { icon: 'trendDown', label: 'Record expense', sub: 'Track spend', act: "App.expenseModal()" },
      { icon: 'bar', label: 'View reports', sub: 'Sales & GST', act: "App.go('#/reports')" }
    ];

    return '<div class="hero"><div class="h-text">' +
      '<h2>' + greeting() + ', ' + esc(UI.user.name.split(' ')[0]) + ' 👋</h2>' +
      '<p>Here\'s what\'s happening at ' + esc(company.name) + ' today, ' + esc(formatDateLong(new Date())) + '. You have <b style="color:var(--ink);font-weight:700">' + DB.formatINR(st.outstanding, false) + '</b> pending to collect.</p></div>' +
      '<div class="h-actions"><button class="btn btn-primary" onclick="App.newInvoice()">' + icon('plus') + 'Create invoice</button>' +
      '<button class="btn btn-ghost" onclick="App.go(\'#/pos\')">' + icon('monitor') + 'Open POS</button></div></div>' +
      kpis +
      '<div class="grid grid-2-1">' +
      '<div class="card list-card"><div class="card-head"><div><h3>Sales overview</h3><div class="sub">Last 30 days · ' + DB.formatINR(st.sales) + '</div></div>' +
      '<div class="right"><span class="badge green">' + icon(st.trend >= 0 ? 'trendUp' : 'trendDown') + Math.abs(Math.round(st.trend)) + '%</span></div></div>' +
      '<div class="card-body" style="padding:10px 16px 14px"><div class="chart-wrap">' + chartSvg(series) + '</div>' +
      '<div class="chart-labels"><span>' + DB.shortDate(series[0].date) + '</span><span>' + DB.shortDate(series[Math.floor(series.length / 2)].date) + '</span><span>Today</span></div></div></div>' +
      '<div class="card list-card"><div class="card-head"><div><h3>Quick actions</h3><div class="sub">Get things done faster</div></div></div>' +
      '<div class="card-body" style="padding:14px"><div class="quick-grid">' + quickActions.map(function (a) {
        return '<button class="quick" onclick="' + a.act + '"><span class="qi">' + icon(a.icon) + '</span><b>' + a.label + '</b><span>' + a.sub + '</span></button>';
      }).join('') + '</div></div></div>' +
      '</div>' +
      '<div class="section-title"><h3>Recent invoices</h3><a class="link" href="#/invoices">View all ' + icon('chevronRight') + '</a></div>' +
      '<div class="card list-card"><div class="table-wrap"><table class="data"><thead><tr><th>Invoice</th><th>Customer</th><th>Date</th><th class="num">Amount</th><th>Status</th><th></th></tr></thead><tbody>' +
      recent.map(function (d) {
        var c = DB.customer(d.customerId);
        var t = DB.docTotals(d);
        return '<tr class="row-link" onclick="App.go(\'#/invoices/' + d.id + '\')"><td><span class="strong">' + esc(d.number) + '</span></td>' +
          '<td><div class="flex gap8">' + avatarHtml(c ? c.name : '?', 26, 'cust-avatar') + '<span>' + esc(c ? c.name : '—') + '</span></div></td>' +
          '<td class="muted">' + DB.relativeDate(d.date) + '</td>' +
          '<td class="num strong">' + DB.formatINR(t.total) + '</td>' +
          '<td>' + statusBadge(DB.docStatus(d)) + '</td>' +
          '<td class="actions"><span class="icon-btn">' + icon('chevronRight') + '</span></td></tr>';
      }).join('') + '</tbody></table></div></div>' +
      '<div class="grid grid-3 mt16">' +
      '<div class="card list-card"><div class="card-head"><div><h3>Low stock</h3><div class="sub">' + DB.lowStock().length + ' items need attention</div></div><a class="link" href="#/inventory">View</a></div>' +
      '<div class="mini-list">' + (low.length ? low.map(function (p) {
        var pct = p.stock === 0 ? 0 : Math.min(100, Math.round(p.stock / Math.max(p.lowAt * 2, 1) * 100));
        return '<div class="mini-row" onclick="App.go(\'#/inventory\')"><span class="mi">' + icon('package') + '</span><div class="mm"><b>' + esc(p.name) + '</b><span>' + esc(p.sku) + '</span><div class="stock-line ' + (p.stock === 0 ? 'out' : 'low') + '"><i style="width:' + pct + '%"></i></div></div><div class="mr ' + (p.stock === 0 ? 'text-red' : 'text-amber') + '">' + p.stock + '<small>left</small></div></div>';
      }).join('') : emptyState('check', 'All stocked up', 'No items below their low-stock level.')) + '</div></div>' +
      '<div class="card list-card"><div class="card-head"><div><h3>Top customers</h3><div class="sub">By sales · last 30 days</div></div><a class="link" href="#/customers">View</a></div>' +
      '<div class="mini-list">' + tops.map(function (t) {
        var c = DB.customer(t.customerId);
        if (!c) return '';
        return '<div class="mini-row" onclick="App.go(\'#/customers/' + t.customerId + '\')">' + avatarHtml(c.name, 34) + '<div class="mm"><b>' + esc(c.name) + '</b><span>' + t.count + ' invoice' + (t.count === 1 ? '' : 's') + '</span></div><div class="mr">' + DB.formatINR(t.sales, false) + '</div></div>';
      }).join('') + '</div></div>' +
      '<div class="card list-card"><div class="card-head"><div><h3>Activity</h3><div class="sub">Latest updates</div></div><button class="icon-btn" onclick="App.notifications()">' + icon('bell') + '</button></div>' +
      '<div class="mini-list">' + activity.map(function (a) {
        var ic = a.kind === 'payment' ? 'card' : a.kind === 'stock' ? 'alert' : a.kind === 'purchase' ? 'bag' : 'invoice';
        return '<div class="mini-row"><span class="mi">' + icon(ic) + '</span><div class="mm"><b style="font-weight:550;font-size:12.2px;white-space:normal;line-height:1.35">' + esc(a.text) + '</b><span>' + DB.relativeDate(a.date) + '</span></div></div>';
      }).join('') + '</div></div>' +
      '</div>';
  }

  /* =========================================================
     Invoices / Estimates list
  ========================================================= */
  function listView(kind) {
    var isEstimate = kind === 'estimates';
    var type = isEstimate ? 'estimate' : 'invoice';
    var base = isEstimate ? '#/estimates' : '#/invoices';
    var all = DB.docs(type).filter(function (d) { return !d.draft; }).sort(function (a, b) {
      return (b.date + b.number).localeCompare(a.date + a.number);
    });
    var drafts = DB.docs(type).filter(function (d) { return d.draft; });
    var tabs = isEstimate
      ? [['all', 'All', all.length], ['open', 'Open', all.filter(function (d) { return DB.docStatus(d) === 'open'; }).length], ['draft', 'Drafts', drafts.length]]
      : [['all', 'All', all.length], ['unpaid', 'Unpaid', all.filter(function (d) { var s = DB.docStatus(d); return s === 'unpaid' || s === 'partial'; }).length], ['overdue', 'Overdue', all.filter(function (d) { return DB.docStatus(d) === 'overdue'; }).length], ['paid', 'Paid', all.filter(function (d) { return DB.docStatus(d) === 'paid'; }).length], ['draft', 'Drafts', drafts.length]];
    var validTabs = tabs.map(function (t) { return t[0]; });
    if (validTabs.indexOf(UI.invoiceTab) === -1) UI.invoiceTab = 'all';
    var tab = UI.invoiceTab;
    var rows = all.slice();
    if (tab === 'paid') rows = rows.filter(function (d) { return DB.docStatus(d) === 'paid'; });
    else if (tab === 'unpaid') rows = rows.filter(function (d) { var s = DB.docStatus(d); return s === 'unpaid' || s === 'partial'; });
    else if (tab === 'overdue') rows = rows.filter(function (d) { return DB.docStatus(d) === 'overdue'; });
    else if (tab === 'open') rows = rows.filter(function (d) { return DB.docStatus(d) === 'open'; });
    else if (tab === 'draft') rows = drafts;
    if (UI.invoiceQuery) {
      var q = UI.invoiceQuery.toLowerCase();
      rows = rows.filter(function (d) {
        var p = DB.party(d);
        return (d.number + ' ' + (p ? p.name : '')).toLowerCase().indexOf(q) > -1;
      });
    }
    var totals = all.reduce(function (s, d) { return s + DB.docTotals(d).total; }, 0);
    var outstanding = rows.reduce(function (s, d) { var b = DB.docBalance(d); return s + (b > 0 ? b : 0); }, 0);
    var convertedDocs = all.filter(function (d) { return !!d.converted; });

    return '<div class="page-head"><div class="ph-text">' +
      '<div class="crumb"><a href="#/home">Home</a>' + icon('chevronRight') + '<span>' + (isEstimate ? 'Estimates' : 'Invoices') + '</span></div>' +
      '<h1 class="page-title">' + (isEstimate ? 'Estimates & quotations' : 'Invoices') + '</h1>' +
      '<p class="page-sub">' + (isEstimate ? 'Send quotes that convert into invoices in one click.' : 'Create GST invoices, share them and track every payment.') + '</p></div>' +
      '<div class="page-actions"><button class="btn btn-outline" onclick="App.exportDocs(\'' + type + '\')">' + icon('download') + 'Export CSV</button>' +
      '<button class="btn btn-primary" onclick="App.newInvoice(\'' + type + '\')">' + icon('plus') + (isEstimate ? 'New estimate' : 'New invoice') + '</button></div></div>' +

      '<div class="grid grid-3 mb16">' +
      '<div class="card rep-tile"><div class="rl">' + (isEstimate ? 'Quoted value' : 'Total invoiced') + '</div><div class="rv">' + DB.formatINR(totals, false) + '</div><div class="rs">' + all.length + ' document' + (all.length === 1 ? '' : 's') + '</div></div>' +
      '<div class="card rep-tile"><div class="rl">' + (isEstimate ? 'Open quotes' : 'To be collected') + '</div><div class="rv ' + (outstanding > 0 ? 'text-amber' : 'text-green') + '">' + DB.formatINR(outstanding, false) + '</div><div class="rs">From the documents shown below</div></div>' +
      '<div class="card rep-tile"><div class="rl">' + (isEstimate ? 'Converted' : 'Collected') + '</div><div class="rv text-green">' + DB.formatINR(isEstimate ? convertedDocs.reduce(function (s, d) { return s + DB.docTotals(d).total; }, 0) : all.reduce(function (s, d) { return s + DB.docPaid(d); }, 0), false) + '</div><div class="rs">' + (isEstimate ? convertedDocs.length + ' estimate' + (convertedDocs.length === 1 ? '' : 's') + ' converted' : 'All time payments received') + '</div></div>' +
      '</div>' +

      '<div class="toolbar"><div class="tabs">' + tabs.map(function (t) {
        return '<button class="tab ' + (tab === t[0] ? 'active' : '') + '" onclick="App.setInvoiceTab(\'' + t[0] + '\')">' + t[1] + ' <span class="tcount">' + t[2] + '</span></button>';
      }).join('') + '</div>' +
      '<div class="spacer"></div>' +
      '<div class="search-sm">' + icon('search') + '<input id="doc-search" class="input" placeholder="Search by number or customer" value="' + attr(UI.invoiceQuery) + '" oninput="App.filterDocs(this.value)" /></div></div>' +

      '<div class="card list-card"><div class="table-wrap"><table class="data"><thead><tr>' +
      '<th>' + (isEstimate ? 'Estimate' : 'Invoice') + '</th><th>Customer</th><th>Date</th><th>Due</th><th class="num">Amount</th><th>Status</th><th></th></tr></thead><tbody id="docs-body">' +
      (rows.length ? rows.map(function (d) {
        var p = DB.party(d);
        var t = DB.docTotals(d);
        var st = DB.docStatus(d);
        return '<tr class="row-link doc-row" data-hay="' + attr(((d.number || '') + ' ' + (p ? p.name : '')).toLowerCase()) + '" onclick="App.openDoc(\'' + type + '\',\'' + d.id + '\')">' +
          '<td><span class="strong">' + esc(d.number) + '</span>' + (d.draft ? ' <span class="badge gray">Draft</span>' : '') + '</td>' +
          '<td><div class="flex gap8">' + avatarHtml(p ? p.name : '?', 26, 'cust-avatar') + '<span>' + esc(p ? p.name : '—') + '</span></div></td>' +
          '<td class="muted nowrap">' + DB.prettyDate(d.date) + '</td>' +
          '<td class="muted nowrap">' + (isEstimate ? '—' : DB.prettyDate(d.dueDate)) + '</td>' +
          '<td class="num strong">' + DB.formatINR(t.total) + '</td>' +
          '<td>' + (isEstimate ? '<span class="badge ' + (st === 'converted' ? 'green' : 'blue') + '">' + (st === 'converted' ? 'Converted' : 'Open') + '</span>' : statusBadge(st)) + '</td>' +
          '<td class="actions" onclick="event.stopPropagation()">' +
          '<button class="icon-btn" title="View" onclick="App.openDoc(\'' + type + '\',\'' + d.id + '\')">' + icon('eye') + '</button>' +
          '<button class="icon-btn" title="Edit" onclick="App.editDoc(\'' + type + '\',\'' + d.id + '\')">' + icon('edit') + '</button>' +
          '<button class="icon-btn" title="Delete" onclick="App.deleteDoc(\'' + d.id + '\')">' + icon('trash') + '</button></td></tr>';
      }).join('') : '<tr><td colspan="7">' + emptyState(isEstimate ? 'file' : 'invoice', isEstimate ? 'No estimates yet' : 'No invoices yet', 'Create your first ' + (isEstimate ? 'estimate' : 'invoice') + ' — it takes 10 seconds.', '<button class="btn btn-primary btn-sm" onclick="App.newInvoice(\'' + type + '\')">' + icon('plus') + 'Create ' + (isEstimate ? 'estimate' : 'invoice') + '</button>') + '</td></tr>') +
      '</tbody></table></div></div>';
  }

  function setInvoiceTab(t) { UI.invoiceTab = t; render(); }
  function filterDocs(v) {
    UI.invoiceQuery = v;
    var q = v.toLowerCase();
    qa(document, '#docs-body .doc-row').forEach(function (tr) {
      tr.style.display = tr.getAttribute('data-hay').indexOf(q) > -1 ? '' : 'none';
    });
  }
  function openDoc(type, id) { go((type === 'estimate' ? '#/estimates/' : '#/invoices/') + id); }
  function editDoc(type, id) { go((type === 'estimate' ? '#/estimates/' : '#/invoices/') + id + '/edit'); }
  function exportDocs(type) {
    var rows = DB.docs(type).map(function (d) {
      var p = DB.party(d), t = DB.docTotals(d);
      return { Number: d.number, Party: p ? p.name : '', Date: d.date, Due: d.dueDate || '', Total: t.total.toFixed(2), Paid: DB.docPaid(d).toFixed(2), Balance: DB.docBalance(d).toFixed(2), Status: DB.docStatus(d) };
    });
    DB.exportCsv(type + 's.csv', rows);
    toast('CSV exported');
  }

  /* =========================================================
     Invoice editor
  ========================================================= */
  function blankItem() {
    return { productId: null, name: '', hsn: '', qty: 1, rate: 0, disc: 0, tax: 18, unit: 'pc' };
  }
  function startEditor(type, doc, query) {
    if (doc) {
      UI.editor = JSON.parse(JSON.stringify(doc));
      UI.editor._isNew = false;
    } else {
      var cid = (query && query.customer) || 'c6';
      UI.editor = {
        id: null, _isNew: true, type: type || 'invoice',
        number: DB.nextNumber(type || 'invoice'),
        customerId: cid,
        date: DB.today(),
        dueDate: type === 'estimate' ? DB.addDays(DB.today(), 15) : DB.addDays(DB.today(), 15),
        items: [blankItem()],
        extraDiscount: 0,
        notes: '',
        payments: [],
        draft: false,
        stockApplied: true
      };
    }
    render();
  }
  function newInvoice(type) {
    var route = currentRoute();
    var kind = typeof type === 'string' ? type : 'invoice';
    if (kind === 'estimate') go('#/estimates/new');
    else go('#/invoices/new');
  }

  function editorView() {
    var ed = UI.editor;
    if (!ed) return emptyState('invoice', 'Nothing to edit', 'Start a new invoice instead.');
    var isEstimate = ed.type === 'estimate';
    var customer = DB.customer(ed.customerId);
    var customers = DB.data().customers;
    var products = DB.data().products;
    var totals = DB.docTotals(ed);
    var labels = taxLabels(ed);
    var base = isEstimate ? '#/estimates' : '#/invoices';

    var productOptions = '<option value="">Choose from catalog…</option>' + products.map(function (p) {
      return '<option value="' + p.id + '">' + esc(p.name) + ' — ' + DB.formatINR(p.price) + '</option>';
    }).join('');

    var rows = ed.items.map(function (it, i) {
      var amount = (Number(it.qty) || 0) * (Number(it.rate) || 0) * (1 - (Number(it.disc) || 0) / 100);
      return '<tr class="item-row" data-i="' + i + '" data-pid="' + attr(it.productId || '') + '">' +
        '<td style="min-width:210px"><div class="item-desc">' +
        '<input class="input" data-f="name" placeholder="Item name or service" value="' + attr(it.name) + '" oninput="App.recalcEditor()" />' +
        '<select class="mini-select select" onchange="App.pickProduct(this)">' + productOptions + '</select>' +
        '</div></td>' +
        '<td style="width:86px"><input class="input" data-f="hsn" placeholder="HSN" value="' + attr(it.hsn) + '" /></td>' +
        '<td style="width:74px"><input class="input" data-f="qty" type="number" min="0" step="1" value="' + attr(it.qty) + '" oninput="App.recalcEditor()" /></td>' +
        '<td style="width:96px"><input class="input" data-f="rate" type="number" min="0" step="0.01" value="' + attr(it.rate) + '" oninput="App.recalcEditor()" /></td>' +
        '<td style="width:74px"><input class="input" data-f="disc" type="number" min="0" max="100" step="0.01" value="' + attr(it.disc) + '" oninput="App.recalcEditor()" /></td>' +
        '<td style="width:74px"><input class="input" data-f="tax" type="number" min="0" step="0.01" value="' + attr(it.tax) + '" oninput="App.recalcEditor()" /></td>' +
        '<td class="line-amt" data-amt>' + DB.formatINR(amount) + '</td>' +
        '<td><button class="del" title="Remove" onclick="App.removeRow(' + i + ')">' + icon('trash') + '</button></td></tr>';
    }).join('');

    var custMeta = customer
      ? '<div class="flex gap8 mt12" style="flex-wrap:wrap"><span class="badge gray">' + esc(customer.phone || 'No phone') + '</span>' +
        (customer.gstin ? '<span class="badge gray">GSTIN ' + esc(customer.gstin) + '</span>' : '<span class="badge amber">Unregistered</span>') +
        '<span class="badge gray">' + esc(customer.city || '') + '</span>' +
        '<span class="badge ' + (DB.customerBalance(customer.id) > 0 ? 'red' : 'green') + '">Balance ' + DB.formatINR(DB.customerBalance(customer.id)) + '</span></div>'
      : '';

    return '<div class="page-head"><div class="ph-text">' +
      '<div class="crumb"><a href="' + base + '">' + (isEstimate ? 'Estimates' : 'Invoices') + '</a>' + icon('chevronRight') + '<span>' + (ed._isNew ? 'New ' + (isEstimate ? 'estimate' : 'invoice') : esc(ed.number)) + '</span></div>' +
      '<h1 class="page-title">' + (isEstimate ? 'New estimate' : ed._isNew ? 'New invoice' : 'Edit invoice') + '</h1>' +
      '<p class="page-sub">' + (ed._isNew ? 'Add a customer, pick items and you\'re done. Taxes are calculated automatically.' : 'Update the details below and save your changes.') + '</p></div>' +
      '<div class="page-actions"><button class="btn btn-outline" onclick="App.cancelEditor()">Cancel</button>' +
      '<button class="btn btn-outline" onclick="App.saveEditor(true)">' + icon('save') + 'Save draft</button>' +
      '<button class="btn btn-primary" onclick="App.saveEditor(false)">' + icon('check') + (isEstimate ? 'Save estimate' : 'Save & preview') + '</button></div></div>' +

      '<div class="editor-layout"><div style="display:flex;flex-direction:column;gap:16px;min-width:0">' +

      '<div class="card"><div class="card-head"><h3>Customer details</h3><div class="right"><button class="btn btn-ghost btn-sm" onclick="App.customerModal(null,true)">' + icon('plus') + 'New customer</button></div></div>' +
      '<div class="card-body"><div class="form-grid"><div class="field"><label>Bill to</label><select class="select" id="ed-customer" onchange="App.editorCustomer(this.value)">' +
      customers.map(function (c) { return '<option value="' + c.id + '" ' + (c.id === ed.customerId ? 'selected' : '') + '>' + esc(c.name) + (c.gstin ? '' : ' (Unregistered)') + '</option>'; }).join('') +
      '</select></div><div class="field"><label>Invoice number</label><input class="input" value="' + attr(ed.number) + '" id="ed-number" oninput="App.editorField(\'number\',this.value)" /></div></div>' +
      custMeta + '</div></div>' +

      '<div class="card"><div class="card-head"><h3>Invoice details</h3></div><div class="card-body"><div class="form-grid three">' +
      '<div class="field"><label>' + (isEstimate ? 'Estimate date' : 'Invoice date') + '</label><input class="input" type="date" value="' + attr(ed.date) + '" id="ed-date" onchange="App.editorField(\'date\',this.value)" /></div>' +
      '<div class="field"><label>' + (isEstimate ? 'Valid until' : 'Due date') + '</label><input class="input" type="date" value="' + attr(ed.dueDate) + '" id="ed-due" onchange="App.editorField(\'dueDate\',this.value)" /></div>' +
      '<div class="field"><label>Payment terms</label><select class="select" onchange="App.setTerms(this.value)"><option value="15">Net 15 days</option><option value="30">Net 30 days</option><option value="0">Due on receipt</option><option value="7">Net 7 days</option></select></div>' +
      '</div></div></div>' +

      '<div class="card"><div class="card-head"><h3>Items</h3><div class="right"><span class="badge gray">' + ed.items.length + ' item' + (ed.items.length === 1 ? '' : 's') + '</span></div></div>' +
      '<div class="card-body" style="padding:16px"><div class="table-wrap"><table class="items-table"><thead><tr><th>Item</th><th>HSN/SAC</th><th>Qty</th><th>Rate</th><th>Disc %</th><th>GST %</th><th class="num">Amount</th><th></th></tr></thead>' +
      '<tbody id="items-body">' + rows + '</tbody></table></div>' +
      '<div class="items-foot"><button class="add-item" onclick="App.addRow()">' + icon('plus') + 'Add line item</button>' +
      '<button class="btn btn-ghost btn-sm" onclick="App.scanBill()">' + icon('scan') + 'Scan bill with Slap AI</button></div></div></div>' +

      '<div class="card"><div class="card-head"><h3>Notes & terms</h3></div><div class="card-body"><div class="form-grid">' +
      '<div class="field"><label>Notes for your customer</label><textarea class="textarea" id="ed-notes" placeholder="Thank you for your business!" oninput="App.editorField(\'notes\',this.value)">' + esc(ed.notes || '') + '</textarea></div>' +
      '<div class="field"><label>Terms & conditions</label><textarea class="textarea" id="ed-terms">' + esc(DB.data().company.terms) + '</textarea><span class="hint">Shown at the bottom of the invoice.</span></div>' +
      '</div></div></div>' +
      '</div>' +

      '<div class="editor-side"><div class="card summary"><h4>Summary</h4>' +
      '<div class="sum-row"><span>Subtotal</span><b id="sum-subtotal">' + DB.formatINR(totals.subtotal) + '</b></div>' +
      '<div class="sum-row"><span>Item discount</span><b id="sum-idisc" class="text-green">− ' + DB.formatINR(totals.itemDiscount) + '</b></div>' +
      '<div class="sum-row muted"><span>Taxable amount</span><b id="sum-taxable">' + DB.formatINR(totals.taxable) + '</b></div>' +
      '<div class="sum-row"><span id="tax-l1">' + labels.l1 + '</span><b id="sum-cgst">' + DB.formatINR(labels.v1) + '</b></div>' +
      '<div class="sum-row"><span id="tax-l2">' + labels.l2 + '</span><b id="sum-sgst">' + DB.formatINR(labels.v2) + '</b></div>' +
      '<div class="sum-row"><span>Extra discount</span><span class="input-group" style="width:100px;height:30px"><span class="prefix" style="padding-left:8px;font-size:11px">₹</span><input type="number" min="0" value="' + attr(ed.extraDiscount || 0) + '" id="ed-extra" style="height:30px;font-size:12px;padding:0 6px 0 2px" oninput="App.recalcEditor()" /></span></div>' +
      '<div class="sum-row muted"><span>Round off</span><b id="sum-round">' + DB.formatINR(totals.roundOff) + '</b></div>' +
      '<div class="sum-row total"><span>Total</span><b id="sum-total">' + DB.formatINR(totals.total) + '</b></div>' +
      '<div class="due-pill">' + icon('calendar') + '<span id="due-pill-text">' + DB.dueLabel(ed) + '</span></div>' +
      '<div class="sum-note">' + (isEstimate ? 'This estimate can be converted into a tax invoice in one click.' : 'Tax is calculated from each item\'s GST rate. ' + (totals.interState ? 'Inter-state supply — IGST applies.' : 'Intra-state supply — CGST + SGST apply.')) + '</div>' +
      '</div>' +
      '<div class="card" style="padding:14px"><button class="btn btn-primary btn-block" onclick="App.saveEditor(false)">' + icon('check') + (isEstimate ? 'Save estimate' : 'Save & preview') + '</button>' +
      '<button class="btn btn-outline btn-block mt8" onclick="App.saveEditor(true)">' + icon('save') + 'Save as draft</button>' +
      '<p style="font-size:10.5px;color:var(--faint);text-align:center;margin:10px 0 0">You can share or print right after saving.</p></div>' +
      '</div></div>';
  }

  function taxLabels(doc) {
    var t = DB.docTotals(doc);
    if (t.interState) return { l1: 'IGST', l2: '—', v1: t.igst, v2: 0 };
    return { l1: 'CGST', l2: 'SGST', v1: t.cgst, v2: t.sgst };
  }

  function editorField(key, val) {
    if (!UI.editor) return;
    UI.editor[key] = val;
    if (key === 'date' || key === 'dueDate') {
      var el = document.getElementById('due-pill-text');
      if (el) el.textContent = DB.dueLabel(UI.editor);
    }
  }
  function setTerms(days) {
    if (!UI.editor) return;
    UI.editor.dueDate = DB.addDays(UI.editor.date, Number(days));
    var inp = document.getElementById('ed-due');
    if (inp) inp.value = UI.editor.dueDate;
    var el = document.getElementById('due-pill-text');
    if (el) el.textContent = DB.dueLabel(UI.editor);
  }
  function editorCustomer(id) {
    if (!UI.editor) return;
    UI.editor.customerId = id;
    render();
  }
  function readRows() {
    var items = [];
    qa(document, '#items-body tr').forEach(function (tr) {
      var get = function (f) { var el = tr.querySelector('[data-f="' + f + '"]'); return el ? el.value : ''; };
      var name = get('name').trim();
      var qty = Number(get('qty')) || 0;
      if (!name && !qty) return;
      items.push({
        productId: tr.getAttribute('data-pid') || null,
        name: name || 'Item',
        hsn: get('hsn').trim(),
        qty: qty,
        rate: Number(get('rate')) || 0,
        disc: Number(get('disc')) || 0,
        tax: Number(get('tax')) || 0,
        unit: tr.getAttribute('data-unit') || 'pc'
      });
    });
    return items;
  }
  function recalcEditor() {
    if (!UI.editor) return;
    var items = readRows();
    var extraEl = document.getElementById('ed-extra');
    var ed = Object.assign({}, UI.editor, { items: items, extraDiscount: extraEl ? Number(extraEl.value) || 0 : 0 });
    var totals = DB.docTotals(ed);
    var labels = taxLabels(ed);
    qa(document, '#items-body tr').forEach(function (tr) {
      var qty = Number((tr.querySelector('[data-f="qty"]') || {}).value) || 0;
      var rate = Number((tr.querySelector('[data-f="rate"]') || {}).value) || 0;
      var disc = Number((tr.querySelector('[data-f="disc"]') || {}).value) || 0;
      var amt = tr.querySelector('[data-amt]');
      if (amt) amt.textContent = DB.formatINR(qty * rate * (1 - disc / 100));
    });
    var set = function (id, val) { var el = document.getElementById(id); if (el) el.textContent = val; };
    set('sum-subtotal', DB.formatINR(totals.subtotal));
    set('sum-idisc', '− ' + DB.formatINR(totals.itemDiscount));
    set('sum-taxable', DB.formatINR(totals.taxable));
    set('sum-cgst', DB.formatINR(labels.v1));
    set('sum-sgst', DB.formatINR(labels.v2));
    set('sum-round', DB.formatINR(totals.roundOff));
    set('sum-total', DB.formatINR(totals.total));
    set('tax-l1', labels.l1);
    set('tax-l2', labels.l2);
    var dueEl = document.getElementById('due-pill-text');
    if (dueEl) dueEl.textContent = DB.dueLabel(ed);
    UI.editor.items = items;
    UI.editor.extraDiscount = ed.extraDiscount;
  }
  function addRow() {
    recalcEditor();
    UI.editor.items.push(blankItem());
    render();
    var rowsEls = qa(document, '#items-body tr');
    var last = rowsEls[rowsEls.length - 1];
    if (last) { var f = last.querySelector('[data-f="name"]'); if (f) f.focus(); }
  }
  function removeRow(i) {
    recalcEditor();
    if (UI.editor.items.length <= 1) { UI.editor.items = [blankItem()]; }
    else UI.editor.items.splice(i, 1);
    render();
  }
  function pickProduct(sel) {
    var tr = sel.closest('tr');
    var p = DB.product(sel.value);
    if (!p || !tr) return;
    tr.setAttribute('data-pid', p.id);
    tr.setAttribute('data-unit', p.unit || 'pc');
    var name = tr.querySelector('[data-f="name"]');
    var hsn = tr.querySelector('[data-f="hsn"]');
    var rate = tr.querySelector('[data-f="rate"]');
    var tax = tr.querySelector('[data-f="tax"]');
    if (name) name.value = p.name;
    if (hsn) hsn.value = p.hsn || '';
    if (rate) rate.value = p.price;
    if (tax) tax.value = p.tax;
    if (p.stock !== null && p.stock <= 0) toast(p.name + ' is out of stock — you can still bill it', 'info');
    recalcEditor();
  }
  function scanBill() {
    openModal(
      modalHead('Slap AI — scan a bill', 'Turn a photo or PDF into line items automatically.') +
      '<div class="modal-body"><div style="border:1.5px dashed var(--line-2);border-radius:12px;padding:30px 20px;text-align:center;background:#fafafa">' +
      '<div style="width:46px;height:46px;border-radius:12px;background:var(--brand-soft);display:grid;place-items:center;margin:0 auto 11px;color:var(--brand)">' + icon('scan') + '</div>' +
      '<b style="font-size:13.5px">Drop a bill photo or PDF</b><p style="font-size:12px;color:var(--muted);margin:5px 0 0">JPG, PNG or PDF up to 10 MB</p>' +
      '<button class="btn btn-soft btn-sm mt12" onclick="App.closeModal();App.simulateScan()">Try with a sample bill</button></div>' +
      '<p style="font-size:11px;color:var(--faint);margin:12px 2px 4px">This demo simulates extraction. No file leaves your browser.</p></div>' +
      '<div class="modal-foot"><div class="spacer"></div><button class="btn btn-outline" onclick="App.closeModal()">Cancel</button></div>',
      { maxWidth: 480 });
  }
  function simulateScan() {
    var p = DB.data().products[0];
    openModal(
      modalHead('3 items found', 'Review the extracted line items before adding them.') +
      '<div class="modal-body"><div class="info-banner mb12">' + icon('sparkles') + '<span>Extracted from <b>bill-sample.jpg</b> with 98% confidence.</span></div>' +
      [['Aashirvaad Atta 5kg', '2 × ₹285', '5%'], ['Fortune Sunflower Oil 1L', '1 × ₹145', '5%'], ['Tata Salt 1kg', '4 × ₹28', '5%']].map(function (r) {
        return '<div class="ledger-row"><span class="li" style="background:var(--brand-soft);color:var(--brand)">' + icon('package') + '</span><div class="lm"><b>' + r[0] + '</b><span>' + r[2] + ' GST</span></div><div class="lr">' + r[1] + '</div></div>';
      }).join('') + '</div>' +
      '<div class="modal-foot"><div class="spacer"></div><button class="btn btn-outline" onclick="App.closeModal()">Discard</button><button class="btn btn-primary" onclick="App.applyScan()">Add 3 items</button></div>',
      { cls: '' });
  }
  function applyScan() {
    recalcEditor();
    ['p1', 'p3', 'p2'].forEach(function (pid) {
      var p = DB.product(pid);
      if (!p) return;
      var qty = pid === 'p1' ? 2 : pid === 'p3' ? 1 : 4;
      UI.editor.items.push({ productId: p.id, name: p.name, hsn: p.hsn, qty: qty, rate: p.price, disc: 0, tax: p.tax, unit: p.unit });
    });
    closeModal(); render(); toast('3 items added from the scanned bill');
  }
  function saveEditor(asDraft) {
    if (!UI.editor) return;
    recalcEditor();
    var ed = UI.editor;
    if (!ed.customerId) { toast('Select a customer first', 'error'); return; }
    var items = ed.items.filter(function (it) { return it.name && Number(it.qty) > 0; });
    if (!items.length) { toast('Add at least one item with quantity', 'error'); return; }
    var termsEl = document.getElementById('ed-terms');
    var existing = ed.id ? DB.docById(ed.id) : null;
    var doc = {
      id: ed.id || DB.uid('d'),
      type: ed.type || 'invoice',
      number: (document.getElementById('ed-number') || {}).value || ed.number,
      customerId: ed.customerId,
      vendorId: ed.vendorId || null,
      date: ed.date,
      dueDate: ed.dueDate,
      items: items,
      extraDiscount: Number(ed.extraDiscount) || 0,
      notes: ed.notes || '',
      terms: termsEl ? termsEl.value : '',
      payments: (existing || ed).payments || [],
      draft: !!asDraft,
      stockApplied: existing ? existing.stockApplied : false,
      createdAt: (existing || ed).createdAt || new Date().toISOString()
    };
    if (ed._isNew) {
      DB.addDocument(doc);
      toast(asDraft ? 'Draft saved' : (doc.type === 'estimate' ? 'Estimate saved' : 'Invoice ' + doc.number + ' created'));
    } else {
      DB.updateDocument(doc);
      toast('Changes saved');
    }
    UI.editor = null;
    var base = doc.type === 'estimate' ? '#/estimates/' : '#/invoices/';
    go(base + doc.id);
  }
  function cancelEditor() {
    var ed = UI.editor;
    var back = ed && ed.type === 'estimate' ? '#/estimates' : '#/invoices';
    UI.editor = null;
    go(back);
  }
  function deleteDoc(id, afterDelete) {
    var doc = DB.docById(id);
    if (!doc) return;
    confirmDialog('Delete ' + doc.number + '?', 'This will permanently remove this document. Stock effects for this demo will be reversed.', 'Delete', true, function () {
      DB.deleteDocument(id);
      closeModal();
      toast('Deleted ' + doc.number);
      if (afterDelete) afterDelete(); else go(doc.type === 'estimate' ? '#/estimates' : '#/invoices');
    });
  }
  function duplicateDoc(id) {
    var doc = DB.docById(id);
    if (!doc) return;
    var copy = JSON.parse(JSON.stringify(doc));
    copy.id = null; copy._isNew = true;
    copy.number = DB.nextNumber(doc.type);
    copy.date = DB.today();
    copy.dueDate = DB.addDays(DB.today(), 15);
    copy.payments = [];
    copy.draft = true;
    copy.stockApplied = true;
    UI.editor = copy;
    go(doc.type === 'estimate' ? '#/estimates/new' : '#/invoices/new');
  }

  /* =========================================================
     Document preview / paper
  ========================================================= */
  function paperHtml(doc) {
    var company = DB.data().company;
    var party = DB.party(doc);
    var t = DB.docTotals(doc);
    var status = DB.docStatus(doc);
    var isEstimate = doc.type === 'estimate';
    var isPurchase = doc.type === 'purchase';
    var labels = taxLabels(doc);
    var partyLabel = isPurchase ? 'Vendor' : 'Bill to';
    var address = party ? [party.address, party.city, party.state, party.pincode].filter(Boolean).join(', ') : '';

    var lines = doc.items.map(function (it, i) {
      var base = (Number(it.qty) || 0) * (Number(it.rate) || 0);
      var d = base * (Number(it.disc) || 0) / 100;
      var taxable = base - d;
      var tax = taxable * (Number(it.tax) || 0) / 100;
      return '<tr><td style="padding-left:10px"><div class="p-itemname">' + esc(it.name) + '</div>' +
        (it.hsn ? '<div class="p-itemsub">HSN ' + esc(it.hsn) + (it.unit ? ' · ' + esc(it.unit) : '') + '</div>' : '') + '</td>' +
        '<td class="num">' + esc(it.hsn || '—') + '</td>' +
        '<td class="num">' + DB.formatNum(it.qty) + '</td>' +
        '<td class="num">' + DB.formatINR(it.rate) + '</td>' +
        '<td class="num">' + DB.formatNum(it.disc) + '%</td>' +
        '<td class="num">' + DB.formatNum(it.tax) + '%</td>' +
        '<td class="num">' + DB.formatINR(taxable + tax) + '</td></tr>';
    }).join('');

    return '<div class="paper-shell"><div class="paper" id="invoice-paper">' +
      '<div class="p-ribbon"></div>' +
      '<div class="p-head"><div class="p-brand"><div class="p-logo">' + icon('bolt') + '</div><div>' +
      '<div class="p-cname">' + esc(company.name) + '</div>' +
      '<div class="p-cmeta">' + esc(company.address) + '<br>' + esc(company.city) + ' ' + esc(company.pincode) + ', ' + esc(company.state) + '<br>' +
      'GSTIN: ' + esc(company.gstin) + ' · ' + esc(company.phone) + '<br>' + esc(company.email) + '</div></div></div>' +
      '<div class="p-doc"><div class="p-doctype">' + (isEstimate ? 'Estimate / Quotation' : isPurchase ? 'Purchase Bill' : 'Tax Invoice') + '</div>' +
      '<div class="p-docno">' + esc(doc.number) + '</div>' +
      '<div class="p-status ' + status + '">' + (isEstimate ? (status === 'converted' ? 'Converted' : 'Open') : (status === 'partial' ? 'Part paid' : status)) + '</div></div></div>' +

      '<div class="p-info"><div><div class="pi-label">' + partyLabel + '</div>' +
      (party ? '<b>' + esc(party.name) + '</b><div class="pi-line">' + (address ? esc(address) + '<br>' : '') + (party.gstin ? 'GSTIN: ' + esc(party.gstin) + '<br>' : '') + (party.phone ? esc(party.phone) : '') + '</div>' : '<b>—</b>') +
      '</div>' +
      '<div><div class="pi-label">Document details</div><div class="pi-line">' +
      'Date: <b>' + DB.prettyDate(doc.date) + '</b><br>' +
      (isEstimate ? 'Valid until: ' : 'Due date: ') + '<b>' + DB.prettyDate(doc.dueDate) + '</b><br>' +
      'Place of supply: ' + esc(party && party.state ? party.state : company.state) + '</div></div>' +
      '<div><div class="pi-label">Payment details</div><div class="pi-line">' +
      esc(company.bank || '') + '<br>' +
      (company.upi ? 'UPI: <b>' + esc(company.upi) + '</b>' : '') + '</div></div></div>' +

      '<table><thead><tr><th>Description</th><th class="num">HSN/SAC</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Disc</th><th class="num">GST</th><th class="num">Amount</th></tr></thead>' +
      '<tbody>' + lines + '</tbody></table>' +

      '<div class="p-totalswrap"><div class="p-totals">' +
      '<div class="p-trow"><span>Subtotal</span><b>' + DB.formatINR(t.subtotal) + '</b></div>' +
      (t.itemDiscount > 0 ? '<div class="p-trow"><span>Discount</span><b>− ' + DB.formatINR(t.itemDiscount) + '</b></div>' : '') +
      '<div class="p-trow"><span>Taxable amount</span><b>' + DB.formatINR(t.taxable) + '</b></div>' +
      (t.interState
        ? '<div class="p-trow"><span>IGST</span><b>' + DB.formatINR(t.igst) + '</b></div>'
        : '<div class="p-trow"><span>CGST</span><b>' + DB.formatINR(t.cgst) + '</b></div><div class="p-trow"><span>SGST</span><b>' + DB.formatINR(t.sgst) + '</b></div>') +
      (t.extraDiscount > 0 ? '<div class="p-trow"><span>Extra discount</span><b>− ' + DB.formatINR(t.extraDiscount) + '</b></div>' : '') +
      '<div class="p-trow"><span>Round off</span><b>' + DB.formatINR(t.roundOff) + '</b></div>' +
      '<div class="p-total"><span>Total</span><span>' + DB.formatINR(t.total) + '</span></div>' +
      '</div></div>' +
      '<div class="p-words"><b>Amount in words:</b> ' + esc(DB.amountInWords(t.total)) + '</div>' +
      '<div class="p-foot"><div class="p-notes">' +
      (doc.notes ? '<b>Notes:</b> ' + esc(doc.notes) + '<br>' : '') +
      '<b>Terms:</b> ' + esc(doc.terms || company.terms) +
      '</div><div class="p-sign"><div class="sig-space"></div><div class="sig-line">For ' + esc(company.name) + '</div><div style="margin-top:4px">Authorised signatory</div></div></div>' +
      '</div></div>';
  }

  function docView(type, id) {
    var doc = DB.docById(id);
    if (!doc) return emptyState('alert', 'Document not found', 'It may have been deleted.', '<a class="btn btn-primary btn-sm" href="#/invoices">Back to invoices</a>');
    var t = DB.docTotals(doc);
    var paid = DB.docPaid(doc);
    var balance = DB.docBalance(doc);
    var status = DB.docStatus(doc);
    var party = DB.party(doc);
    var isEstimate = doc.type === 'estimate';
    var base = isEstimate ? '#/estimates' : '#/invoices';
    var payments = doc.payments || [];

    var side = '<div class="card summary"><div class="flex between mb8"><h4 style="margin:0">' + (isEstimate ? 'Estimate' : 'Payment') + '</h4>' + statusBadge(status) + '</div>' +
      '<div class="sum-row"><span>Total</span><b>' + DB.formatINR(t.total) + '</b></div>' +
      (isEstimate ? '' : '<div class="sum-row"><span>Paid</span><b class="text-green">' + DB.formatINR(paid) + '</b></div>' +
        '<div class="sum-row total" style="margin-top:2px"><span>Balance due</span><b class="' + (balance > 0 ? 'text-red' : 'text-green') + '">' + DB.formatINR(balance) + '</b></div>' +
        '<div class="due-pill" style="background:' + (status === 'overdue' ? 'var(--red-soft)' : 'var(--green-soft)') + ';color:' + (status === 'overdue' ? '#e11900' : '#09864a') + '">' + icon('calendar') + DB.dueLabel(doc) + '</div>') +
      (isEstimate ? '<p style="font-size:12px;color:var(--muted);line-height:1.55;margin:8px 0 0">Send this quote to your customer. Convert it to a tax invoice when they accept.</p>' : '') +
      '<div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">' +
      (isEstimate
        ? (doc.converted
          ? '<div class="info-banner" style="background:var(--green-soft);border-color:#cdebd8;color:#09864a">' + icon('check') + '<span>This estimate was converted to an invoice.' + (doc.convertedId ? ' <a href="#/invoices/' + attr(doc.convertedId) + '">View invoice</a>' : '') + '</span></div>'
          : '<button class="btn btn-primary btn-block" onclick="App.convertEstimate(\'' + doc.id + '\')">' + icon('invoice') + 'Convert to invoice</button>')
        : (balance > 0.01 ? '<button class="btn btn-primary btn-block" onclick="App.paymentModal(\'' + doc.id + '\')">' + icon('wallet') + 'Record payment</button>' : '<div class="info-banner" style="background:var(--green-soft);border-color:#cdebd8;color:#09864a">' + icon('check') + '<span>This invoice is fully paid. Nice!</span></div>')) +
      '<button class="btn btn-outline btn-block" onclick="App.shareWhatsApp(\'' + doc.id + '\')">' + icon('message') + 'Share on WhatsApp</button>' +
      '<div class="flex gap8"><button class="btn btn-outline" style="flex:1" onclick="App.printDoc()">' + icon('printer') + 'Print</button>' +
      '<button class="btn btn-outline" style="flex:1" onclick="App.copyLink()">' + icon('copy') + 'Copy link</button></div>' +
      '</div></div>' +

      '<div class="card" style="padding:14px;margin-top:14px"><div class="flex between mb8"><b style="font-size:12.5px">Actions</b></div>' +
      '<div style="display:flex;flex-direction:column;gap:2px">' +
      '<button class="nav-item" style="border:0;background:none;width:100%;text-align:left" onclick="App.editDoc(\'' + doc.type + '\',\'' + doc.id + '\')">' + icon('edit') + 'Edit ' + (isEstimate ? 'estimate' : 'invoice') + '</button>' +
      '<button class="nav-item" style="border:0;background:none;width:100%;text-align:left" onclick="App.duplicateDoc(\'' + doc.id + '\')">' + icon('copy') + 'Duplicate</button>' +
      '<button class="nav-item" style="border:0;background:none;width:100%;text-align:left" onclick="App.deleteDoc(\'' + doc.id + '\')">' + icon('trash') + 'Delete</button>' +
      '</div></div>' +

      (payments.length ? '<div class="card" style="margin-top:14px"><div class="card-head"><h3>Payments</h3><span class="right badge green">' + payments.length + '</span></div><div class="card-body" style="padding:6px 16px 12px">' +
        payments.map(function (p) {
          return '<div class="ledger-row"><span class="li" style="background:var(--green-soft);color:var(--green)">' + icon('card') + '</span><div class="lm"><b>' + esc(p.mode || 'Payment') + '</b><span>' + DB.prettyDate(p.date) + (p.note ? ' · ' + esc(p.note) : '') + '</span></div><div class="lr">' + DB.formatINR(p.amount) + '<small><button class="icon-btn" style="width:20px;height:20px;display:inline-grid;vertical-align:middle;margin-left:2px" onclick="App.removePayment(\'' + doc.id + '\',\'' + p.id + '\')" title="Remove">' + icon('x') + '</button></small></div></div>';
        }).join('') + '</div></div>' : '') +

      '<div class="card" style="padding:14px;margin-top:14px"><div style="font-size:10.5px;color:var(--faint);line-height:1.6">Created ' + DB.prettyDate(doc.date) + '<br>Document ID: ' + esc(doc.id) + '<br>This is a demo document, not a legal tax invoice.</div></div>';

    return '<div class="page-head no-print"><div class="ph-text">' +
      '<div class="crumb"><a href="' + base + '">' + (isEstimate ? 'Estimates' : 'Invoices') + '</a>' + icon('chevronRight') + '<span>' + esc(doc.number) + '</span></div>' +
      '<div class="flex gap10" style="flex-wrap:wrap"><h1 class="page-title">' + esc(doc.number) + '</h1>' + statusBadge(status) + '</div>' +
      '<p class="page-sub">' + esc(party ? party.name : '') + ' · ' + DB.prettyDate(doc.date) + ' · ' + DB.formatINR(t.total) + '</p></div>' +
      '<div class="page-actions"><a class="btn btn-outline" href="' + base + '">' + icon('arrowLeft') + 'Back</a>' +
      '<button class="btn btn-outline" onclick="App.editDoc(\'' + doc.type + '\',\'' + doc.id + '\')">' + icon('edit') + 'Edit</button>' +
      '<button class="btn btn-primary" onclick="App.printDoc()">' + icon('printer') + 'Print / PDF</button></div></div>' +
      '<div class="preview-layout"><div class="paper-wrap">' + paperHtml(doc) + '</div><div>' + side + '</div></div>' +
      '<div class="print-sheet">' + paperHtml(doc) + '</div>';
  }

  function printDoc() { window.print(); }
  function copyLink() {
    var url = location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast('Link copied to clipboard'); }, function () { toast('Could not copy link', 'error'); });
    } else { toast('Link: ' + url, 'info'); }
  }
  function shareWhatsApp(id) {
    var doc = DB.docById(id);
    if (!doc) return;
    var party = DB.party(doc);
    var t = DB.docTotals(doc);
    var phone = party && party.phone ? party.phone.replace(/\D/g, '') : '';
    if (phone.length === 10) phone = '91' + phone;
    var msg = 'Hi ' + (party ? party.name : 'there') + ', your ' + (doc.type === 'estimate' ? 'estimate' : 'invoice') + ' ' + doc.number +
      ' for ' + DB.formatINR(t.total) + ' is ready.' +
      (doc.type === 'invoice' && DB.docBalance(doc) > 0 ? ' Amount due: ' + DB.formatINR(DB.docBalance(doc)) + '.' : '') +
      ' View it here: ' + location.href;
    var url = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(msg);
    window.open(url, '_blank');
    toast('Opening WhatsApp…', 'info');
  }
  function paymentModal(id) {
    var doc = DB.docById(id);
    if (!doc) return;
    var balance = DB.docBalance(doc);
    openModal(
      modalHead('Record payment', doc.number + ' · balance ' + DB.formatINR(balance)) +
      '<div class="modal-body"><form id="pay-form" onsubmit="App.savePayment(event,\'' + id + '\')">' +
      '<div class="form-grid"><div class="field"><label>Amount received</label><div class="input-group"><span class="prefix">₹</span><input id="pay-amount" type="number" min="0.01" step="0.01" value="' + balance.toFixed(2) + '" required /></div></div>' +
      '<div class="field"><label>Payment mode</label><select id="pay-mode" class="select"><option>UPI</option><option>Cash</option><option>Bank Transfer</option><option>Card</option><option>Cheque</option></select></div>' +
      '<div class="field"><label>Payment date</label><input class="input" type="date" id="pay-date" value="' + DB.today() + '" /></div>' +
      '<div class="field"><label>Reference (optional)</label><input class="input" id="pay-ref" placeholder="UPI ref / cheque no." /></div></div>' +
      '<div class="field mt12"><label>Note</label><input class="input" id="pay-note" placeholder="e.g. Part payment received" /></div>' +
      '<div class="flex gap8 mt12" style="flex-wrap:wrap"><button type="button" class="btn btn-soft btn-sm" onclick="document.getElementById(\'pay-amount\').value=(' + balance + ').toFixed(2)">Full balance</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" onclick="document.getElementById(\'pay-amount\').value=(' + (balance / 2) + ').toFixed(2)">Half</button></div>' +
      '</form></div>' +
      '<div class="modal-foot"><div class="spacer"></div><button class="btn btn-outline" onclick="App.closeModal()">Cancel</button><button class="btn btn-primary" onclick="document.getElementById(\'pay-form\').requestSubmit()">' + icon('check') + 'Save payment</button></div>',
      { cls: 'narrow' });
  }
  function paymentExceedsBalance(id, amount) {
    var doc = DB.docById(id);
    if (!doc) return false;
    var bal = DB.docBalance(doc);
    if (bal > 0 && amount > bal + 0.01) {
      toast('Amount cannot exceed the balance of ' + DB.formatINR(bal), 'error');
      return true;
    }
    return false;
  }
  function savePayment(e, id) {
    if (e) e.preventDefault();
    var amount = Number((document.getElementById('pay-amount') || {}).value);
    if (!amount || amount <= 0) { toast('Enter a valid amount', 'error'); return; }
    if (paymentExceedsBalance(id, amount)) return;
    DB.addPayment(id, {
      amount: amount,
      mode: (document.getElementById('pay-mode') || {}).value || 'UPI',
      date: (document.getElementById('pay-date') || {}).value || DB.today(),
      note: [(document.getElementById('pay-ref') || {}).value, (document.getElementById('pay-note') || {}).value].filter(Boolean).join(' · ')
    });
    closeModal();
    render();
    toast('Payment of ' + DB.formatINR(amount) + ' recorded');
  }
  function removePayment(docId, payId) {
    confirmDialog('Remove payment?', 'The invoice balance will be updated.', 'Remove', true, function () {
      DB.deletePayment(docId, payId); closeModal(); render(); toast('Payment removed');
    });
  }
  function convertEstimate(id) {
    var est = DB.docById(id);
    if (!est) return;
    if (est.converted) { toast('This estimate was already converted', 'info'); return; }
    var doc = JSON.parse(JSON.stringify(est));
    doc.id = DB.uid('d'); doc._isNew = false;
    delete doc.converted; delete doc.convertedId;
    doc.type = 'invoice';
    doc.number = DB.nextNumber('invoice');
    doc.date = DB.today();
    doc.dueDate = DB.addDays(DB.today(), 15);
    doc.payments = [];
    doc.draft = false;
    doc.stockApplied = false;
    doc.createdAt = new Date().toISOString();
    DB.addDocument(doc);
    est.converted = true;
    est.convertedId = doc.id;
    DB.updateDocument(est);
    toast('Estimate converted to invoice ' + doc.number);
    go('#/invoices/' + doc.id);
  }

  /* =========================================================
     POS billing
  ========================================================= */
  function posTotals() {
    var items = UI.pos.cart.map(function (c) {
      var p = DB.product(c.productId);
      return p ? { productId: p.id, name: p.name, hsn: p.hsn, qty: c.qty, rate: p.price, disc: 0, tax: p.tax, unit: p.unit } : null;
    }).filter(Boolean);
    return DB.docTotals({ type: 'invoice', customerId: UI.pos.customerId, items: items, extraDiscount: 0 });
  }
  function posView() {
    var products = DB.data().products;
    var cats = ['All'].concat(products.map(function (p) { return p.category; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort());
    var q = UI.pos.query.toLowerCase();
    var filtered = products.filter(function (p) {
      if (UI.pos.category !== 'All' && p.category !== UI.pos.category) return false;
      if (q && (p.name + ' ' + p.sku).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    return '<div class="page-head"><div class="ph-text"><div class="crumb"><a href="#/home">Home</a>' + icon('chevronRight') + '<span>POS billing</span></div>' +
      '<h1 class="page-title">Point of sale</h1><p class="page-sub">Tap items to build a cart and check out in seconds.</p></div>' +
      '<div class="page-actions"><span class="badge green">' + icon('sun') + 'Counter open</span>' +
      '<button class="btn btn-outline" onclick="App.posSavedCarts()">' + icon('clock') + 'Saved carts</button></div></div>' +
      '<div class="pos-layout"><div class="pos-catalog">' +
      '<div class="pos-search"><input class="input" id="pos-search" placeholder="Search products by name or SKU…" value="' + attr(UI.pos.query) + '" oninput="App.posSearch(this.value)" />' +
      '<button class="btn btn-outline btn-icon" onclick="App.scanBarcode()" title="Scan barcode">' + icon('scan') + '</button></div>' +
      '<div class="cat-chips" id="pos-cats">' + cats.map(function (c) {
        return '<button class="chip ' + (UI.pos.category === c ? 'active' : '') + '" data-cat="' + attr(c) + '" onclick="App.posCategory(\'' + attr(c).replace(/'/g, "\\'") + '\')">' + esc(c) + '</button>';
      }).join('') + '</div>' +
      '<div class="pos-grid" id="pos-grid">' + (filtered.length ? filtered.map(function (p) {
        var out = p.stock !== null && p.stock <= 0;
        return '<button class="pcard" data-name="' + attr((p.name + ' ' + p.sku).toLowerCase()) + '" data-cat="' + attr(p.category) + '" onclick="App.posAdd(\'' + p.id + '\')" ' + (out ? 'style="opacity:.72"' : '') + '>' +
          '<span class="pthumb">' + icon(p.category === 'Services' ? 'briefcase' : 'package') + '</span>' +
          '<b>' + esc(p.name) + '</b>' +
          '<span class="pprice">' + DB.formatINR(p.price, false) + (p.stock === null ? '<small>Service</small>' : out ? '<span class="ostock">Out</span>' : '<small>' + p.stock + ' left</small>') + '</span></button>';
      }).join('') : emptyState('search', 'No matching items', 'Try a different search or category.')) + '</div></div>' +
      '<aside id="cart-root">' + posCartHtml() + '</aside></div>';
  }
  function posCartHtml() {
    var cart = UI.pos.cart;
    var customers = DB.data().customers;
    var t = posTotals();
    var totalItems = cart.reduce(function (s, c) { return s + c.qty; }, 0);
    return '<div class="card cart"><div class="card-head"><div><h3>Current order</h3><div class="sub">' + totalItems + ' item' + (totalItems === 1 ? '' : 's') + ' in cart</div></div>' +
      '<div class="right">' + (cart.length ? '<button class="btn btn-ghost btn-xs" onclick="App.posClear()">Clear</button>' : '') + '</div></div>' +
      '<div style="padding:12px 16px 0"><select class="select select-inline" onchange="App.posCustomer(this.value)" aria-label="Customer">' +
      customers.map(function (c) { return '<option value="' + c.id + '" ' + (c.id === UI.pos.customerId ? 'selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="cart-items" id="cart-items">' + (cart.length ? cart.map(function (c) {
        var p = DB.product(c.productId);
        if (!p) return '';
        return '<div class="cart-row"><div class="cm"><b>' + esc(p.name) + '</b><span>' + DB.formatINR(p.price) + ' · ' + p.tax + '% GST</span>' +
          '<div class="cq"><button onclick="App.posQty(\'' + p.id + '\',-1)" aria-label="Decrease">−</button><span>' + c.qty + '</span><button onclick="App.posQty(\'' + p.id + '\',1)" aria-label="Increase">+</button></div></div>' +
          '<div class="cr"><b>' + DB.formatINR(p.price * c.qty) + '</b><br><button class="rm" onclick="App.posRemove(\'' + p.id + '\')">Remove</button></div></div>';
      }).join('') : '<div class="cart-empty">' + icon('bag') + '<div>Cart is empty</div><div style="font-size:11px;color:var(--faint);margin-top:3px">Tap products to add them</div></div>') + '</div>' +
      '<div class="cart-foot"><div class="cart-sum"><span>Subtotal</span><span>' + DB.formatINR(t.taxable) + '</span></div>' +
      '<div class="cart-sum"><span>GST ' + (t.interState ? '(IGST)' : '(CGST + SGST)') + '</span><span>' + DB.formatINR(t.taxTotal) + '</span></div>' +
      '<div class="cart-total"><span>Total</span><span>' + DB.formatINR(t.total) + '</span></div>' +
      '<button class="btn btn-primary btn-block" ' + (cart.length ? '' : 'disabled') + ' onclick="App.posCheckout()">' + icon('card') + 'Checkout · ' + DB.formatINR(t.total, false) + '</button>' +
      '<p style="font-size:10.5px;color:var(--faint);text-align:center;margin:8px 0 0">Payment creates a GST invoice and updates stock.</p></div></div>';
  }
  function refreshCart() {
    var el = document.getElementById('cart-root');
    if (el) el.innerHTML = posCartHtml();
    var count = UI.pos.cart.reduce(function (s, c) { return s + c.qty; }, 0);
    var sub = document.querySelector('.cart .card-head .sub');
    if (sub) sub.textContent = count + ' item' + (count === 1 ? '' : 's') + ' in cart';
  }
  function posAdd(pid) {
    var p = DB.product(pid);
    if (!p) return;
    var existing = UI.pos.cart.filter(function (c) { return c.productId === pid; })[0];
    if (existing) existing.qty++;
    else UI.pos.cart.push({ productId: pid, qty: 1 });
    refreshCart();
  }
  function posQty(pid, delta) {
    var it = UI.pos.cart.filter(function (c) { return c.productId === pid; })[0];
    if (!it) return;
    it.qty += delta;
    if (it.qty <= 0) UI.pos.cart = UI.pos.cart.filter(function (c) { return c.productId !== pid; });
    refreshCart();
  }
  function posRemove(pid) {
    UI.pos.cart = UI.pos.cart.filter(function (c) { return c.productId !== pid; });
    refreshCart();
  }
  function posClear() {
    confirmDialog('Clear cart?', 'All items in the current order will be removed.', 'Clear cart', true, function () {
      UI.pos.cart = []; closeModal(); refreshCart(); toast('Cart cleared', 'info');
    });
  }
  function posCustomer(id) { UI.pos.customerId = id; refreshCart(); }
  function posSearch(v) {
    UI.pos.query = v;
    var q = v.toLowerCase();
    qa(document, '#pos-grid .pcard').forEach(function (card) {
      var okName = card.getAttribute('data-name').indexOf(q) > -1;
      var okCat = UI.pos.category === 'All' || card.getAttribute('data-cat') === UI.pos.category;
      card.style.display = okName && okCat ? '' : 'none';
    });
  }
  function posCategory(cat) {
    UI.pos.category = cat;
    qa(document, '#pos-cats .chip').forEach(function (c) { c.classList.toggle('active', c.getAttribute('data-cat') === cat); });
    qa(document, '#pos-grid .pcard').forEach(function (card) {
      var okName = !UI.pos.query || card.getAttribute('data-name').indexOf(UI.pos.query.toLowerCase()) > -1;
      var okCat = cat === 'All' || card.getAttribute('data-cat') === cat;
      card.style.display = okName && okCat ? '' : 'none';
    });
  }
  function posCheckout() {
    if (!UI.pos.cart.length) return;
    var t = posTotals();
    var customer = DB.customer(UI.pos.customerId);
    openModal(
      modalHead('Checkout', UI.pos.cart.reduce(function (s, c) { return s + c.qty; }, 0) + ' items · ' + (customer ? customer.name : '')) +
      '<div class="modal-body"><div style="background:#fafafa;border:1px solid var(--line);border-radius:9px;padding:12px 14px;margin-bottom:14px">' +
      UI.pos.cart.map(function (c) {
        var p = DB.product(c.productId);
        return p ? '<div class="sum-row" style="padding:3px 0"><span>' + esc(p.name) + ' × ' + c.qty + '</span><b>' + DB.formatINR(p.price * c.qty) + '</b></div>' : '';
      }).join('') +
      '<div class="sum-row muted"><span>GST</span><b>' + DB.formatINR(t.taxTotal) + '</b></div>' +
      '<div class="sum-row total" style="padding-top:9px;margin-top:3px"><span>Total</span><b>' + DB.formatINR(t.total) + '</b></div></div>' +
      '<div class="form-grid"><div class="field"><label>Payment mode</label><select class="select" id="pos-mode"><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option></select></div>' +
      '<div class="field"><label>Amount tendered</label><div class="input-group"><span class="prefix">₹</span><input id="pos-tendered" type="number" step="0.01" value="' + (Math.ceil(t.total / 10) * 10) + '" /></div></div></div>' +
      '<div class="info-banner mt12">' + icon('sparkles') + '<span>A GST invoice will be generated and the cart total added to today\'s sales.</span></div></div>' +
      '<div class="modal-foot"><div class="spacer"></div><button class="btn btn-outline" onclick="App.closeModal()">Cancel</button><button class="btn btn-primary" onclick="App.completeSale()">' + icon('check') + 'Complete sale</button></div>',
      { cls: 'narrow' });
  }
  function completeSale() {
    var t = posTotals();
    var tendered = Number((document.getElementById('pos-tendered') || {}).value) || t.total;
    var mode = (document.getElementById('pos-mode') || {}).value || 'Cash';
    var items = UI.pos.cart.map(function (c) {
      var p = DB.product(c.productId);
      return { productId: p.id, name: p.name, hsn: p.hsn, qty: c.qty, rate: p.price, disc: 0, tax: p.tax, unit: p.unit };
    });
    var doc = {
      id: DB.uid('d'), type: 'invoice', number: DB.nextNumber('invoice'),
      customerId: UI.pos.customerId, date: DB.today(), dueDate: DB.today(),
      items: items, extraDiscount: 0, notes: 'Sale via POS', payments: t.total > 0 ? [{
        id: DB.uid('pay'), amount: t.total, mode: mode, date: DB.today(),
        note: tendered > t.total ? 'Tendered ' + DB.formatINR(tendered) + ' · change ' + DB.formatINR(tendered - t.total) : ''
      }] : [],
      draft: false, stockApplied: false, createdAt: new Date().toISOString()
    };
    DB.addDocument(doc);
    var change = tendered - t.total;
    UI.pos.cart = [];
    closeModal();
    toast('Sale complete' + (change > 0.5 && mode === 'Cash' ? ' · return change ' + DB.formatINR(change) : ''));
    go('#/invoices/' + doc.id);
  }

  /* =========================================================
     Products
  ========================================================= */
  function productsView() {
    var products = DB.data().products;
    var cats = ['all'].concat(products.map(function (p) { return p.category; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort());
    var low = DB.lowStock();
    return '<div class="page-head"><div class="ph-text"><div class="crumb"><a href="#/home">Home</a>' + icon('chevronRight') + '<span>Products</span></div>' +
      '<h1 class="page-title">Products & services</h1><p class="page-sub">' + products.length + ' items · ' + low.length + ' need a stock top-up.</p></div>' +
      '<div class="page-actions"><button class="btn btn-outline" onclick="App.exportProducts()">' + icon('download') + 'Export</button>' +
      '<button class="btn btn-primary" onclick="App.productModal()">' + icon('plus') + 'Add product</button></div></div>' +
      '<div class="toolbar"><div class="search-sm">' + icon('search') + '<input class="input" id="prod-search" placeholder="Search name, SKU or HSN" value="' + attr(UI.productQuery) + '" oninput="App.filterProducts(this.value)" /></div>' +
      '<select class="select select-inline" style="width:auto" id="prod-cat" onchange="App.filterProductCat(this.value)">' + cats.map(function (c) {
        return '<option value="' + attr(c) + '" ' + (UI.productCategory === c ? 'selected' : '') + '>' + (c === 'all' ? 'All categories' : esc(c)) + '</option>';
      }).join('') + '</select><div class="spacer"></div>' +
      '<span class="badge gray">' + products.length + ' items</span></div>' +
      '<div class="card list-card"><div class="table-wrap"><table class="data"><thead><tr><th>Product</th><th>Category</th><th>HSN / SKU</th><th>Stock</th><th class="num">Price</th><th>GST</th><th></th></tr></thead><tbody id="prod-body">' +
      (products.length ? products.map(function (p) {
        var badge = p.stock === null ? '<span class="badge blue">Service</span>' : p.stock === 0 ? '<span class="stock-pill out">Out of stock</span>' : p.stock <= p.lowAt ? '<span class="stock-pill low">Low · ' + p.stock + '</span>' : '<span class="stock-pill">' + p.stock + ' in stock</span>';
        return '<tr class="prod-row" data-hay="' + attr((p.name + ' ' + p.sku + ' ' + p.hsn).toLowerCase()) + '" data-cat="' + attr(p.category) + '">' +
          '<td><div class="flex gap8">' + avatarHtml(p.name, 30, 'cust-avatar') + '<div><span class="strong">' + esc(p.name) + '</span><span class="sub">' + esc(p.unit || 'pc') + '</span></div></div></td>' +
          '<td><span class="badge gray">' + esc(p.category) + '</span></td>' +
          '<td class="muted"><span>' + esc(p.hsn || '—') + '</span><span class="sub">' + esc(p.sku) + '</span></td>' +
          '<td>' + badge + '</td>' +
          '<td class="num strong">' + DB.formatINR(p.price) + '</td>' +
          '<td class="muted">' + p.tax + '%</td>' +
          '<td class="actions"><button class="icon-btn" title="Adjust stock" onclick="App.stockModal(\'' + p.id + '\')">' + icon('layers') + '</button>' +
          '<button class="icon-btn" title="Edit" onclick="App.productModal(\'' + p.id + '\')">' + icon('edit') + '</button>' +
          '<button class="icon-btn" title="Delete" onclick="App.deleteProduct(\'' + p.id + '\')">' + icon('trash') + '</button></td></tr>';
      }).join('') : '<tr><td colspan="7">' + emptyState('package', 'No products yet', 'Add your first product or service.', '<button class="btn btn-primary btn-sm" onclick="App.productModal()">Add product</button>') + '</td></tr>') +
      '</tbody></table></div></div>';
  }
  function filterProducts(v) {
    UI.productQuery = v; var q = v.toLowerCase();
    qa(document, '#prod-body .prod-row').forEach(function (tr) {
      var okName = tr.getAttribute('data-hay').indexOf(q) > -1;
      var okCat = UI.productCategory === 'all' || tr.getAttribute('data-cat') === UI.productCategory;
      tr.style.display = okName && okCat ? '' : 'none';
    });
  }
  function filterProductCat(c) {
    UI.productCategory = c;
    var q = (UI.productQuery || '').toLowerCase();
    qa(document, '#prod-body .prod-row').forEach(function (tr) {
      var okName = tr.getAttribute('data-hay').indexOf(q) > -1;
      var okCat = c === 'all' || tr.getAttribute('data-cat') === c;
      tr.style.display = okName && okCat ? '' : 'none';
    });
  }
  function exportProducts() {
    DB.exportCsv('products.csv', DB.data().products.map(function (p) {
      return { Name: p.name, SKU: p.sku, HSN: p.hsn, Category: p.category, Price: p.price, GST: p.tax, Stock: p.stock === null ? 'Service' : p.stock, Unit: p.unit };
    }));
    toast('Products exported');
  }
  function productModal(id) {
    var p = id ? DB.product(id) : null;
    var categories = ['Grocery', 'Dairy', 'Beverages', 'Snacks', 'Household', 'Personal Care', 'Electricals', 'Kitchen', 'Services'];
    openModal(
      modalHead(id ? 'Edit product' : 'Add product', 'Products and services both live here. Stock is optional.') +
      '<div class="modal-body"><form id="product-form" onsubmit="App.saveProduct(event,\'' + (id || '') + '\')">' +
      '<div class="form-grid"><div class="field span-2" style="grid-column:span 2"><label>Product name *</label><input class="input" id="pf-name" required value="' + attr(p ? p.name : '') + '" placeholder="e.g. Aashirvaad Atta 5kg" /></div>' +
      '<div class="field"><label>SKU</label><input class="input" id="pf-sku" value="' + attr(p ? p.sku : '') + '" placeholder="ATT-5KG" /></div>' +
      '<div class="field"><label>HSN / SAC</label><input class="input" id="pf-hsn" value="' + attr(p ? p.hsn : '') + '" placeholder="1101" /></div>' +
      '<div class="field"><label>Category</label><select class="select" id="pf-category">' + categories.map(function (c) { return '<option ' + (p && p.category === c ? 'selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Unit</label><input class="input" id="pf-unit" value="' + attr(p ? p.unit : 'pc') + '" placeholder="pc, kg, hr" /></div>' +
      '<div class="field"><label>Selling price (₹) *</label><input class="input" id="pf-price" type="number" min="0" step="0.01" required value="' + attr(p ? p.price : '') + '" /></div>' +
      '<div class="field"><label>GST rate</label><select class="select" id="pf-tax">' + [0, 5, 12, 18, 28].map(function (r) { return '<option value="' + r + '" ' + (p && Number(p.tax) === r ? 'selected' : '') + '>' + r + '%</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Cost price (₹)</label><input class="input" id="pf-cost" type="number" min="0" step="0.01" value="' + attr(p ? p.cost : '') + '" /></div>' +
      '<div class="field"><label>Opening stock</label><input class="input" id="pf-stock" type="number" min="0" step="1" value="' + attr(p ? (p.stock === null ? '' : p.stock) : '') + '" placeholder="Leave blank for a service" /></div>' +
      '<div class="field"><label>Low stock alert at</label><input class="input" id="pf-low" type="number" min="0" step="1" value="' + attr(p ? p.lowAt : 5) + '" /></div>' +
      '</div></form></div>' +
      '<div class="modal-foot"><div class="spacer"></div><button class="btn btn-outline" onclick="App.closeModal()">Cancel</button><button class="btn btn-primary" onclick="document.getElementById(\'product-form\').requestSubmit()">' + icon('check') + (id ? 'Save changes' : 'Add product') + '</button></div>',
      { cls: 'wide' });
  }
  function saveProduct(e, id) {
    if (e) e.preventDefault();
    var stockRaw = (document.getElementById('pf-stock') || {}).value;
    var p = {
      name: (document.getElementById('pf-name') || {}).value.trim(),
      sku: (document.getElementById('pf-sku') || {}).value.trim(),
      hsn: (document.getElementById('pf-hsn') || {}).value.trim(),
      category: (document.getElementById('pf-category') || {}).value,
      unit: (document.getElementById('pf-unit') || {}).value.trim() || 'pc',
      price: Number((document.getElementById('pf-price') || {}).value) || 0,
      tax: Number((document.getElementById('pf-tax') || {}).value) || 0,
      cost: Number((document.getElementById('pf-cost') || {}).value) || 0,
      stock: stockRaw === '' ? null : Number(stockRaw) || 0,
      lowAt: Number((document.getElementById('pf-low') || {}).value) || 0
    };
    if (!p.name) { toast('Product name is required', 'error'); return; }
    if (id) { p.id = id; var old = DB.product(id); if (old) p.stock = p.stock === null ? null : (p.stock === old.stock ? old.stock : p.stock); }
    DB.upsertProduct(p);
    closeModal(); render(); toast(id ? 'Product updated' : 'Product added');
  }
  function deleteProduct(id) {
    var p = DB.product(id);
    if (!p) return;
    confirmDialog('Delete product?', '“' + p.name + '” will be removed from your catalog. Existing invoices are unaffected.', 'Delete', true, function () {
      DB.deleteProduct(id); closeModal(); render(); toast('Product deleted');
    });
  }
  function stockModal(id) {
    var p = DB.product(id);
    if (!p) return;
    openModal(
      modalHead('Adjust stock', p.name + ' · currently ' + (p.stock === null ? 'service' : p.stock + ' ' + p.unit)) +
      '<div class="modal-body"><form id="stock-form" onsubmit="App.saveStock(event,\'' + id + '\')">' +
      '<div class="form-grid"><div class="field"><label>Movement</label><select class="select" id="sf-type"><option value="in">Stock in (+) </option><option value="out">Stock out (−)</option></select></div>' +
      '<div class="field"><label>Quantity</label><input class="input" id="sf-qty" type="number" min="1" step="1" value="1" required /></div></div>' +
      '<div class="field mt12"><label>Reason / note</label><input class="input" id="sf-note" placeholder="e.g. New purchase, damaged, stock count" /></div>' +
      '<div class="info-banner mt12">' + icon('layers') + '<span>Stock movements appear in the inventory timeline and on this product\'s report.</span></div></form></div>' +
      '<div class="modal-foot"><div class="spacer"></div><button class="btn btn-outline" onclick="App.closeModal()">Cancel</button><button class="btn btn-primary" onclick="document.getElementById(\'stock-form\').requestSubmit()">Save movement</button></div>',
      { cls: 'narrow' });
  }
  function saveStock(e, id) {
    if (e) e.preventDefault();
    var p = DB.product(id);
    if (!p) return;
    var type = (document.getElementById('sf-type') || {}).value;
    var qty = Number((document.getElementById('sf-qty') || {}).value) || 0;
    var note = (document.getElementById('sf-note') || {}).value || (type === 'in' ? 'Stock in' : 'Stock out');
    if (qty <= 0) { toast('Enter a quantity greater than zero', 'error'); return; }
    DB.adjustStock(id, type === 'in' ? qty : -qty, note, type);
    closeModal(); render(); toast('Stock updated for ' + p.name);
  }

  /* =========================================================
     Inventory
  ========================================================= */
  function inventoryView() {
    var products = DB.data().products;
    var low = DB.lowStock();
    var out = products.filter(function (p) { return p.stock === 0; });
    var movements = DB.data().movements.slice(0, 12);
    var value = DB.stockValue();
    return '<div class="page-head"><div class="ph-text"><div class="crumb"><a href="#/home">Home</a>' + icon('chevronRight') + '<span>Inventory</span></div>' +
      '<h1 class="page-title">Inventory</h1><p class="page-sub">Live stock across your shop, with movement history.</p></div>' +
      '<div class="page-actions"><button class="btn btn-outline" onclick="App.go(\'#/products\')">' + icon('package') + 'All products</button>' +
      '<button class="btn btn-primary" onclick="App.stockInModal()">' + icon('plus') + 'Stock in</button></div></div>' +
      '<div class="grid grid-4 mb16">' +
      '<div class="card kpi"><div class="kpi-top"><span class="kpi-ico">' + icon('wallet') + '</span><span class="kpi-label">Stock value</span></div><div class="kpi-value">' + DB.formatINR(value, false) + '</div><div class="kpi-meta">At cost price</div></div>' +
      '<div class="card kpi"><div class="kpi-top"><span class="kpi-ico">' + icon('package') + '</span><span class="kpi-label">Active SKUs</span></div><div class="kpi-value">' + products.filter(function (p) { return p.stock !== null; }).length + '</div><div class="kpi-meta">' + products.filter(function (p) { return p.stock === null; }).length + ' services</div></div>' +
      '<div class="card kpi amber"><div class="kpi-top"><span class="kpi-ico">' + icon('alert') + '</span><span class="kpi-label">Low stock</span></div><div class="kpi-value">' + low.length + '</div><div class="kpi-meta">At or below alert level</div></div>' +
      '<div class="card kpi red"><div class="kpi-top"><span class="kpi-ico">' + icon('x') + '</span><span class="kpi-label">Out of stock</span></div><div class="kpi-value">' + out.length + '</div><div class="kpi-meta">Needs restocking</div></div>' +
      '</div>' +
      '<div class="grid grid-2-1"><div class="card list-card"><div class="card-head"><div><h3>Stock levels</h3><div class="sub">Services are excluded from stock tracking</div></div></div>' +
      '<div class="table-wrap"><table class="data"><thead><tr><th>Item</th><th>Stock</th><th class="num">Value</th><th>Status</th><th></th></tr></thead><tbody>' +
      products.filter(function (p) { return p.stock !== null; }).map(function (p) {
        var pct = p.stock === 0 ? 0 : Math.min(100, Math.round(p.stock / Math.max(p.lowAt * 3, 10) * 100));
        var cls = p.stock === 0 ? 'out' : p.stock <= p.lowAt ? 'low' : '';
        return '<tr><td><div class="flex gap8">' + avatarHtml(p.name, 28, 'cust-avatar') + '<div><span class="strong" style="font-size:12.5px">' + esc(p.name) + '</span><span class="sub">' + esc(p.sku) + '</span></div></div></td>' +
          '<td style="min-width:130px"><div class="flex between" style="font-size:11.5px;margin-bottom:5px"><span class="muted">' + p.stock + ' ' + esc(p.unit) + '</span><span class="faint">alert ' + p.lowAt + '</span></div><div class="stock-line ' + cls + '"><i style="width:' + pct + '%"></i></div></td>' +
          '<td class="num">' + DB.formatINR((p.cost || p.price) * p.stock, false) + '</td>' +
          '<td>' + (p.stock === 0 ? '<span class="stock-pill out">Out</span>' : p.stock <= p.lowAt ? '<span class="stock-pill low">Low</span>' : '<span class="stock-pill">OK</span>') + '</td>' +
          '<td class="actions"><button class="btn btn-ghost btn-xs" onclick="App.stockModal(\'' + p.id + '\')">Adjust</button></td></tr>';
      }).join('') + '</tbody></table></div></div>' +
      '<div class="card list-card"><div class="card-head"><div><h3>Movements</h3><div class="sub">Latest stock activity</div></div></div><div class="mini-list">' +
      (movements.length ? movements.map(function (m) {
        var p = DB.product(m.productId);
        return '<div class="mini-row"><span class="mi" style="background:' + (m.type === 'in' ? 'var(--green-soft)' : 'var(--amber-soft)') + ';color:' + (m.type === 'in' ? 'var(--green)' : 'var(--amber)') + '">' + icon(m.type === 'in' ? 'arrowDownLeft' : 'arrowUpRight') + '</span>' +
          '<div class="mm"><b>' + esc(p ? p.name : 'Product') + '</b><span>' + esc(m.note || '') + ' · ' + DB.relativeDate(m.date) + '</span></div><div class="mr ' + (m.type === 'in' ? 'text-green' : 'text-amber') + '">' + (m.type === 'in' ? '+' : '−') + m.qty + '</div></div>';
      }).join('') : emptyState('layers', 'No movements yet', 'Stock in or out to see activity.')) + '</div></div></div>';
  }
  function stockInModal() {
    var products = DB.data().products.filter(function (p) { return p.stock !== null; });
    openModal(
      modalHead('Stock in', 'Add received stock to a product.') +
      '<div class="modal-body"><div class="field"><label>Product</label><select class="select" id="si-product">' + products.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + ' — ' + p.stock + ' ' + esc(p.unit) + '</option>'; }).join('') + '</select></div>' +
      '<div class="form-grid mt12"><div class="field"><label>Quantity received</label><input class="input" id="si-qty" type="number" min="1" value="1" /></div>' +
      '<div class="field"><label>Reference</label><input class="input" id="si-note" placeholder="Purchase bill no." /></div></div></div>' +
      '<div class="modal-foot"><div class="spacer"></div><button class="btn btn-outline" onclick="App.closeModal()">Cancel</button><button class="btn btn-primary" onclick="App.saveStockIn()">Add stock</button></div>',
      { cls: 'narrow' });
  }
  function saveStockIn() {
    var id = (document.getElementById('si-product') || {}).value;
    var qty = Number((document.getElementById('si-qty') || {}).value) || 0;
    var note = (document.getElementById('si-note') || {}).value || 'Stock in';
    if (!id || qty <= 0) { toast('Choose a product and quantity', 'error'); return; }
    DB.adjustStock(id, qty, note, 'in');
    closeModal(); render(); toast('Stock updated');
  }

  /* =========================================================
     Customers
     ========================================================= */
  function customersView() {
    var customers = DB.data().customers.slice().sort(function (a, b) { return DB.customerBalance(b.id) - DB.customerBalance(a.id); });
    var totalDue = customers.reduce(function (s, c) { return s + DB.customerBalance(c.id); }, 0);
    return '<div class="page-head"><div class="ph-text"><div class="crumb"><a href="#/home">Home</a>' + icon('chevronRight') + '<span>Customers</span></div>' +
      '<h1 class="page-title">Customers</h1><p class="page-sub">' + customers.length + ' parties · ' + DB.formatINR(totalDue) + ' outstanding.</p></div>' +
      '<div class="page-actions"><button class="btn btn-outline" onclick="App.exportCustomers()">' + icon('download') + 'Export</button>' +
      '<button class="btn btn-primary" onclick="App.customerModal()">' + icon('plus') + 'Add customer</button></div></div>' +
      '<div class="toolbar"><div class="search-sm">' + icon('search') + '<input class="input" id="cust-search" placeholder="Search customers by name, phone or GSTIN" value="' + attr(UI.customerQuery) + '" oninput="App.filterCustomers(this.value)" /></div>' +
      '<div class="spacer"></div><span class="badge gray">' + customers.length + ' customers</span></div>' +
      '<div class="cust-grid" id="cust-grid">' + customers.map(function (c) {
        var bal = DB.customerBalance(c.id);
        var sales = DB.customerSales(c.id);
        var count = DB.invoices().filter(function (d) { return d.customerId === c.id; }).length;
        return '<div class="card cust-card cust-row" data-hay="' + attr((c.name + ' ' + (c.phone || '') + ' ' + (c.gstin || '')).toLowerCase()) + '" onclick="App.go(\'#/customers/' + c.id + '\')">' +
          '<div class="cust-top">' + avatarHtml(c.name, 40, 'cust-avatar') + '<div style="min-width:0"><b>' + esc(c.name) + '</b><span>' + esc(c.phone || 'No phone') + (c.gstin ? ' · ' + esc(c.gstin) : '') + '</span></div>' +
          '<button class="icon-btn more" onclick="event.stopPropagation();App.customerMenu(\'' + c.id + '\')">' + icon('more') + '</button></div>' +
          '<div class="cust-stats"><div><span>Sales</span><b>' + DB.formatINR(sales, false) + '</b></div>' +
          '<div><span>Invoices</span><b>' + count + '</b></div>' +
          '<div><span>Due</span><b class="' + (bal > 0 ? 'due' : '') + '">' + DB.formatINR(bal, false) + '</b></div></div></div>';
      }).join('') + '</div>';
  }
  function filterCustomers(v) {
    UI.customerQuery = v; var q = v.toLowerCase();
    qa(document, '#cust-grid .cust-row').forEach(function (el) {
      el.style.display = el.getAttribute('data-hay').indexOf(q) > -1 ? '' : 'none';
    });
  }
  function exportCustomers() {
    DB.exportCsv('customers.csv', DB.data().customers.map(function (c) {
      return { Name: c.name, Contact: c.contact, Phone: c.phone, Email: c.email, GSTIN: c.gstin, City: c.city, State: c.state, Outstanding: DB.customerBalance(c.id).toFixed(2) };
    }));
    toast('Customers exported');
  }
  function customerMenu(id) {
    var c = DB.customer(id);
    if (!c) return;
    openModal(
      modalHead(c.name, c.phone || c.gstin || 'Customer') +
      '<div class="modal-body"><div style="display:flex;flex-direction:column;gap:2px">' +
      '<button class="nav-item" style="border:0;background:none;text-align:left" onclick="App.go(\'#/customers/' + id + '\');App.closeModal()">' + icon('users') + 'Open profile</button>' +
      '<button class="nav-item" style="border:0;background:none;text-align:left" onclick="App.customerModal(\'' + id + '\')">' + icon('edit') + 'Edit customer</button>' +
      '<button class="nav-item" style="border:0;background:none;text-align:left" onclick="App.go(\'#/invoices/new?customer=' + id + '\');App.closeModal()">' + icon('invoice') + 'Create invoice</button>' +
      '<button class="nav-item" style="border:0;background:none;text-align:left;color:var(--red)" onclick="App.deleteCustomer(\'' + id + '\')">' + icon('trash') + 'Delete customer</button>' +
      '</div></div>',
      { cls: 'narrow' });
  }
  function customerModal(id, fromEditor) {
    if (UI.editor) recalcEditor();
    var c = id ? DB.customer(id) : null;
    openModal(
      modalHead(id ? 'Edit customer' : 'Add customer', 'Name and phone are enough — GSTIN is optional.') +
      '<div class="modal-body"><form id="cust-form" onsubmit="App.saveCustomer(event,\'' + (id || '') + '\',' + (fromEditor ? 'true' : 'false') + ')">' +
      '<div class="form-grid"><div class="field"><label>Business / party name *</label><input class="input" id="cf-name" required value="' + attr(c ? c.name : '') + '" placeholder="e.g. Ramesh Kirana Store" /></div>' +
      '<div class="field"><label>Contact person</label><input class="input" id="cf-contact" value="' + attr(c ? c.contact : '') + '" placeholder="Ramesh Gupta" /></div>' +
      '<div class="field"><label>Phone</label><input class="input" id="cf-phone" value="' + attr(c ? c.phone : '') + '" placeholder="98765 43210" /></div>' +
      '<div class="field"><label>Email</label><input class="input" id="cf-email" type="email" value="' + attr(c ? c.email : '') + '" placeholder="billing@example.com" /></div>' +
      '<div class="field"><label>GSTIN</label><input class="input" id="cf-gstin" value="' + attr(c ? c.gstin : '') + '" placeholder="29ABCDE1234F1Z5" style="text-transform:uppercase" /></div>' +
      '<div class="field"><label>State</label><select class="select" id="cf-state">' + ['Karnataka', 'Maharashtra', 'Delhi', 'Tamil Nadu', 'Telangana', 'Kerala', 'Gujarat', 'West Bengal', 'Rajasthan', 'Uttar Pradesh'].map(function (s) { return '<option ' + (c && c.state === s ? 'selected' : (c ? '' : s === 'Karnataka' ? 'selected' : '')) + '>' + s + '</option>'; }).join('') + '</select></div>' +
      '<div class="field span-2" style="grid-column:span 2"><label>Address</label><input class="input" id="cf-address" value="' + attr(c ? c.address : '') + '" placeholder="Street, area" /></div>' +
      '<div class="field"><label>City</label><input class="input" id="cf-city" value="' + attr(c ? c.city : 'Bengaluru') + '" /></div>' +
      '<div class="field"><label>Pincode</label><input class="input" id="cf-pincode" value="' + attr(c ? c.pincode : '') + '" placeholder="560001" /></div></div></form></div>' +
      '<div class="modal-foot"><div class="spacer"></div><button class="btn btn-outline" onclick="App.closeModal()">Cancel</button><button class="btn btn-primary" onclick="document.getElementById(\'cust-form\').requestSubmit()">' + icon('check') + (id ? 'Save changes' : 'Add customer') + '</button></div>',
      { cls: 'wide' });
  }
  function saveCustomer(e, id, fromEditor) {
    if (e) e.preventDefault();
    var c = {
      name: (document.getElementById('cf-name') || {}).value.trim(),
      contact: (document.getElementById('cf-contact') || {}).value.trim(),
      phone: (document.getElementById('cf-phone') || {}).value.trim(),
      email: (document.getElementById('cf-email') || {}).value.trim(),
      gstin: (document.getElementById('cf-gstin') || {}).value.trim().toUpperCase(),
      state: (document.getElementById('cf-state') || {}).value,
      address: (document.getElementById('cf-address') || {}).value.trim(),
      city: (document.getElementById('cf-city') || {}).value.trim(),
      pincode: (document.getElementById('cf-pincode') || {}).value.trim()
    };
    if (!c.name) { toast('Customer name is required', 'error'); return; }
    if (id) c.id = id;
    DB.upsertCustomer(c);
    closeModal();
    if (fromEditor && UI.editor) {
      UI.editor.customerId = c.id || DB.data().customers[0].id;
      render(); toast('Customer added and selected');
    } else {
      render(); toast(id ? 'Customer updated' : 'Customer added');
    }
  }
  function deleteCustomer(id) {
    var c = DB.customer(id);
    if (!c) return;
    var hasDocs = DB.invoices().some(function (d) { return d.customerId === id; });
    confirmDialog('Delete customer?', '“' + c.name + '” will be removed.' + (hasDocs ? ' Their invoices will remain but show no customer.' : ''), 'Delete', true, function () {
      DB.data().customers = DB.data().customers.filter(function (x) { return x.id !== id; });
      DB.persist(); closeModal();
      go('#/customers'); render(); toast('Customer deleted');
    });
  }
  function customerView(id) {
    var c = DB.customer(id);
    if (!c) return emptyState('users', 'Customer not found', 'They may have been deleted.', '<a class="btn btn-primary btn-sm" href="#/customers">Back to customers</a>');
    var docs = DB.invoices().filter(function (d) { return d.customerId === id; }).sort(function (a, b) { return b.date.localeCompare(a.date); });
    var balance = DB.customerBalance(id);
    var sales = DB.customerSales(id);
    var paid = docs.reduce(function (s, d) { return s + DB.docPaid(d); }, 0);
    var ledger = [];
    docs.forEach(function (d) {
      ledger.push({ date: d.date, kind: 'invoice', label: 'Invoice ' + d.number, sub: DB.docStatus(d), amount: DB.docTotals(d).total, positive: true });
      (d.payments || []).forEach(function (p) {
        ledger.push({ date: p.date, kind: 'payment', label: 'Payment · ' + (p.mode || 'Cash'), sub: 'Against ' + d.number, amount: p.amount, positive: false });
      });
    });
    ledger.sort(function (a, b) { return b.date.localeCompare(a.date); });

    return '<div class="page-head"><div class="ph-text"><div class="crumb"><a href="#/customers">Customers</a>' + icon('chevronRight') + '<span>' + esc(c.name) + '</span></div></div>' +
      '<div class="page-actions"><button class="btn btn-outline" onclick="App.customerModal(\'' + c.id + '\')">' + icon('edit') + 'Edit</button>' +
      '<button class="btn btn-primary" onclick="App.go(\'#/invoices/new?customer=' + c.id + '\')">' + icon('plus') + 'New invoice</button></div></div>' +
      '<div class="card" style="padding:20px;margin-bottom:16px"><div class="detail-head" style="margin:0">' + avatarHtml(c.name, 52, 'detail-avatar') +
      '<div style="min-width:0"><h2 style="margin:0;font-size:20px;letter-spacing:-.4px">' + esc(c.name) + '</h2>' +
      '<div class="flex gap10 mt4" style="flex-wrap:wrap;font-size:12px;color:var(--muted)"><span>' + icon('phone') + ' ' + esc(c.phone || '—') + '</span><span>' + icon('mail') + ' ' + esc(c.email || '—') + '</span><span>' + icon('pin') + ' ' + esc(c.city || '—') + '</span></div></div>' +
      '<div style="margin-left:auto;text-align:right"><div class="faint" style="font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase">Outstanding</div><div style="font-size:22px;font-weight:700" class="' + (balance > 0 ? 'text-red' : 'text-green') + '">' + DB.formatINR(balance) + '</div></div></div>' +
      '<div class="divider"></div><div class="grid grid-3">' +
      '<div><div class="faint" style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em">GSTIN</div><div style="font-weight:600;margin-top:3px">' + esc(c.gstin || 'Unregistered') + '</div></div>' +
      '<div><div class="faint" style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em">Billing address</div><div style="font-size:12.5px;margin-top:3px;line-height:1.5">' + esc([c.address, c.city, c.state, c.pincode].filter(Boolean).join(', ') || '—') + '</div></div>' +
      '<div><div class="faint" style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em">Since</div><div style="font-weight:600;margin-top:3px">' + DB.prettyDate(c.createdAt) + '</div></div></div></div>' +

      '<div class="grid grid-3 mb16">' +
      '<div class="card rep-tile"><div class="rl">Total sales</div><div class="rv">' + DB.formatINR(sales, false) + '</div><div class="rs">' + docs.length + ' invoices</div></div>' +
      '<div class="card rep-tile"><div class="rl">Collected</div><div class="rv text-green">' + DB.formatINR(paid, false) + '</div><div class="rs">All payments</div></div>' +
      '<div class="card rep-tile"><div class="rl">Outstanding</div><div class="rv ' + (balance > 0 ? 'text-red' : 'text-green') + '">' + DB.formatINR(balance, false) + '</div><div class="rs">' + (balance > 0 ? 'Needs follow-up' : 'All settled') + '</div></div></div>' +

      '<div class="grid grid-2"><div class="card list-card"><div class="card-head"><div><h3>Invoices</h3><div class="sub">All bills for this customer</div></div></div><div class="table-wrap"><table class="data"><thead><tr><th>Invoice</th><th>Date</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody>' +
      (docs.length ? docs.map(function (d) {
        return '<tr class="row-link" onclick="App.go(\'#/invoices/' + d.id + '\')"><td class="strong">' + esc(d.number) + '</td><td class="muted">' + DB.prettyDate(d.date) + '</td><td class="num">' + DB.formatINR(DB.docTotals(d).total) + '</td><td>' + statusBadge(DB.docStatus(d)) + '</td></tr>';
      }).join('') : '<tr><td colspan="4">' + emptyState('invoice', 'No invoices', 'Create the first invoice for this customer.') + '</td></tr>') +
      '</tbody></table></div></div>' +
      '<div class="card list-card"><div class="card-head"><div><h3>Ledger</h3><div class="sub">Invoices and payments</div></div></div><div class="card-body" style="padding:4px 18px 14px">' +
      (ledger.length ? ledger.slice(0, 12).map(function (l) {
        return '<div class="ledger-row"><span class="li" style="background:' + (l.kind === 'payment' ? 'var(--green-soft);color:var(--green)' : 'var(--brand-soft);color:var(--brand)') + '">' + icon(l.kind === 'payment' ? 'card' : 'invoice') + '</span>' +
          '<div class="lm"><b>' + esc(l.label) + '</b><span>' + DB.prettyDate(l.date) + ' · ' + esc(l.sub) + '</span></div>' +
          '<div class="lr ' + (l.kind === 'payment' ? 'text-green' : '') + '">' + (l.kind === 'payment' ? '− ' : '') + DB.formatINR(l.amount) + '</div></div>';
      }).join('') : emptyState('receipt', 'No activity yet', 'Invoices and payments will appear here.')) + '</div></div></div>';
  }

  /* =========================================================
     Purchases
     ========================================================= */
  function purchasesView() {
    var docs = DB.docs('purchase').sort(function (a, b) { return b.date.localeCompare(a.date); });
    var total = docs.reduce(function (s, d) { return s + DB.docTotals(d).total; }, 0);
    var due = docs.reduce(function (s, d) { var b = DB.docBalance(d); return s + (b > 0 ? b : 0); }, 0);
    return '<div class="page-head"><div class="ph-text"><div class="crumb"><a href="#/home">Home</a>' + icon('chevronRight') + '<span>Purchases</span></div>' +
      '<h1 class="page-title">Purchases</h1><p class="page-sub">Record supplier bills and track what you owe.</p></div>' +
      '<div class="page-actions"><button class="btn btn-primary" onclick="App.purchaseModal()">' + icon('plus') + 'Record purchase</button></div></div>' +
      '<div class="grid grid-3 mb16">' +
      '<div class="card rep-tile"><div class="rl">Total purchases</div><div class="rv">' + DB.formatINR(total, false) + '</div><div class="rs">' + docs.length + ' bills</div></div>' +
      '<div class="card rep-tile"><div class="rl">Payable to vendors</div><div class="rv ' + (due > 0 ? 'text-amber' : 'text-green') + '">' + DB.formatINR(due, false) + '</div><div class="rs">Outstanding bills</div></div>' +
      '<div class="card rep-tile"><div class="rl">Vendors</div><div class="rv">' + DB.data().vendors.length + '</div><div class="rs">Active suppliers</div></div></div>' +
      '<div class="card list-card"><div class="table-wrap"><table class="data"><thead><tr><th>Bill</th><th>Vendor</th><th>Date</th><th class="num">Amount</th><th class="num">Balance</th><th>Status</th><th></th></tr></thead><tbody>' +
      (docs.length ? docs.map(function (d) {
        var v = DB.vendor(d.vendorId);
        return '<tr><td class="strong">' + esc(d.number) + '</td><td>' + esc(v ? v.name : '—') + '</td><td class="muted">' + DB.prettyDate(d.date) + '</td>' +
          '<td class="num">' + DB.formatINR(DB.docTotals(d).total) + '</td><td class="num">' + DB.formatINR(DB.docBalance(d)) + '</td><td>' + statusBadge(DB.docStatus(d)) + '</td>' +
          '<td class="actions"><button class="icon-btn" onclick="App.editDoc(\'purchase\',\'' + d.id + '\')" title="View">' + icon('eye') + '</button>' +
          '<button class="icon-btn" onclick="App.purchasePayModal(\'' + d.id + '\')" title="Record payment">' + icon('wallet') + '</button></td></tr>';
      }).join('') : '<tr><td colspan="7">' + emptyState('bag', 'No purchases yet', 'Record a supplier bill to start tracking payables.', '<button class="btn btn-primary btn-sm" onclick="App.purchaseModal()">Record purchase</button>') + '</td></tr>') +
      '</tbody></table></div></div>';
  }
  function purchaseModal() {
    var vendors = DB.data().vendors;
    openModal(
      modalHead('Record purchase', 'Add a supplier bill. You can record part payments too.') +
      '<div class="modal-body"><form id="purchase-form" onsubmit="App.savePurchase(event)">' +
      '<div class="form-grid"><div class="field"><label>Vendor</label><select class="select" id="pf-vendor">' + vendors.map(function (v) { return '<option value="' + v.id + '">' + esc(v.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Vendor bill no.</label><input class="input" id="pf-bill" placeholder="e.g. ND-1042" /></div>' +
      '<div class="field"><label>Bill date</label><input class="input" type="date" id="pf-date" value="' + DB.today() + '" /></div>' +
      '<div class="field"><label>Due date</label><input class="input" type="date" id="pf-due" value="' + DB.addDays(DB.today(), 15) + '" /></div>' +
      '<div class="field"><label>Taxable amount (₹)</label><input class="input" id="pf-amount" type="number" min="1" step="0.01" placeholder="10000" required /></div>' +
      '<div class="field"><label>GST rate</label><select class="select" id="pf-gst">' + [0, 5, 12, 18, 28].map(function (r) { return '<option value="' + r + '" ' + (r === 18 ? 'selected' : '') + '>' + r + '%</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Amount paid now (₹)</label><input class="input" id="pf-paid" type="number" min="0" step="0.01" value="0" /></div>' +
      '<div class="field"><label>Payment mode</label><select class="select" id="pf-mode"><option>Bank Transfer</option><option>Cash</option><option>UPI</option><option>Cheque</option></select></div></div>' +
      '<div class="info-banner mt12">' + icon('bag') + '<span>The purchase adds to payables and its items are recorded against the vendor.</span></div></form></div>' +
      '<div class="modal-foot"><div class="spacer"></div><button class="btn btn-outline" onclick="App.closeModal()">Cancel</button><button class="btn btn-primary" onclick="document.getElementById(\'purchase-form\').requestSubmit()">Save purchase</button></div>',
      { cls: 'wide' });
  }
  function savePurchase(e) {
    if (e) e.preventDefault();
    var vendorId = (document.getElementById('pf-vendor') || {}).value;
    var bill = (document.getElementById('pf-bill') || {}).value.trim();
    var amount = Number((document.getElementById('pf-amount') || {}).value);
    var gst = Number((document.getElementById('pf-gst') || {}).value) || 0;
    var paid = Number((document.getElementById('pf-paid') || {}).value) || 0;
    var mode = (document.getElementById('pf-mode') || {}).value || 'Bank Transfer';
    if (!vendorId || !amount || amount <= 0) { toast('Enter vendor and taxable amount', 'error'); return; }
    var doc = {
      id: DB.uid('d'), type: 'purchase', number: DB.nextNumber('purchase'), vendorId: vendorId,
      customerId: null, date: (document.getElementById('pf-date') || {}).value || DB.today(),
      dueDate: (document.getElementById('pf-due') || {}).value || DB.today(),
      items: [{ productId: null, name: 'Goods purchased' + (bill ? ' — bill ' + bill : ''), hsn: '', qty: 1, rate: amount, disc: 0, tax: gst, unit: 'lot' }],
      extraDiscount: 0, notes: bill ? 'Vendor bill ' + bill : '',
      payments: paid > 0 ? [{ id: DB.uid('pay'), amount: paid, mode: mode, date: DB.today(), note: 'Paid at purchase entry' }] : [],
      draft: false, stockApplied: false, createdAt: new Date().toISOString()
    };
    DB.addDocument(doc);
    closeModal(); render(); toast('Purchase recorded');
  }
  function purchasePayModal(id) {
    var doc = DB.docById(id);
    if (!doc) return;
    var bal = DB.docBalance(doc);
    if (bal <= 0.01) { toast('This purchase is fully paid', 'info'); return; }
    openModal(
      modalHead('Pay vendor', doc.number + ' · balance ' + DB.formatINR(bal)) +
      '<div class="modal-body"><div class="field"><label>Amount</label><div class="input-group"><span class="prefix">₹</span><input id="ppv-amount" type="number" min="0.01" step="0.01" value="' + bal.toFixed(2) + '" /></div></div>' +
      '<div class="form-grid mt12"><div class="field"><label>Mode</label><select class="select" id="ppv-mode"><option>Bank Transfer</option><option>Cash</option><option>UPI</option><option>Cheque</option></select></div>' +
      '<div class="field"><label>Date</label><input class="input" type="date" id="ppv-date" value="' + DB.today() + '" /></div></div></div>' +
      '<div class="modal-foot"><div class="spacer"></div><button class="btn btn-outline" onclick="App.closeModal()">Cancel</button><button class="btn btn-primary" onclick="App.saveVendorPayment(\'' + id + '\')">Save payment</button></div>',
      { cls: 'narrow' });
  }
  function saveVendorPayment(id) {
    var amount = Number((document.getElementById('ppv-amount') || {}).value);
    if (!amount || amount <= 0) { toast('Enter a valid amount', 'error'); return; }
    if (paymentExceedsBalance(id, amount)) return;
    DB.addPayment(id, { amount: amount, mode: (document.getElementById('ppv-mode') || {}).value, date: (document.getElementById('ppv-date') || {}).value || DB.today(), note: 'Vendor payment' });
    closeModal(); render(); toast('Vendor payment recorded');
  }

  /* =========================================================
     Payments
     ========================================================= */
  function paymentsView() {
    var rows = [];
    DB.invoices().forEach(function (d) {
      (d.payments || []).forEach(function (p) {
        var c = DB.customer(d.customerId);
        rows.push({ payment: p, doc: d, party: c });
      });
    });
    rows.sort(function (a, b) { return (b.payment.date + b.payment.id).localeCompare(a.payment.date + a.payment.id); });
    var rangeStart = DB.daysAgo(30);
    var received30 = rows.filter(function (r) { return r.payment.date >= rangeStart; }).reduce(function (s, r) { return s + Number(r.payment.amount); }, 0);
    var todayTotal = rows.filter(function (r) { return r.payment.date === DB.today(); }).reduce(function (s, r) { return s + Number(r.payment.amount); }, 0);
    var byMode = {};
    rows.forEach(function (r) { byMode[r.payment.mode || 'Other'] = (byMode[r.payment.mode || 'Other'] || 0) + Number(r.payment.amount); });
    var st = DB.stats(30);
    return '<div class="page-head"><div class="ph-text"><div class="crumb"><a href="#/home">Home</a>' + icon('chevronRight') + '<span>Payments</span></div>' +
      '<h1 class="page-title">Payments</h1><p class="page-sub">Every rupee received, in one place.</p></div>' +
      '<div class="page-actions"><button class="btn btn-outline" onclick="App.exportPayments()">' + icon('download') + 'Export</button>' +
      '<button class="btn btn-primary" onclick="App.recordPaymentModal()">' + icon('plus') + 'Record payment</button></div></div>' +
      '<div class="grid grid-4 mb16">' +
      '<div class="card kpi green"><div class="kpi-top"><span class="kpi-ico">' + icon('wallet') + '</span><span class="kpi-label">Received (30 days)</span></div><div class="kpi-value">' + DB.formatINR(received30, false) + '</div><div class="kpi-meta">' + rows.filter(function (r) { return r.payment.date >= rangeStart; }).length + ' payments</div></div>' +
      '<div class="card kpi"><div class="kpi-top"><span class="kpi-ico">' + icon('sun') + '</span><span class="kpi-label">Today</span></div><div class="kpi-value">' + DB.formatINR(todayTotal, false) + '</div><div class="kpi-meta">' + rows.filter(function (r) { return r.payment.date === DB.today(); }).length + ' payments today</div></div>' +
      '<div class="card kpi red"><div class="kpi-top"><span class="kpi-ico">' + icon('clock') + '</span><span class="kpi-label">Outstanding</span></div><div class="kpi-value">' + DB.formatINR(st.outstanding, false) + '</div><div class="kpi-meta">Across all invoices</div></div>' +
      '<div class="card kpi violet"><div class="kpi-top"><span class="kpi-ico">' + icon('card') + '</span><span class="kpi-label">UPI &amp; online</span></div><div class="kpi-value">' + DB.formatINR((byMode.UPI || 0) + (byMode.Card || 0) + (byMode['Bank Transfer'] || 0), false) + '</div><div class="kpi-meta">Digital collections</div></div>' +
      '</div>' +
      '<div class="card list-card"><div class="card-head"><div><h3>Payment history</h3><div class="sub">' + rows.length + ' transactions</div></div><div class="right"><span class="badge green">' + icon('check') + 'Auto-reconciled</span></div></div>' +
      '<div class="table-wrap"><table class="data"><thead><tr><th>Date</th><th>Customer</th><th>Invoice</th><th>Mode</th><th class="num">Amount</th><th></th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (r) {
        return '<tr><td class="muted nowrap">' + DB.prettyDate(r.payment.date) + '</td>' +
          '<td><div class="flex gap8">' + avatarHtml(r.party ? r.party.name : '?', 26, 'cust-avatar') + '<span>' + esc(r.party ? r.party.name : '—') + '</span></div></td>' +
          '<td><a class="link" href="#/invoices/' + r.doc.id + '">' + esc(r.doc.number) + '</a></td>' +
          '<td><span class="badge gray">' + esc(r.payment.mode || '—') + '</span></td>' +
          '<td class="num text-green fw7">+' + DB.formatINR(r.payment.amount) + '</td>' +
          '<td class="actions"><button class="icon-btn" onclick="App.removePayment(\'' + r.doc.id + '\',\'' + r.payment.id + '\')" title="Remove">' + icon('trash') + '</button></td></tr>';
      }).join('') : '<tr><td colspan="6">' + emptyState('card', 'No payments yet', 'Record your first payment against an invoice.', '<button class="btn btn-primary btn-sm" onclick="App.recordPaymentModal()">Record payment</button>') + '</td></tr>') +
      '</tbody></table></div></div>';
  }
  function exportPayments() {
    var rows = [];
    DB.invoices().forEach(function (d) {
      (d.payments || []).forEach(function (p) {
        var c = DB.customer(d.customerId);
        rows.push({ Date: p.date, Customer: c ? c.name : '', Invoice: d.number, Mode: p.mode, Amount: p.amount, Note: p.note || '' });
      });
    });
    DB.exportCsv('payments.csv', rows);
    toast('Payments exported');
  }
  function recordPaymentModal() {
    var unpaid = DB.invoices().filter(function (d) { return !d.draft && DB.docBalance(d) > 0.01; });
    if (!unpaid.length) { toast('No unpaid invoices — you are all settled!', 'info'); return; }
    openModal(
      modalHead('Record payment', 'Apply a payment to an unpaid invoice.') +
      '<div class="modal-body"><div class="field"><label>Invoice</label><select class="select" id="rp-invoice" onchange="App.rpInvoiceChange(this.value)">' +
      unpaid.map(function (d) { var c = DB.customer(d.customerId); return '<option value="' + d.id + '">' + esc(d.number) + ' · ' + esc(c ? c.name : '') + ' · ' + DB.formatINR(DB.docBalance(d)) + ' due</option>'; }).join('') + '</select></div>' +
      '<div class="form-grid mt12"><div class="field"><label>Amount</label><div class="input-group"><span class="prefix">₹</span><input id="rp-amount" type="number" min="0.01" step="0.01" value="' + DB.docBalance(unpaid[0]).toFixed(2) + '" /></div></div>' +
      '<div class="field"><label>Mode</label><select class="select" id="rp-mode"><option>UPI</option><option>Cash</option><option>Bank Transfer</option><option>Card</option><option>Cheque</option></select></div>' +
      '<div class="field"><label>Date</label><input class="input" type="date" id="rp-date" value="' + DB.today() + '" /></div>' +
      '<div class="field"><label>Reference</label><input class="input" id="rp-note" placeholder="Optional" /></div></div></div>' +
      '<div class="modal-foot"><div class="spacer"></div><button class="btn btn-outline" onclick="App.closeModal()">Cancel</button><button class="btn btn-primary" onclick="App.saveQuickPayment()">Save payment</button></div>',
      { cls: 'wide' });
  }
  function rpInvoiceChange(id) {
    var d = DB.docById(id);
    var el = document.getElementById('rp-amount');
    if (d && el) el.value = DB.docBalance(d).toFixed(2);
  }
  function saveQuickPayment() {
    var id = (document.getElementById('rp-invoice') || {}).value;
    var amount = Number((document.getElementById('rp-amount') || {}).value);
    if (!id || !amount || amount <= 0) { toast('Enter a valid amount', 'error'); return; }
    if (paymentExceedsBalance(id, amount)) return;
    DB.addPayment(id, { amount: amount, mode: (document.getElementById('rp-mode') || {}).value, date: (document.getElementById('rp-date') || {}).value || DB.today(), note: (document.getElementById('rp-note') || {}).value });
    closeModal(); render(); toast('Payment recorded');
  }

  /* =========================================================
     Expenses
     ========================================================= */
  function expensesView() {
    var expenses = DB.data().expenses.slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
    var month = DB.monthKey(DB.today());
    var thisMonth = expenses.filter(function (e) { return DB.monthKey(e.date) === month; });
    var monthTotal = thisMonth.reduce(function (s, e) { return s + Number(e.amount); }, 0);
    var catMap = {};
    expenses.forEach(function (e) { catMap[e.category] = (catMap[e.category] || 0) + Number(e.amount); });
    var topCats = Object.keys(catMap).map(function (k) { return { name: k, total: catMap[k] }; }).sort(function (a, b) { return b.total - a.total; }).slice(0, 5);
    var maxCat = Math.max.apply(null, topCats.map(function (c) { return c.total; }).concat([1]));
    return '<div class="page-head"><div class="ph-text"><div class="crumb"><a href="#/home">Home</a>' + icon('chevronRight') + '<span>Expenses</span></div>' +
      '<h1 class="page-title">Expenses</h1><p class="page-sub">Track every rupee that leaves the business.</p></div>' +
      '<div class="page-actions"><button class="btn btn-primary" onclick="App.expenseModal()">' + icon('plus') + 'Record expense</button></div></div>' +
      '<div class="grid grid-3 mb16">' +
      '<div class="card rep-tile"><div class="rl">This month</div><div class="rv">' + DB.formatINR(monthTotal, false) + '</div><div class="rs">' + thisMonth.length + ' entries</div></div>' +
      '<div class="card rep-tile"><div class="rl">All time</div><div class="rv">' + DB.formatINR(expenses.reduce(function (s, e) { return s + Number(e.amount); }, 0), false) + '</div><div class="rs">' + expenses.length + ' entries</div></div>' +
      '<div class="card rep-tile"><div class="rl">Biggest category</div><div class="rv">' + esc(topCats[0] ? topCats[0].name : '—') + '</div><div class="rs">' + (topCats[0] ? DB.formatINR(topCats[0].total, false) : 'No expenses') + '</div></div></div>' +
      '<div class="grid grid-2-1"><div class="card list-card"><div class="card-head"><div><h3>All expenses</h3><div class="sub">Newest first</div></div></div><div class="table-wrap"><table class="data"><thead><tr><th>Category</th><th>Vendor / note</th><th>Date</th><th>Mode</th><th class="num">Amount</th><th></th></tr></thead><tbody>' +
      (expenses.length ? expenses.map(function (e) {
        return '<tr><td><div class="flex gap8"><span class="badge gray">' + esc(e.category) + '</span></div></td>' +
          '<td><span class="strong" style="font-size:12.5px">' + esc(e.vendor || '—') + '</span><span class="sub">' + esc(e.note || '') + '</span></td>' +
          '<td class="muted nowrap">' + DB.prettyDate(e.date) + '</td><td class="muted">' + esc(e.mode || '—') + '</td>' +
          '<td class="num strong">' + DB.formatINR(e.amount) + '</td>' +
          '<td class="actions"><button class="icon-btn" onclick="App.deleteExpense(\'' + e.id + '\')" title="Delete">' + icon('trash') + '</button></td></tr>';
      }).join('') : '<tr><td colspan="6">' + emptyState('trendDown', 'No expenses yet', 'Record rent, salaries, transport and more.', '<button class="btn btn-primary btn-sm" onclick="App.expenseModal()">Record expense</button>') + '</td></tr>') +
      '</tbody></table></div></div>' +
      '<div class="card list-card"><div class="card-head"><div><h3>By category</h3><div class="sub">All time</div></div></div><div class="card-body" style="padding:8px 18px 16px">' +
      topCats.map(function (c) {
        return '<div class="bar-row"><span class="bt">' + esc(c.name) + '</span><span class="bar"><i style="width:' + Math.round(c.total / maxCat * 100) + '%"></i></span><span class="bv">' + DB.formatINR(c.total, false) + '</span></div>';
      }).join('') + '</div></div></div>';
  }
  function expenseModal() {
    var cats = ['Shop Rent', 'Electricity', 'Salaries', 'Transport', 'Packaging', 'Internet', 'Marketing', 'Office Supplies', 'Repairs', 'Other'];
    openModal(
      modalHead('Record expense', 'Add a business expense to keep your books clean.') +
      '<div class="modal-body"><form id="expense-form" onsubmit="App.saveExpense(event)">' +
      '<div class="form-grid"><div class="field"><label>Category</label><select class="select" id="xf-cat">' + cats.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Amount (₹) *</label><input class="input" id="xf-amount" type="number" min="1" step="0.01" required placeholder="0.00" /></div>' +
      '<div class="field"><label>Date</label><input class="input" type="date" id="xf-date" value="' + DB.today() + '" /></div>' +
      '<div class="field"><label>Paid via</label><select class="select" id="xf-mode"><option>UPI</option><option>Cash</option><option>Bank Transfer</option><option>Card</option></select></div>' +
      '<div class="field"><label>Vendor</label><input class="input" id="xf-vendor" placeholder="e.g. BESCOM" /></div>' +
      '<div class="field"><label>Note</label><input class="input" id="xf-note" placeholder="Optional description" /></div></div></form></div>' +
      '<div class="modal-foot"><div class="spacer"></div><button class="btn btn-outline" onclick="App.closeModal()">Cancel</button><button class="btn btn-primary" onclick="document.getElementById(\'expense-form\').requestSubmit()">Save expense</button></div>',
      { cls: 'wide' });
  }
  function saveExpense(e) {
    if (e) e.preventDefault();
    var amount = Number((document.getElementById('xf-amount') || {}).value);
    if (!amount || amount <= 0) { toast('Enter a valid amount', 'error'); return; }
    DB.addExpense({
      category: (document.getElementById('xf-cat') || {}).value,
      amount: amount,
      date: (document.getElementById('xf-date') || {}).value || DB.today(),
      mode: (document.getElementById('xf-mode') || {}).value,
      vendor: (document.getElementById('xf-vendor') || {}).value.trim(),
      note: (document.getElementById('xf-note') || {}).value.trim()
    });
    closeModal(); render(); toast('Expense recorded');
  }
  function deleteExpense(id) {
    confirmDialog('Delete expense?', 'This entry will be removed from your books.', 'Delete', true, function () {
      DB.deleteExpense(id); closeModal(); render(); toast('Expense deleted');
    });
  }

  /* =========================================================
     Reports
  ========================================================= */
  function reportsView() {
    var days = UI.reportDays;
    var st = DB.stats(days);
    var tops = DB.topProducts(days).slice(0, 6);
    var maxP = Math.max.apply(null, tops.map(function (t) { return t.revenue; }).concat([1]));
    var topC = DB.topCustomers(days).slice(0, 5);
    var maxC = Math.max.apply(null, topC.map(function (t) { return t.sales; }).concat([1]));
    var aging = { current: 0, d15: 0, d30: 0, d60: 0, old: 0 };
    DB.invoices().forEach(function (d) {
      if (d.draft) return;
      var bal = DB.docBalance(d);
      if (bal <= 0) return;
      var diff = Math.round((new Date(DB.today()) - new Date(d.dueDate)) / 86400000);
      if (diff <= 0) aging.current += bal;
      else if (diff <= 15) aging.d15 += bal;
      else if (diff <= 30) aging.d30 += bal;
      else if (diff <= 60) aging.d60 += bal;
      else aging.old += bal;
    });
    var agingRows = [
      { label: 'Not due yet', val: aging.current, cls: 'green' },
      { label: '1–15 days overdue', val: aging.d15, cls: 'amber' },
      { label: '16–30 days overdue', val: aging.d30, cls: 'amber' },
      { label: '31–60 days overdue', val: aging.d60, cls: 'red' },
      { label: '60+ days overdue', val: aging.old, cls: 'red' }
    ];
    var maxAge = Math.max.apply(null, agingRows.map(function (r) { return r.val; }).concat([1]));
    return '<div class="page-head"><div class="ph-text"><div class="crumb"><a href="#/home">Home</a>' + icon('chevronRight') + '<span>Reports</span></div>' +
      '<h1 class="page-title">Business reports</h1><p class="page-sub">Sales, GST and receivable insights for your business.</p></div>' +
      '<div class="page-actions"><select class="select select-inline" style="width:auto" onchange="App.setReportDays(this.value)">' +
      [7, 30, 90].map(function (d) { return '<option value="' + d + '" ' + (days === d ? 'selected' : '') + '>Last ' + d + ' days</option>'; }).join('') +
      '</select><button class="btn btn-outline" onclick="App.exportReport()">' + icon('download') + 'Export report</button></div></div>' +
      '<div class="rep-kpis">' +
      '<div class="card rep-tile"><div class="rl">Net sales</div><div class="rv">' + DB.formatINR(st.sales, false) + '</div><div class="rs">' + st.count + ' invoices · avg ' + DB.formatINR(st.avgInvoice, false) + '</div></div>' +
      '<div class="card rep-tile"><div class="rl">Tax collected</div><div class="rv">' + DB.formatINR(st.tax.total, false) + '</div><div class="rs">CGST + SGST + IGST</div></div>' +
      '<div class="card rep-tile"><div class="rl">Outstanding</div><div class="rv ' + (st.outstanding > 0 ? 'text-amber' : 'text-green') + '">' + DB.formatINR(st.outstanding, false) + '</div><div class="rs">' + (st.overdue > 0 ? DB.formatINR(st.overdue, false) + ' overdue' : 'Nothing overdue') + '</div></div>' +
      '<div class="card rep-tile"><div class="rl">Expenses</div><div class="rv">' + DB.formatINR(st.expenses, false) + '</div><div class="rs">Net margin ' + (st.sales > 0 ? Math.round((st.sales - st.expenses) / st.sales * 100) : 0) + '%</div></div>' +
      '</div>' +
      '<div class="grid grid-2-1 mb16"><div class="card list-card"><div class="card-head"><div><h3>Sales trend</h3><div class="sub">Daily net sales · last ' + days + ' days</div></div><span class="badge ' + (st.trend >= 0 ? 'green' : 'red') + '">' + Math.abs(Math.round(st.trend)) + '% vs prior period</span></div>' +
      '<div class="card-body" style="padding:10px 16px 14px"><div class="chart-wrap">' + chartSvg(st.series) + '</div><div class="chart-labels"><span>' + DB.shortDate(st.series[0].date) + '</span><span>' + DB.shortDate(st.series[Math.floor(st.series.length / 2)].date) + '</span><span>Today</span></div></div></div>' +
      '<div class="card list-card"><div class="card-head"><div><h3>GST summary</h3><div class="sub">Collected on sales</div></div></div><div class="card-body" style="padding:14px 18px 16px">' +
      '<div class="tax-box" style="grid-template-columns:1fr 1fr"><div class="tax-cell"><div class="tl">CGST</div><div class="tv">' + DB.formatINR(st.tax.cgst, false) + '</div><div class="td">Central tax</div></div>' +
      '<div class="tax-cell"><div class="tl">SGST</div><div class="tv">' + DB.formatINR(st.tax.sgst, false) + '</div><div class="td">State tax</div></div></div>' +
      '<div class="tax-box mt8" style="grid-template-columns:1fr 1fr"><div class="tax-cell"><div class="tl">IGST</div><div class="tv">' + DB.formatINR(st.tax.igst, false) + '</div><div class="td">Inter-state</div></div>' +
      '<div class="tax-cell"><div class="tl">Total tax</div><div class="tv">' + DB.formatINR(st.tax.total, false) + '</div><div class="td">Payable</div></div></div>' +
      '<p style="font-size:10.5px;color:var(--faint);margin:10px 0 0;line-height:1.5">Estimate only. File GSTR-1 with your actual tax liability.</p></div></div></div>' +
      '<div class="grid grid-2"><div class="card list-card"><div class="card-head"><div><h3>Top products</h3><div class="sub">By revenue · last ' + days + ' days</div></div></div><div class="card-body" style="padding:8px 18px 16px">' +
      (tops.length ? tops.map(function (t) {
        return '<div class="bar-row"><span class="bt" title="' + attr(t.name) + '">' + esc(t.name) + '</span><span class="bar"><i style="width:' + Math.round(t.revenue / maxP * 100) + '%"></i></span><span class="bv">' + DB.formatINR(t.revenue, false) + '</span></div>';
      }).join('') : emptyState('package', 'No sales yet', 'Create invoices to see product performance.')) + '</div></div>' +
      '<div class="card list-card"><div class="card-head"><div><h3>Receivables ageing</h3><div class="sub">Who owes you, and for how long</div></div></div><div class="card-body" style="padding:8px 18px 16px">' +
      agingRows.map(function (r) {
        return '<div class="bar-row"><span class="bt">' + r.label + '</span><span class="bar"><i style="width:' + Math.round(r.val / maxAge * 100) + '%;background:' + (r.cls === 'green' ? 'var(--green)' : r.cls === 'amber' ? 'var(--amber)' : 'var(--red)') + '"></i></span><span class="bv">' + DB.formatINR(r.val, false) + '</span></div>';
      }).join('') + '</div></div></div>' +
      '<div class="card list-card mt16"><div class="card-head"><div><h3>Top customers</h3><div class="sub">By sales · last ' + days + ' days</div></div></div><div class="table-wrap"><table class="data"><thead><tr><th>Customer</th><th>Invoices</th><th>Outstanding</th><th class="num">Sales</th><th></th></tr></thead><tbody>' +
      (topC.length ? topC.map(function (t) {
        var c = DB.customer(t.customerId);
        if (!c) return '';
        return '<tr class="row-link" onclick="App.go(\'#/customers/' + t.customerId + '\')"><td><div class="flex gap8">' + avatarHtml(c.name, 26, 'cust-avatar') + '<span class="strong">' + esc(c.name) + '</span></div></td>' +
          '<td class="muted">' + t.count + '</td><td class="' + (DB.customerBalance(t.customerId) > 0 ? 'text-red' : 'muted') + '">' + DB.formatINR(DB.customerBalance(t.customerId), false) + '</td>' +
          '<td class="num strong">' + DB.formatINR(t.sales) + '</td><td class="actions">' + '<div class="bar" style="width:80px;display:inline-block"><i style="display:block;height:7px;border-radius:5px;background:var(--brand);width:' + Math.round(t.sales / maxC * 100) + '%"></i></div>' + '</td></tr>';
      }).join('') : '<tr><td colspan="5">' + emptyState('users', 'No customer sales', 'Create invoices to see top customers.') + '</td></tr>') +
      '</tbody></table></div></div>';
  }
  function setReportDays(d) { UI.reportDays = Number(d); render(); }
  function exportReport() {
    var st = DB.stats(UI.reportDays);
    var rows = [
      { Metric: 'Period', Value: 'Last ' + UI.reportDays + ' days' },
      { Metric: 'Net sales', Value: st.sales.toFixed(2) },
      { Metric: 'Invoices', Value: st.count },
      { Metric: 'Average invoice', Value: st.avgInvoice.toFixed(2) },
      { Metric: 'Collected', Value: st.collected.toFixed(2) },
      { Metric: 'Outstanding', Value: st.outstanding.toFixed(2) },
      { Metric: 'Overdue', Value: st.overdue.toFixed(2) },
      { Metric: 'Expenses', Value: st.expenses.toFixed(2) },
      { Metric: 'CGST', Value: st.tax.cgst.toFixed(2) },
      { Metric: 'SGST', Value: st.tax.sgst.toFixed(2) },
      { Metric: 'IGST', Value: st.tax.igst.toFixed(2) },
      { Metric: 'Total tax', Value: st.tax.total.toFixed(2) }
    ];
    DB.exportCsv('report-last-' + UI.reportDays + '-days.csv', rows);
    toast('Report exported');
  }

  /* =========================================================
     Settings
  ========================================================= */
  function settingsView() {
    var c = DB.data().company;
    return '<div class="page-head"><div class="ph-text"><div class="crumb"><a href="#/home">Home</a>' + icon('chevronRight') + '<span>Settings</span></div>' +
      '<h1 class="page-title">Settings</h1><p class="page-sub">Business profile, invoice preferences and data.</p></div></div>' +
      '<div class="grid grid-2-1"><div style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="card"><div class="card-head"><div><h3>Business profile</h3><div class="sub">Shown on every invoice you create</div></div></div>' +
      '<div class="card-body"><form id="settings-form" onsubmit="App.saveSettings(event)">' +
      '<div class="form-grid"><div class="field"><label>Business name</label><input class="input" id="set-name" value="' + attr(c.name) + '" /></div>' +
      '<div class="field"><label>GSTIN</label><input class="input" id="set-gstin" value="' + attr(c.gstin) + '" style="text-transform:uppercase" /></div>' +
      '<div class="field"><label>Phone</label><input class="input" id="set-phone" value="' + attr(c.phone) + '" /></div>' +
      '<div class="field"><label>Email</label><input class="input" id="set-email" value="' + attr(c.email) + '" /></div>' +
      '<div class="field span-2" style="grid-column:span 2"><label>Address</label><input class="input" id="set-address" value="' + attr(c.address) + '" /></div>' +
      '<div class="field"><label>City</label><input class="input" id="set-city" value="' + attr(c.city) + '" /></div>' +
      '<div class="field"><label>Pincode</label><input class="input" id="set-pincode" value="' + attr(c.pincode) + '" /></div>' +
      '<div class="field"><label>State</label><input class="input" id="set-state" value="' + attr(c.state) + '" /></div>' +
      '<div class="field"><label>UPI ID</label><input class="input" id="set-upi" value="' + attr(c.upi) + '" /></div>' +
      '<div class="field span-2" style="grid-column:span 2"><label>Bank details</label><input class="input" id="set-bank" value="' + attr(c.bank) + '" /></div>' +
      '</div>' +
      '<div class="divider"></div><div class="form-grid"><div class="field"><label>Invoice number prefix</label><input class="input" id="set-prefix" value="' + attr(c.prefix) + '" maxlength="8" /></div>' +
      '<div class="field"><label>Default terms</label><input class="input" id="set-terms" value="' + attr(c.terms) + '" /></div></div>' +
      '<div class="flex gap8 mt16"><button class="btn btn-primary" type="submit">' + icon('save') + 'Save settings</button>' +
      '<button class="btn btn-outline" type="button" onclick="App.render()">Reset changes</button></div></form></div></div>' +
      '<div class="card"><div class="card-head"><div><h3>Invoice preferences</h3></div></div><div class="card-body">' +
      '<div class="sum-row"><span>Currency</span><b>INR (₹)</b></div><div class="sum-row"><span>Tax scheme</span><b>GST</b></div>' +
      '<div class="sum-row"><span>Rounding</span><b>Nearest rupee</b></div><div class="sum-row"><span>Default due date</span><b>15 days</b></div>' +
      '<div class="info-banner mt12">' + icon('sparkles') + '<span>Tip: use the prefix to organise invoices per store or financial year.</span></div></div></div>' +
      '</div><div style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="card" style="padding:18px"><div class="flex gap12"><span class="kpi-ico" style="width:38px;height:38px;border-radius:10px;background:var(--brand-soft);color:var(--brand);display:grid;place-items:center">' + icon(currentTheme()==='dark'?'sun':'moon') + '</span><div><b style="font-size:13.5px">Appearance</b><div style="font-size:11.5px;color:var(--muted)">' + (currentTheme()==='dark'?'Dark theme is on.':'Light theme is on.') + '</div></div></div>' +
      '<p style="font-size:11.5px;color:var(--muted);line-height:1.55;margin:10px 0 12px">Switch between light and dark mode. Your choice is saved on this device.</p>' +
      '<button class="btn btn-outline btn-block" id="theme-toggle" onclick="App.toggleTheme()">' + icon(currentTheme()==='dark'?'sun':'moon') + (currentTheme()==='dark' ? 'Switch to light theme' : 'Switch to dark theme') + '</button></div>' +
      '<div class="card install-card" id="install-card" style="padding:18px"><div class="flex gap12"><span class="kpi-ico" style="width:38px;height:38px;border-radius:10px;background:var(--brand-soft);color:var(--brand);display:grid;place-items:center">' + icon('download') + '</span><div><b style="font-size:13.5px">Install Slap</b><div style="font-size:11.5px;color:var(--muted)">Full-screen &amp; offline-ready</div></div></div>' +
      '<p class="install-help" style="font-size:11.5px;color:var(--muted);line-height:1.55;margin:10px 0 12px">' + esc(installHelp()) + '</p>' +
      '<button class="btn btn-primary btn-block install-btn" onclick="App.promptInstall()"' + (isStandalone() ? ' disabled' : '') + '>' + (isStandalone() ? 'Installed' : 'Install app') + '</button></div>' +
      '<div class="card" style="padding:18px"><div class="flex gap12"><span class="kpi-ico" style="width:38px;height:38px;border-radius:10px;background:var(--brand-soft);color:var(--brand);display:grid;place-items:center">' + icon('user') + '</span><div><b style="font-size:13.5px">' + esc(UI.user.name) + '</b><div style="font-size:11.5px;color:var(--muted)">' + esc(UI.user.role) + ' · ' + esc(UI.user.phone) + '</div></div></div>' +
      '<div class="divider"></div><div class="sum-row"><span>Plan</span><b>Slap Pro</b></div><div class="sum-row"><span>Businesses</span><b>1</b></div><div class="sum-row"><span>Data</span><b>Local browser</b></div>' +
      '<button class="btn btn-outline btn-block mt12" onclick="App.profileMenu()">Manage profile</button></div>' +
      '<div class="card" style="padding:18px;border-color:#ffd4dc"><b style="font-size:13px;color:var(--red)">Danger zone</b><p style="font-size:11.5px;color:var(--muted);line-height:1.55;margin:5px 0 12px">Reset all invoices, customers and products back to fresh demo data.</p>' +
      '<button class="btn btn-danger btn-block" onclick="App.resetData()">' + icon('refresh') + 'Reset demo data</button></div>' +
      '<div class="card" style="padding:18px"><div style="font-size:11px;color:var(--faint);line-height:1.65">Slap · v1.0<br>Independent UI recreation built from public product information. Not affiliated with Swipe, Nextspeed Technologies, Flipkart or its SLAP app. All data stays in this browser.</div></div>' +
      '</div></div>';
  }
  function saveSettings(e) {
    if (e) e.preventDefault();
    var c = DB.data().company;
    c.name = (document.getElementById('set-name') || {}).value.trim() || c.name;
    c.gstin = (document.getElementById('set-gstin') || {}).value.trim().toUpperCase();
    c.phone = (document.getElementById('set-phone') || {}).value.trim();
    c.email = (document.getElementById('set-email') || {}).value.trim();
    c.address = (document.getElementById('set-address') || {}).value.trim();
    c.city = (document.getElementById('set-city') || {}).value.trim();
    c.pincode = (document.getElementById('set-pincode') || {}).value.trim();
    c.state = (document.getElementById('set-state') || {}).value.trim();
    c.upi = (document.getElementById('set-upi') || {}).value.trim();
    c.bank = (document.getElementById('set-bank') || {}).value.trim();
    c.prefix = ((document.getElementById('set-prefix') || {}).value.trim() || 'INV').toUpperCase();
    c.terms = (document.getElementById('set-terms') || {}).value.trim();
    DB.persist(); render(); toast('Business settings saved');
  }
  function toggleTheme() {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    setTheme(next);
    render();
    toast(next === 'dark' ? 'Dark theme on' : 'Light theme on');
  }
  function resetData() {
    confirmDialog('Reset all demo data?', 'Every invoice, customer, product, payment and expense will be replaced with the original sample data. This cannot be undone.', 'Reset data', true, function () {
      DB.reset(); UI.editor = null; UI.invoiceTab = 'all'; UI.invoiceQuery = ''; UI.pos = { cart: [], customerId: 'c6', query: '', category: 'All' };
      closeModal(); go('#/home'); render(); toast('Demo data reset');
    });
  }

  /* =========================================================
     Overlays: search, notifications, profile, company
  ========================================================= */
  function openSearch() {
    openModal(
      '<div class="search-palette"><div class="palette-input">' + icon('search') + '<input id="palette-input" placeholder="Search invoices, customers, products…" oninput="App.searchInput(this.value)" autocomplete="off" />' +
      '<kbd style="font-size:10px;border:1px solid var(--line);border-bottom-width:2px;border-radius:5px;padding:1px 5px;color:var(--muted)">ESC</kbd></div>' +
      '<div class="palette-list" id="palette-results">' + paletteResults('') + '</div></div>',
      { cls: 'search-palette' });
    setTimeout(function () { var i = document.getElementById('palette-input'); if (i) i.focus(); }, 50);
  }
  function paletteResults(q) {
    if (!q.trim()) {
      var quick = [
        { kind: 'Create', label: 'New invoice', sub: 'N', route: '#/invoices/new', icon: 'plus' },
        { kind: 'Create', label: 'New estimate', sub: '', route: '#/estimates/new', icon: 'file' },
        { kind: 'Navigate', label: 'POS billing', sub: '', route: '#/pos', icon: 'monitor' },
        { kind: 'Navigate', label: 'Customers', sub: '', route: '#/customers', icon: 'users' },
        { kind: 'Navigate', label: 'Products & inventory', sub: '', route: '#/products', icon: 'package' },
        { kind: 'Navigate', label: 'Reports', sub: '', route: '#/reports', icon: 'bar' }
      ];
      return '<div class="palette-group">Quick actions</div>' + quick.map(function (r) {
        return '<div class="palette-item" onclick="App.paletteGo(\'' + r.route + '\')"><span class="pi">' + icon(r.icon) + '</span><b>' + r.label + '</b><span>' + r.sub + '</span></div>';
      }).join('');
    }
    var results = DB.searchAll(q);
    if (!results.length) return '<div class="palette-empty">No results for “' + esc(q) + '”.</div>';
    var groups = {};
    results.forEach(function (r) { (groups[r.kind] = groups[r.kind] || []).push(r); });
    return Object.keys(groups).map(function (g) {
      return '<div class="palette-group">' + g + '</div>' + groups[g].map(function (r) {
        return '<div class="palette-item" onclick="App.paletteGo(\'' + r.route + '\')"><span class="pi">' + icon(r.icon) + '</span><b>' + esc(r.label) + '</b><span>' + esc(r.sub) + '</span><span style="margin-left:auto;font-weight:600;color:var(--ink-2)">' + esc(r.amount) + '</span></div>';
      }).join('');
    }).join('');
  }
  function searchInput(q) {
    var el = document.getElementById('palette-results');
    if (el) el.innerHTML = paletteResults(q);
  }
  function paletteGo(route) { closeModal(); go(route); }
  function notifications() {
    var acts = DB.data().activity;
    openModal(
      modalHead('Notifications', acts.length + ' recent updates') +
      '<div class="modal-body" style="padding-top:4px"><div class="mini-list">' +
      acts.map(function (a) {
        var ic = a.kind === 'payment' ? 'card' : a.kind === 'stock' ? 'alert' : a.kind === 'purchase' ? 'bag' : 'invoice';
        var bg = a.kind === 'stock' ? 'var(--amber-soft);color:var(--amber)' : a.kind === 'payment' ? 'var(--green-soft);color:var(--green)' : 'var(--brand-soft);color:var(--brand)';
        return '<div class="mini-row"><span class="mi" style="background:' + bg + '">' + icon(ic) + '</span><div class="mm"><b style="font-weight:550;font-size:12.4px;white-space:normal;line-height:1.4">' + esc(a.text) + '</b><span>' + DB.relativeDate(a.date) + '</span></div></div>';
      }).join('') + '</div></div><div class="modal-foot"><div class="spacer"></div><button class="btn btn-outline" onclick="App.closeModal()">Close</button></div>',
      { cls: 'narrow' });
  }
  function profileMenu() {
    openModal(
      modalHead('Your account') +
      '<div class="modal-body"><div class="flex gap12" style="padding:4px 2px 14px"><div class="avatar" style="width:46px;height:46px;font-size:16px">' + esc(initials(UI.user.name)) + '</div>' +
      '<div><b style="font-size:15px">' + esc(UI.user.name) + '</b><div style="font-size:12px;color:var(--muted)">' + esc(UI.user.phone) + ' · Owner</div></div></div>' +
      '<div class="itos"></div><div style="display:flex;flex-direction:column;gap:2px">' +
      '<button class="nav-item" style="border:0;background:none;text-align:left" onclick="App.closeModal();App.go(\'#/settings\')">' + icon('settings') + 'Business settings</button>' +
      '<button class="nav-item" style="border:0;background:none;text-align:left" onclick="App.closeModal();App.go(\'#/reports\')">' + icon('bar') + 'Reports</button>' +
      '<button class="nav-item" style="border:0;background:none;text-align:left" onclick="App.notifications()">' + icon('bell') + 'Notifications</button>' +
      '<button class="nav-item" style="border:0;background:none;text-align:left;color:var(--red)" onclick="App.signOut()">' + icon('logout') + 'Log out</button>' +
      '</div></div>',
      { cls: 'narrow' });
  }
  function companyMenu() {
    var c = DB.data().company;
    openModal(
      modalHead('Business', 'Switch or manage your business') +
      '<div class="modal-body"><button class="company-switch" style="width:100%;background:#eef2ff;border-color:#dfe5ff"><span class="company-avatar">' + esc(initials(c.name)) + '</span><span class="company-meta"><b>' + esc(c.name) + '</b><span>GSTIN ' + esc(c.gstin) + '</span></span>' + icon('check') + '</button>' +
      '<button class="nav-item mt12" style="border:0;background:none;text-align:left" onclick="App.closeModal();App.go(\'#/settings\')">' + icon('settings') + 'Edit business profile</button>' +
      '<button class="nav-item" style="border:0;background:none;text-align:left" onclick="App.showToast(\'Multi-business switching is available on Slap Pro\',\'info\')">' + icon('plus') + 'Add another business <span class="badge violet" style="margin-left:auto">PRO</span></button>' +
      '</div>',
      { cls: 'narrow' });
  }

  /* =========================================================
     Route rendering
  ========================================================= */
  var TITLES = { home: 'Home', invoices: 'Invoices', estimates: 'Estimates', pos: 'POS Billing', products: 'Products', inventory: 'Inventory', customers: 'Customers', purchases: 'Purchases', payments: 'Payments', expenses: 'Expenses', reports: 'Reports', settings: 'Settings' };

  function ensureEditor(route) {
    var isEst = route.name === 'estimates';
    var type = isEst ? 'estimate' : 'invoice';
    if (route.parts[0] === 'new') {
      if (!UI.editor || !UI.editor._isNew || UI.editor.type !== type) {
        UI.editor = {
          id: null, _isNew: true, type: type, number: DB.nextNumber(type),
          customerId: (route.query && route.query.customer) || 'c6',
          date: DB.today(), dueDate: DB.addDays(DB.today(), 15),
          items: [blankItem()], extraDiscount: 0, notes: '', payments: [], draft: false, stockApplied: true
        };
      }
      return 'new';
    }
    if (route.parts[0] && route.parts[1] === 'edit') {
      var id = route.parts[0];
      if (!UI.editor || UI.editor._isNew || UI.editor.id !== id) {
        var doc = DB.docById(id);
        if (doc) { UI.editor = JSON.parse(JSON.stringify(doc)); UI.editor._isNew = false; }
        else { UI.editor = null; }
      }
      return 'edit';
    }
    return null;
  }

  function viewFor(route) {
    switch (route.name) {
      case 'home': return homeView();
      case 'pos': return posView();
      case 'products': return productsView();
      case 'inventory': return inventoryView();
      case 'customers':
        return route.parts[0] ? customerView(route.parts[0]) : customersView();
      case 'purchases': return purchasesView();
      case 'payments': return paymentsView();
      case 'expenses': return expensesView();
      case 'reports': return reportsView();
      case 'settings': return settingsView();
      case 'estimates':
        if (ensureEditor(route)) return editorView();
        if (route.parts[0]) return docView('estimate', route.parts[0]);
        return listView('estimates');
      case 'invoices':
        if (ensureEditor(route)) return editorView();
        if (route.parts[0]) return docView('invoice', route.parts[0]);
        return listView('invoices');
      default:
        return homeView();
    }
  }

  function render() {
    var route = currentRoute();
    if (!UI.authed) {
      document.title = 'Log in · Slap';
      root.innerHTML = loginView();
      return;
    }
    if (route.name === 'login' || !TITLES[route.name]) {
      if (location.hash !== '#/home') { location.hash = '#/home'; return; }
      route = { name: 'home', parts: [], query: {} };
    }
    document.title = TITLES[route.name] + ' · Slap';
    var content = viewFor(route);
    root.innerHTML = shell(route, content);
  }

  /* =========================================================
     Keyboard + lifecycle
  ========================================================= */
  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select';
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); return; }
    if (e.key === 'Escape') { if (modalRoot.innerHTML) { closeModal(); } return; }
    if (!typing && e.key === '/') { e.preventDefault(); openSearch(); }
    if (!typing && (e.key === 'n' || e.key === 'N') && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); newInvoice(); }
    if (modalRoot.innerHTML && e.key === 'Enter' && (e.target && e.target.id === 'palette-input')) {
      var first = modalRoot.querySelector('.palette-item');
      if (first) { e.preventDefault(); first.click(); }
    }
  });

  window.addEventListener('hashchange', function () {
    UI.sidebarOpen = false;
    render();
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  });

  /* =========================================================
     PWA install
  ========================================================= */
  var deferredInstall = null;

  function isStandalone() {
    try {
      return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    } catch (e) { return false; }
  }
  function isIosDevice() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function installHelp() {
    if (isStandalone()) return 'Slap is installed on this device. Open it from your home screen or app list.';
    if (isIosDevice()) return 'On iPhone or iPad: open this page in Safari, tap Share, then “Add to Home Screen”.';
    if (deferredInstall) return 'Install Slap for a full-screen, offline-ready app on this device.';
    return 'Use your browser menu → “Install app” (Chrome or Edge). Installation needs HTTPS or localhost.';
  }
  function refreshInstallUi() {
    var card = document.getElementById('install-card');
    if (card) {
      var btn = card.querySelector('.install-btn');
      var help = card.querySelector('.install-help');
      var installed = isStandalone();
      if (btn) { btn.disabled = installed; btn.textContent = installed ? 'Installed' : 'Install app'; }
      if (help) help.textContent = installHelp();
    }
    var link = document.querySelector('.install-link');
    if (link) link.hidden = isStandalone();
  }
  function promptInstall() {
    if (isStandalone()) { toast('Slap is already installed', 'info'); return; }
    if (!deferredInstall) {
      toast(isIosDevice() ? 'Tap Share → Add to Home Screen in Safari' : 'Use your browser menu → Install app', 'info');
      return;
    }
    var ev = deferredInstall;
    deferredInstall = null;
    ev.prompt();
    ev.userChoice.then(function (choice) {
      if (choice && choice.outcome === 'accepted') toast('Installing Slap…');
      else toast('Install dismissed', 'info');
      refreshInstallUi();
    }).catch(function () { refreshInstallUi(); });
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredInstall = e;
    refreshInstallUi();
  });
  window.addEventListener('appinstalled', function () {
    deferredInstall = null;
    refreshInstallUi();
    toast('Slap installed — open it from your home screen');
  });
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('sw.js').then(function () {
      refreshInstallUi();
    }).catch(function () { /* offline support unavailable; app still works */ });
  }

  /* =========================================================
     Public API used by inline handlers
  ========================================================= */
  window.App = {
    // auth
    phoneInput: phoneInput, sendOtp: sendOtp, backToPhone: backToPhone, otpInput: otpInput, otpKey: otpKey,
    verifyOtp: verifyOtp, googleLogin: googleLogin, signOut: signOut,
    // chrome
    go: go, render: render, closeModal: closeModal, confirmYes: function () { var cb = confirmCb; confirmCb = null; if (cb) cb(); },
    showToast: toast, toggleTheme: toggleTheme, openSidebar: function () { UI.sidebarOpen = true; render(); }, closeSidebar: function () { UI.sidebarOpen = false; render(); },
    profileMenu: profileMenu, companyMenu: companyMenu, notifications: notifications,
    openSearch: openSearch, searchInput: searchInput, paletteGo: paletteGo,
    // docs
    newInvoice: newInvoice, openDoc: openDoc, editDoc: editDoc, deleteDoc: deleteDoc, duplicateDoc: duplicateDoc,
    exportDocs: exportDocs, setInvoiceTab: setInvoiceTab, filterDocs: filterDocs,
    addRow: addRow, removeRow: removeRow, pickProduct: pickProduct, recalcEditor: recalcEditor,
    editorField: editorField, editorCustomer: editorCustomer, setTerms: setTerms, saveEditor: saveEditor, cancelEditor: cancelEditor,
    scanBill: scanBill, simulateScan: simulateScan, applyScan: applyScan,
    printDoc: printDoc, copyLink: copyLink, shareWhatsApp: shareWhatsApp,
    paymentModal: paymentModal, savePayment: savePayment, removePayment: removePayment, convertEstimate: convertEstimate,
    // pos
    posAdd: posAdd, posQty: posQty, posRemove: posRemove, posClear: posClear, posCustomer: posCustomer,
    posSearch: posSearch, posCategory: posCategory, posCheckout: posCheckout, completeSale: completeSale,
    posSavedCarts: function () { toast('Saved carts are a Pro feature in this demo', 'info'); },
    scanBarcode: function () { toast('Barcode scanner ready — scan an item at the counter', 'info'); },
    // products
    productModal: productModal, saveProduct: saveProduct, deleteProduct: deleteProduct,
    stockModal: stockModal, saveStock: saveStock, filterProducts: filterProducts, filterProductCat: filterProductCat,
    exportProducts: exportProducts, stockInModal: stockInModal, saveStockIn: saveStockIn,
    // customers
    customerModal: customerModal, saveCustomer: saveCustomer, deleteCustomer: deleteCustomer, customerMenu: customerMenu,
    filterCustomers: filterCustomers, exportCustomers: exportCustomers,
    // purchases
    purchaseModal: purchaseModal, savePurchase: savePurchase, purchasePayModal: purchasePayModal, saveVendorPayment: saveVendorPayment,
    // payments
    recordPaymentModal: recordPaymentModal, rpInvoiceChange: rpInvoiceChange, saveQuickPayment: saveQuickPayment, exportPayments: exportPayments,
    // expenses
    expenseModal: expenseModal, saveExpense: saveExpense, deleteExpense: deleteExpense,
    // reports/settings
    setReportDays: setReportDays, exportReport: exportReport, saveSettings: saveSettings, resetData: resetData,
    // pwa
    promptInstall: promptInstall, refreshInstallUi: refreshInstallUi
  };

  /* boot */
  render();
  if (!location.hash) {
    try { history.replaceState(null, '', UI.authed ? '#/home' : '#/login'); } catch (e) {}
  }

})();
