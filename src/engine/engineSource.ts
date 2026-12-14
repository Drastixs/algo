/**
 * JavaScript that runs inside each platform web view, from document start.
 *
 * It is a string because Hermes does not keep function source, so a function
 * cannot be turned into a script. Keep it ES5, and do not use backticks or
 * dollar-brace in it.
 *
 * HELPERS are pure and are unit tested in node. MAIN uses the DOM.
 * The script expects `CFG` (EngineConfig) in scope.
 */

export const HELPERS = String.raw`
function algoRx(source) {
  try { return new RegExp(source); } catch (e) { return /(?!)/; }
}

function algoClassify(routes, path) {
  for (var i = 0; i < routes.length; i++) {
    var r = routes[i];
    var re = algoRx(r.match);
    if (re.test(path)) {
      var redirect = r.redirect ? path.replace(re, r.redirect) : null;
      return { kind: r.kind, redirect: redirect && redirect !== path ? redirect : null };
    }
  }
  return { kind: 'other', redirect: null };
}

function algoHandle(pattern, reserved, pathname) {
  var m = algoRx(pattern).exec(pathname || '');
  if (!m || !m[1]) return null;
  var h = m[1];
  try { h = decodeURIComponent(h); } catch (e) {}
  h = h.replace(/\/+$/, '').toLowerCase();
  if (!h || reserved.indexOf(h) !== -1) return null;
  return h;
}
`;

