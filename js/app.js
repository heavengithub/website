// =====================================================
//  HIERARCHY — Shared App Logic v7
// =====================================================

var DB_KEY = 'hierarchy_signups_v6';
var DB = {
  getAll: function() { try { return JSON.parse(localStorage.getItem(DB_KEY)||'[]'); } catch(e) { return []; } },
  getById: function(id) { return DB.getAll().find(function(r){ return r.id===id; })||null; },
  save: function(record) {
    var all = DB.getAll();
    record.id        = 'H-' + Date.now();
    record.timestamp = new Date().toISOString();
    record.date      = new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'});
    record.time      = new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'});
    all.unshift(record);
    localStorage.setItem(DB_KEY, JSON.stringify(all));
    return record;
  },
  clear: function() { localStorage.removeItem(DB_KEY); },
  count: function() { return DB.getAll().length; }
};

// ── CURSOR — Bulletproof implementation ──────────────────
(function() {
  // Only run on non-touch desktop
  var isTouchDevice = (('ontouchstart' in window) || (navigator.maxTouchPoints > 0));
  if (isTouchDevice) return;

  var dot  = document.getElementById('cursor-dot');
  var ring = document.getElementById('cursor-ring');
  if (!dot || !ring) return;

  // Start off-screen
  var mx = -200, my = -200;
  var rx = -200, ry = -200;

  // Move dot immediately on every mousemove
  document.addEventListener('mousemove', function(e) {
    mx = e.clientX;
    my = e.clientY;
    // Dot follows instantly — no lag
    dot.style.left = mx + 'px';
    dot.style.top  = my + 'px';
  }, { passive: true });

  // Ring lerps behind dot
  function lerp(a, b, t) { return a + (b - a) * t; }
  var raf;
  function ringLoop() {
    rx = lerp(rx, mx, 0.12);
    ry = lerp(ry, my, 0.12);
    ring.style.left = rx + 'px';
    ring.style.top  = ry + 'px';
    raf = requestAnimationFrame(ringLoop);
  }
  ringLoop();

  // Click feedback
  document.addEventListener('mousedown', function() { document.body.classList.add('c-click'); });
  document.addEventListener('mouseup',   function() { document.body.classList.remove('c-click'); });

  // Hover state — applied to all interactive elements
  function bindHover(el) {
    el.addEventListener('mouseenter', function() { document.body.classList.add('c-hover'); });
    el.addEventListener('mouseleave', function() { document.body.classList.remove('c-hover'); });
  }

  // Initial bind
  document.querySelectorAll('a, button, [role="button"], input[type="range"], .perm-row, .t-dot, .faq-q, .stat-cell, .feat-tile, .asset-tile, .step-row, .toggle-track').forEach(bindHover);

  // Watch for elements added later (modals, dynamic content)
  if (window.MutationObserver) {
    new MutationObserver(function(mutations) {
      mutations.forEach(function(m) {
        m.addedNodes.forEach(function(node) {
          if (node.nodeType !== 1) return;
          var targets = node.querySelectorAll ? node.querySelectorAll('a, button, [role="button"], input[type="range"], .perm-row, .t-dot, .faq-q') : [];
          targets.forEach(bindHover);
          // Also bind the node itself if it matches
          if (node.matches && node.matches('a, button, [role="button"]')) bindHover(node);
        });
      });
    }).observe(document.body, { childList: true, subtree: true });
  }
})();

// ── NAV: scroll shrink + mobile burger ───────────────────
(function() {
  var nav    = document.querySelector('.main-nav');
  var burger = document.getElementById('nav-burger');
  var links  = document.querySelector('.nav-links');

  if (nav) {
    function onScroll() { nav.classList.toggle('scrolled', window.scrollY > 60); }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
  if (burger && links) {
    burger.addEventListener('click', function() { links.classList.toggle('open'); });
    links.querySelectorAll('a').forEach(function(a) {
      a.addEventListener('click', function() { links.classList.remove('open'); });
    });
  }
})();

// ── SCROLL ANIMATIONS ────────────────────────────────────
function initScrollAnim() {
  var els = document.querySelectorAll('.fade-up');
  if (!window.IntersectionObserver) {
    els.forEach(function(el) { el.classList.add('visible'); });
    return;
  }
  var obs = new IntersectionObserver(function(entries) {
    entries.forEach(function(e) {
      if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); }
    });
  }, { threshold: 0.08 });
  els.forEach(function(el) { obs.observe(el); });
}

// ── CORPUS FORMATTER ─────────────────────────────────────
function initCorpusInput() {
  var inp = document.getElementById('corpus-input');
  if (!inp) return;
  inp.addEventListener('input', function() {
    var raw = inp.value.replace(/[^0-9]/g, '');
    inp.value = raw ? parseInt(raw, 10).toLocaleString('en-IN') : '';
  });
}

// ── RISK LABEL ───────────────────────────────────────────
var RISK_LABELS_MAP = { 1:'Very Conservative', 2:'Conservative', 3:'Balanced', 4:'Growth', 5:'Aggressive' };
function updateRiskLabel(v) {
  var el = document.getElementById('risk-label-text');
  if (el) el.textContent = RISK_LABELS_MAP[parseInt(v)] || 'Balanced';
}

// ── MODAL ─────────────────────────────────────────────────
var _pendingRecord = {};
var _permStates    = {};

