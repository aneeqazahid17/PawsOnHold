// Shared helpers used by every page. Loaded as an external script (the Content-Security-Policy forbids inline scripts).
'use strict';

/** fetch() wrapper: sends cookies, parses JSON, and throws an Error carrying status + field errors. */
async function api(path, { method = 'GET', json, form } = {}) {
  const opts = { method, credentials: 'same-origin', headers: {} };
  if (json !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(json); }
  if (form) opts.body = form; // browser sets the multipart boundary itself
  let res;
  try { res = await fetch(path, opts); } catch (e) { throw Object.assign(new Error('Cannot reach the server. Check your connection.'), { status: 0 }); }
  let data = {};
  try { data = await res.json(); } catch (e) { /* empty body */ }
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong.'), { status: res.status, fields: data.fields || {} });
  return data;
}

/** Tiny DOM builder. Text always goes in via textContent, so user-supplied text can never become HTML (XSS-safe). */
function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach((c) => c != null && node.append(c));
  return node;
}

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const photoSrc = (p) => p || '/img/placeholder.svg';
function fmtDate(iso) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
const fmtRange = (a, b) => `${fmtDate(a)} to ${fmtDate(b)}`;
const todayISO = () => new Date().toISOString().slice(0, 10);

/** Header: mobile menu button + logged-in / logged-out links. Returns the logged-in user or null. */
async function initNav() {
  const toggle = document.getElementById('nav-toggle');
  const nav = document.getElementById('main-nav');
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  const here = location.pathname.replace(/\/$/, '') || '/';
  nav.querySelectorAll('a[href]').forEach((a) => {
    if (a.getAttribute('href') === here || (here === '/' && a.getAttribute('href') === '/')) a.setAttribute('aria-current', 'page');
  });

  let user = null;
  try { user = (await api('/api/auth/me')).user; } catch (e) { /* not logged in */ }
  if (user) {
    document.querySelectorAll('[data-guest]').forEach((n) => (n.hidden = true));
    document.querySelectorAll('[data-user]').forEach((n) => (n.hidden = false));
    const dash = document.getElementById('nav-dashboard');
    dash.href = user.role === 'owner' ? '/owner-dashboard.html' : '/caregiver-dashboard.html';
    const av = document.getElementById('nav-avatar');
    av.textContent = user.fullName.trim().charAt(0).toUpperCase();
    av.setAttribute('aria-label', `My profile (${user.fullName})`);
    document.getElementById('logout').addEventListener('click', async () => {
      await api('/api/auth/logout', { method: 'POST' });
      location.href = '/';
    });
  }
  return user;
}

/** For pages that need a login: send visitors to the login page, or to their own dashboard if the role is wrong. */
async function requireLogin(role) {
  const user = await initNav();
  if (!user) { location.replace('/login.html'); return null; }
  if (role && user.role !== role) {
    location.replace(user.role === 'owner' ? '/owner-dashboard.html' : '/caregiver-dashboard.html');
    return null;
  }
  return user;
}

if (document.body.dataset.public !== undefined) initNav();

/** Scroll reveal: cards fade up the first time they scroll into view (skipped if the visitor prefers reduced motion). */
(function revealOnScroll() {
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const items = document.querySelectorAll('.step, .role-card, .faq, .contact-block, .danger-zone, .how > h2');
  if (!items.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.15 });
  items.forEach((n) => { n.classList.add('reveal'); io.observe(n); });
})();