export const MAIN = String.raw`
var D = document;
var H = D.documentElement;
var P = CFG.platform;
var allow = {};
var itemSel = '';
var authorSels = [];
var ownerSels = [];
var clickSels = [];
var styleEl = null;
var noticeEl = null;
var noticeKey = '';
var counted = typeof WeakSet === 'function' ? new WeakSet() : null;
var unsentPosts = 0;
var queued = false;
var S = { path: null, route: 'other', handle: null, owner: null, granted: null };

function post(message) {
  try { window.ReactNativeWebView.postMessage(JSON.stringify(message)); } catch (e) {}
}

function currentPath() { return location.pathname + location.search; }

function searching() { return Date.now() < CFG.searchEndsAt; }

function valid(list) {
  var out = [];
  for (var i = 0; i < (list || []).length; i++) {
    try { D.querySelector(list[i]); out.push(list[i]); } catch (e) {}
  }
  return out;
}

function pauseMedia() {
  var media = D.querySelectorAll('video, audio');
  for (var i = 0; i < media.length; i++) { try { if (!media[i].paused) media[i].pause(); } catch (e) {} }
}

function display(handle) { return P.displayPrefix + handle; }

function buildCss() {
  var rules = [];
  var items = valid(P.itemSelectors);
  for (var i = 0; i < items.length; i++) rules.push(items[i] + ':not([data-algo-ok]){display:none!important}');
  var hide = valid(P.hide);
  for (var j = 0; j < hide.length; j++) rules.push(hide[j] + '{display:none!important}');
  var content = valid(P.pageContentSelectors);
  for (var k = 0; k < content.length; k++) {
    rules.push('html[data-algo-route="watch"]:not([data-algo-owner-ok]) ' + content[k] + '{visibility:hidden!important}');
  }
  rules.push('html[data-algo-cover] body{visibility:hidden!important;overflow:hidden!important}');
  rules.push('html[data-algo-locked]:not([data-algo-route="dm"]) body{visibility:hidden!important}');
  rules.push(
    '#algo-notice{all:initial;position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483647;display:flex;' +
    'align-items:center;justify-content:center;padding:32px 24px;box-sizing:border-box;background:#FFFFFF;color:#111214;' +
    'font:16px/1.45 Roboto,system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased}' +
    '#algo-notice *{box-sizing:border-box;font-family:inherit}' +
    '#algo-notice .algo-c{width:100%;max-width:360px}' +
    '#algo-notice .algo-k{font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#6B6F76;margin:0 0 12px}' +
    '#algo-notice .algo-t{font-size:24px;line-height:1.25;font-weight:600;margin:0 0 8px;letter-spacing:-.01em;word-break:break-word}' +
    '#algo-notice .algo-b{font-size:16px;color:#6B6F76;margin:0 0 28px}' +
    '#algo-notice button{display:block;width:100%;height:48px;margin:8px 0 0;border:0;border-radius:12px;' +
    'font-size:16px;font-weight:600;background:#F2F2F4;color:#111214;cursor:pointer}' +
    '#algo-notice button.algo-p{background:#111214;color:#FFFFFF}' +
    '@media (prefers-color-scheme: dark){#algo-notice{background:#0E0F11;color:#ECEEF1}' +
    '#algo-notice .algo-k,#algo-notice .algo-b{color:#9AA0A8}' +
    '#algo-notice button{background:#1C1D21;color:#ECEEF1}#algo-notice button.algo-p{background:#ECEEF1;color:#0E0F11}}'
  );
  return rules.join('\n');
}

function compile() {
  P = CFG.platform;
  allow = {};
  for (var i = 0; i < CFG.allow.length; i++) allow[CFG.allow[i]] = true;
  itemSel = valid(P.itemSelectors).join(',');
  authorSels = valid(P.authorSelectors);
  ownerSels = valid(P.pageOwnerSelectors);
  clickSels = valid(P.click);
  if (!styleEl) {
    styleEl = D.createElement('style');
    styleEl.id = 'algo-style';
  }
  styleEl.textContent = buildCss();
  if (styleEl.parentNode !== H) H.appendChild(styleEl);
  if (CFG.locked) H.setAttribute('data-algo-locked', ''); else H.removeAttribute('data-algo-locked');
}

function linkHandle(a) {
  if (!a) return null;
  var path = a.pathname;
  if (!path) { try { path = new URL(a.getAttribute('href'), location.href).pathname; } catch (e) { return null; } }
  return algoHandle(P.handlePattern, P.reservedHandles, path);
}

function itemAllowed(el) {
  for (var i = 0; i < authorSels.length; i++) {
    var h = linkHandle(el.querySelector(authorSels[i]));
    if (h && allow[h]) return true;
  }
  return false;
}

function clearMarks() {
  var marked = D.querySelectorAll('[data-algo-ok]');
  for (var i = 0; i < marked.length; i++) marked[i].removeAttribute('data-algo-ok');
}

function onRoute(entry) {
  var p = currentPath();
  if (p === S.path) return;
  var r = algoClassify(P.routes, p);
  if (r.redirect) { location.replace(r.redirect); return; }
  S.path = p;
  S.route = r.kind;
  S.handle = r.kind === 'profile' ? algoHandle(P.handlePattern, P.reservedHandles, location.pathname) : null;
  S.owner = null;
  if (r.kind === 'watch' && P.keepFoundVideos && searching()) S.granted = p;
  H.setAttribute('data-algo-route', r.kind);
  H.removeAttribute('data-algo-owner-ok');
  clearMarks();
  post({ t: 'route', kind: r.kind, path: p, entry: entry });
  run();
}

function noticeFor() {
  var r = S.route;
  var s = searching();
  if (CFG.locked && r !== 'dm') return null;
  if (r === 'blocked') {
    return { t: 'Hidden by Algo', b: 'This part of ' + P.name + ' is filtered out.', a: [['home', 'Back to feed', 1]] };
  }
  if (r === 'search' && !s) {
    return {
      t: 'Search is limited',
      b: 'Find an account by its username and see its posts. A search lasts 5 minutes.',
      a: [['search', 'Start a 5-minute search', 1], ['home', 'Back to feed']]
    };
  }
  var outside = null;
  if (r === 'profile' && S.handle && !allow[S.handle] && !s) outside = S.handle;
  if (r === 'watch' && S.owner && !allow[S.owner] && !s && S.granted !== S.path) outside = S.owner;
  if (outside) {
    return {
      t: display(outside) + ' is not on your allowlist',
      b: 'Add this account to see its posts, or start a 5-minute search to look now.',
      a: [['add', 'Add to allowlist', 1, outside], ['search', 'Start a 5-minute search'], ['home', 'Back to feed']]
    };
  }
  if (r === 'feed' && CFG.allow.length === 0) {
    return {
      t: 'Choose who to see',
      b: 'Your ' + P.name + ' allowlist is empty. Import the accounts you follow, or add them one at a time.',
      a: [['allowlist', 'Choose accounts', 1]]
    };
  }
  return null;
}

function renderNotice(n) {
  var key = n ? JSON.stringify(n) : '';
  if (key === noticeKey && (!n || (noticeEl && noticeEl.parentNode))) return;
  noticeKey = key;
  if (noticeEl && noticeEl.parentNode) noticeEl.parentNode.removeChild(noticeEl);
  noticeEl = null;
  if (!n) { H.removeAttribute('data-algo-cover'); return; }
  H.setAttribute('data-algo-cover', '');
  pauseMedia();
  var root = D.createElement('div');
  root.id = 'algo-notice';
  var card = D.createElement('div');
  card.className = 'algo-c';
  function text(tag, cls, value) {
    var el = D.createElement(tag);
    el.className = cls;
    el.textContent = value;
    card.appendChild(el);
  }
  text('div', 'algo-k', 'Algo');
  text('div', 'algo-t', n.t);
  text('div', 'algo-b', n.b);
  n.a.forEach(function (action) {
    var btn = D.createElement('button');
    btn.type = 'button';
    btn.textContent = action[1];
    if (action[2]) btn.className = 'algo-p';
    btn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (action[0] === 'home') { location.assign(P.homePath); return; }
      post({ t: 'action', action: action[0], handle: action[3] || null });
    });
    card.appendChild(btn);
  });
  root.appendChild(card);
  H.appendChild(root);
  noticeEl = root;
}

function run() {
  queued = false;
  if (CFG.locked && S.route !== 'dm') pauseMedia();

  for (var c = 0; c < clickSels.length; c++) {
    var target = D.querySelector(clickSels[c]);
    if (target) { try { target.click(); } catch (e) {} }
  }

  if (S.route === 'watch') {
    for (var o = 0; o < ownerSels.length && !S.owner; o++) S.owner = linkHandle(D.querySelector(ownerSels[o]));
    var ownerOk = (S.owner && allow[S.owner]) || searching() || S.granted === S.path;
    if (ownerOk) H.setAttribute('data-algo-owner-ok', '');
    else { H.removeAttribute('data-algo-owner-ok'); pauseMedia(); }
  }

  renderNotice(noticeFor());

  if (!itemSel) return;
  var showAll = S.route === 'profile' && S.handle && (allow[S.handle] || searching());
  var items = D.querySelectorAll(itemSel + ':not([data-algo-ok])');
  for (var i = 0; i < items.length; i++) {
    var el = items[i];
    if (!showAll && !itemAllowed(el)) continue;
    el.setAttribute('data-algo-ok', '');
    if (S.route === 'dm' || !counted || counted.has(el)) continue;
    counted.add(el);
    var parent = el.parentElement;
    if (!parent || !parent.closest(itemSel)) unsentPosts++;
  }
}

function queue() {
  if (queued) return;
  queued = true;
  (window.requestAnimationFrame || setTimeout)(run);
}

function startBrowse() {
  compile();
  onRoute('load');
  ['pushState', 'replaceState'].forEach(function (name) {
    var original = history[name];
    history[name] = function () {
      var result = original.apply(this, arguments);
      onRoute(name === 'pushState' ? 'push' : 'replace');
      return result;
    };
  });
  window.addEventListener('popstate', function () { onRoute('pop'); });
  new MutationObserver(queue).observe(H, { childList: true, subtree: true });
  setInterval(function () {
    onRoute('push');
    run();
    if (unsentPosts > 0) { post({ t: 'posts', n: unsentPosts }); unsentPosts = 0; }
  }, 1000);
  window.__algo = {
    update: function (cfg) {
      var wasSearching = searching();
      CFG = cfg;
      compile();
      if (!wasSearching && searching() && S.route === 'watch' && P.keepFoundVideos) S.granted = S.path;
      var redirect = algoClassify(P.routes, currentPath());
      S.path = null;
      clearMarks();
      if (redirect.redirect) { location.replace(redirect.redirect); return; }
      onRoute('config');
    },
    pause: pauseMedia
  };
}

function startImport() {
  var def = CFG.importDef;
  var found = {};
  var list = [];
  var idle = 0;
  var waited = 0;
  var jumped = false;
  var linkSels = valid(def.linkSelectors);
  function scrollAll() {
    window.scrollTo(0, D.documentElement.scrollHeight);
    var boxes = D.querySelectorAll('div[role="dialog"] div');
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i];
      if (b.scrollHeight > b.clientHeight + 20 && /(auto|scroll)/.test(getComputedStyle(b).overflowY)) b.scrollTop = b.scrollHeight;
    }
  }
  function nameFor(a, handle) {
    var t = (a.innerText || a.textContent || '').trim().split('\n')[0].trim();
    if (!t) { var img = a.querySelector('img[alt]'); t = img ? img.getAttribute('alt') : ''; }
    if (t && t.toLowerCase().replace(/^@/, '') === handle.replace(/^@/, '')) t = '';
    return t.length > 80 ? t.slice(0, 80) : t;
  }
  setInterval(function () {
    var path = currentPath();
    if (algoRx(P.loginMatch).test(location.pathname)) { post({ t: 'import', status: 'login', accounts: list }); return; }
    if (algoRx(def.listMatch).test(path)) {
      var added = 0;
      for (var s = 0; s < linkSels.length; s++) {
        var links = D.querySelectorAll(linkSels[s]);
        for (var i = 0; i < links.length; i++) {
          var h = linkHandle(links[i]);
          if (!h) continue;
          var name = nameFor(links[i], h);
          if (!found[h]) { found[h] = { handle: h, name: name }; list.push(found[h]); added++; }
          else if (!found[h].name && name) { found[h].name = name; added++; }
        }
      }
      idle = added ? 0 : idle + 1;
      var done = idle >= 6;
      post({ t: 'import', status: done ? 'done' : 'reading', accounts: list });
      if (!done) scrollAll();
      return;
    }
    waited++;
    if (def.next && !jumped) {
      var own = null;
      try { own = D.querySelector(def.next.selector); } catch (e) {}
      var ownPath = own && own.pathname;
      if (ownPath && ownPath.length > 1 && algoHandle(P.handlePattern, P.reservedHandles, ownPath)) {
        jumped = true;
        location.assign(ownPath.replace(/\/+$/, '') + def.next.suffix);
        return;
      }
    }
    if (waited > 20) post({ t: 'import', status: 'failed', accounts: list });
    else post({ t: 'import', status: 'opening', accounts: list });
  }, 1000);
}

if (!window.__algoStarted) {
  window.__algoStarted = true;
  if (CFG.mode === 'import') startImport(); else startBrowse();
}
`;