function openSignupModal(context) {
  _pendingRecord = Object.assign({}, context);
  _permStates    = {};
  document.querySelectorAll('.perm-status').forEach(function(el) {
    el.textContent = 'Allow'; el.style.color = '';
  });
  ['su-name','su-email','su-phone'].forEach(function(id) {
    var el = document.getElementById(id); if (el) el.value = '';
  });
  var errEl = document.getElementById('su-error');
  if (errEl) { errEl.textContent = ''; errEl.style.display = 'none'; }
  showModalStep('modal-step-signup');
  var overlay = document.getElementById('signup-overlay');
  if (overlay) { overlay.style.display = 'flex'; document.body.style.overflow = 'hidden'; }
}

function closeSignupModal() {
  var overlay = document.getElementById('signup-overlay');
  if (overlay) overlay.style.display = 'none';
  document.body.style.overflow = '';
}

function showModalStep(stepId) {
  ['modal-step-signup','modal-step-perms','modal-step-success'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.style.display = (id === stepId) ? 'block' : 'none';
  });
}

function handleSignup() {
  var name  = ((document.getElementById('su-name')  || {}).value || '').trim();
  var email = ((document.getElementById('su-email') || {}).value || '').trim();
  var phone = ((document.getElementById('su-phone') || {}).value || '').trim();
  var errEl = document.getElementById('su-error');
  function showErr(msg) { if (errEl) { errEl.textContent = msg; errEl.style.display = 'block'; } }
  if (!name)                              return showErr('Please enter your full name.');
  if (!email || !email.includes('@'))     return showErr('Please enter a valid email address.');
  if (phone.replace(/\D/g,'').length < 10) return showErr('Please enter a valid 10-digit phone number.');
  _pendingRecord.name = name; _pendingRecord.email = email; _pendingRecord.phone = phone;
  showModalStep('modal-step-perms');
}

function requestPerm(type) {
  var statusEl = document.getElementById('perm-' + type + '-status');
  function markOk() { if (statusEl) { statusEl.textContent = 'Granted'; statusEl.style.color = '#2D7A4A'; } }
  function markNo() { if (statusEl) { statusEl.textContent = 'Denied';  statusEl.style.color = '#8B2A2A'; } }
  if (type === 'location') {
    if (!navigator.geolocation) { _permStates.location = { granted:false }; markNo(); return; }
    navigator.geolocation.getCurrentPosition(
      function(pos) { _permStates.location = { granted:true, lat:pos.coords.latitude, lng:pos.coords.longitude }; markOk(); },
      function()    { _permStates.location = { granted:false }; markNo(); }
    );
  } else if (type === 'notifications') {
    if (!('Notification' in window)) { _permStates.notifications = { granted:false }; markNo(); return; }
    Notification.requestPermission().then(function(r) { _permStates.notifications = { granted: r==='granted' }; r==='granted'?markOk():markNo(); });
  } else if (type === 'camera') {
    if (!navigator.mediaDevices) { _permStates.camera = { granted:false }; markNo(); return; }
    navigator.mediaDevices.getUserMedia({ video:true })
      .then(function(s) { s.getTracks().forEach(function(t){t.stop();}); _permStates.camera={granted:true}; markOk(); })
      .catch(function() { _permStates.camera={granted:false}; markNo(); });
  }
}

function finishOnboarding() {
  _pendingRecord.permissions = _permStates;
  var saved = DB.save(_pendingRecord);
  showModalStep('modal-step-success');
  setTimeout(function() { var f=document.getElementById('progress-fill'); if(f) f.style.width='100%'; }, 80);
  setTimeout(function() { closeSignupModal(); if (typeof onSignupComplete==='function') onSignupComplete(saved); }, 2700);
}

// ── HELPERS ───────────────────────────────────────────────
function fmtINR(n) {
  n = Math.round(n); if (isNaN(n)) return '—';
  if (n >= 1e7) return '₹'+(n/1e7).toFixed(2)+' Cr';
  if (n >= 1e5) return '₹'+(n/1e5).toFixed(1)+' L';
  if (n >= 1e3) return '₹'+(n/1e3).toFixed(1)+' K';
  return '₹'+n.toLocaleString('en-IN');
}
function fmtFull(n) { return '₹'+Math.round(n).toLocaleString('en-IN'); }
function esc(s) { return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function getRiskKey(v) { var n=parseInt(v||3); return n<=2?'conservative':n<=3?'balanced':'aggressive'; }
function fmtCorpus(raw) {
  var n = parseInt(raw||0,10); if (!n) return '—';
  if (n>=1e7) return '₹'+(n/1e7).toFixed(1)+' Cr';
  if (n>=1e5) return '₹'+(n/1e5).toFixed(1)+' L';
  return '₹'+n.toLocaleString('en-IN');
}

// ── INIT ──────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', function() {
  initScrollAnim();
  initCorpusInput();

  document.querySelectorAll('.horizon-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var p = btn.closest('.horizon-btns');
      if (p) p.querySelectorAll('.horizon-btn').forEach(function(b) { b.classList.remove('active'); });
      btn.classList.add('active');
    });
  });

  document.querySelectorAll('.liq-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var p = btn.closest('.liquidity-row');
      if (p) p.querySelectorAll('.liq-btn').forEach(function(b) { b.classList.remove('active'); });
      btn.classList.add('active');
    });
  });

  var rs = document.getElementById('risk-slider');
  if (rs) { rs.addEventListener('input', function() { updateRiskLabel(rs.value); }); updateRiskLabel(rs.value||3); }

  var overlay = document.getElementById('signup-overlay');
  if (overlay) { overlay.addEventListener('click', function(e) { if (e.target===overlay) closeSignupModal(); }); }
});
