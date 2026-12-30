/* PhotoMap connection mode + origin persistence + guarded QC fallback.
 * Based on 0.3.18-0001. No photo/index/Manifest data is touched.
 */
(function () {
  'use strict';
  var KEY = 'whatsomap.connection.v2';
  var LEGACY_COOKIE = 'whatsomap_qc_entry';
  var host = (location.hostname || '').toLowerCase().replace(/\.$/, '');
  var direct = host.indexOf('.direct.quickconnect.to') > -1 || host === 'direct.quickconnect.to' || host.indexOf('.direct.quickconnect.cn') > -1;
  var qc = host === 'quickconnect.to' || host.endsWith('.quickconnect.to') || host === 'quickconnect.cn' || host.endsWith('.quickconnect.cn');
  var privateV4 = function (h) {
    var p = h.split('.').map(Number);
    if (p.length !== 4 || p.some(function (n) { return !Number.isInteger(n) || n < 0 || n > 255; })) return false;
    return p[0] === 10 || p[0] === 127 || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) || (p[0] === 169 && p[1] === 254) || (p[0] === 100 && p[1] >= 64 && p[1] <= 127);
  };
  var ipv6Private = host.indexOf(':') > -1 && (/^(fc|fd|fe[89ab])/i.test(host) || host === '::1');
  var lan = host === 'localhost' || host.endsWith('.localhost') || privateV4(host) || ipv6Private;
  var mode = lan ? 'lan' : direct ? 'qc-direct' : qc ? 'qc-relay' : 'other';
  var labels = { lan: 'LAN · 局域网', 'qc-direct': 'QC Direct', 'qc-relay': 'QC Relay', other: '其他入口' };
  var el = document.getElementById('connectionmode');
  var state = { firstEntry: '', currentOrigin: location.origin, currentMode: mode, lastSeen: Date.now(), recoveryCount: 0 };
  function validOriginal(value) {
    try {
      var u = new URL(value);
      var h = u.hostname.toLowerCase();
      if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || !(h === 'quickconnect.to' || h.endsWith('.quickconnect.to') || h === 'quickconnect.cn' || h.endsWith('.quickconnect.cn')) || h.indexOf('.direct.') > -1) return '';
      if (u.port) return '';
      var current = qcIdentity(host), target = qcIdentity(h);
      if (h === 'quickconnect.to' || h === 'quickconnect.cn') {
        var match = /^\/([a-z0-9-]+)\/?$/i.exec(u.pathname);
        if (!match) return '';
        target = {id:match[1].toLowerCase(),domain:h};
      } else if (!target || !['/','/webman/3rdparty/PhotoMapBeta/index.html'].includes(u.pathname)) return '';
      if (qc && !current) return '';
      if (current && current.id !== target.id) return '';
      return u.origin + u.pathname;
    } catch (_) { return ''; }
  }
  function qcIdentity(hostname) {
    var h = String(hostname || '').toLowerCase().replace(/\.$/, '');
    var suffixes = [
      { suffix: '.direct.quickconnect.to', domain: 'quickconnect.to' },
      { suffix: '.quickconnect.to', domain: 'quickconnect.to' },
      { suffix: '.direct.quickconnect.cn', domain: 'quickconnect.cn' },
      { suffix: '.quickconnect.cn', domain: 'quickconnect.cn' }
    ];
    for (var i = 0; i < suffixes.length; i++) {
      var item = suffixes[i];
      if (h.endsWith(item.suffix)) {
        var id = h.slice(0, -item.suffix.length);
        // Recognize observed mainland Relay node labels without accepting arbitrary subdomains.
        if (item.suffix === '.quickconnect.cn') id = id.replace(/\.cn[0-9]+$/, '');
        if (/^[a-z0-9-]+$/.test(id)) return { id: id, domain: item.domain };
      }
    }
    return null;
  }
  function cookieName(identity) {
    if (!identity || !identity.id) return '';
    // Cookie token characters only; retain a reversible, per-QC-ID namespace.
    return 'whatsomap_qc_entry_' + encodeURIComponent(identity.id).replace(/%/g, '_');
  }
  function readCookie() {
    var identity = qcIdentity(host);
    var name = cookieName(identity);
    if (!name) return '';
    var parts = document.cookie ? document.cookie.split(';') : [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      if (p.indexOf(name + '=') === 0) { try { return validOriginal(decodeURIComponent(p.slice(name.length + 1))); } catch (_) {} }
    }
    return '';
  }
  function writeCookie(url) {
    var u;
    try { u = new URL(url); } catch (_) { return; }
    var identity = qcIdentity(host);
    if (!identity || location.origin.indexOf('https://') !== 0) return;
    var target = qcIdentity(u.hostname);
    if (target && target.domain !== identity.domain) return;
    var name = cookieName(identity);
    if (!name) return;
    document.cookie = name + '=' + encodeURIComponent(url) + '; Path=/; Max-Age=31536000; Secure; SameSite=Lax; Domain=' + identity.domain;
    // Remove the former shared key so it cannot be mistaken for a per-device entry.
    document.cookie = LEGACY_COOKIE + '=; Path=/; Max-Age=0; Secure; SameSite=Lax; Domain=' + identity.domain;
  }
  function loadState() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (s && typeof s === 'object') state = Object.assign(state, s); } catch (_) {}
    state.firstEntry = validOriginal(state.firstEntry);
    var c = readCookie();
    if (c && !state.firstEntry) state.firstEntry = c;
    state.currentOrigin = location.origin;
    state.currentMode = mode;
    state.lastSeen = Date.now();
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {}
    if (validOriginal(state.firstEntry)) writeCookie(state.firstEntry);
  }
  loadState();
  // Capture the first usable non-Direct QC entry. A LAN-first installation is not treated as QC.
  if (mode === 'qc-relay' && !state.firstEntry) {
    var page = new URL(location.href);
    if (page.pathname === '/webman/3rdparty/PhotoMapBeta/index.html')
      state.firstEntry = validOriginal(page.origin + page.pathname);
  }
  persist();
  function updateBadge() {
    if (!el) return;
    el.textContent = labels[mode] || labels.other;
    el.setAttribute('data-mode', mode);
    el.title = '按当前页面主机名识别访问入口；QC Relay 是入口分类，不是底层中继流量的独立证明。当前 Origin：' + location.origin;
    el.setAttribute('aria-label', '访问模式：' + el.textContent);
  }
  updateBadge();
  window.addEventListener('pageshow', updateBadge);
  window.addEventListener('popstate', updateBadge);

  function mountPanel() {
    var settings = document.getElementById('settings');
    if (!settings || document.getElementById('connection-settings')) return;
    var section = document.createElement('section');
    section.id = 'connection-settings';
    section.innerHTML = '<h2>连接与恢复</h2>' +
      '<p id="connection-state-line" role="status"></p>' +
      '<label>首次 QuickConnect 入口（用于 Direct 故障时重新协商）<input id="qc-first-entry" type="url" autocomplete="url" placeholder="https://你的ID.quickconnect.cn" style="width:100%"></label>' +
      '<button id="qc-entry-save" type="button">保存首次入口</button> <button id="qc-entry-retry" type="button">重新通过 QC 入口连接</button>' +
      '<pre id="qc-recovery-log" role="status"></pre>' +
      '<small>首次建议在蜂窝网络下通过原始 QC 地址登录。不同 QuickConnect ID 的首次入口分别保存；若原始入口无法自动取得，请手动填写。Direct 连续探测失败只会提示，不会自动跳转；需要时请手动重新协商，不会清理本地索引。</small>';
    (document.getElementById('advanced-settings') || settings).appendChild(section);
    var input = document.getElementById('qc-first-entry');
    var line = document.getElementById('connection-state-line');
    var log = document.getElementById('qc-recovery-log');
    input.value = state.firstEntry || '';
    function render() {
      line.textContent = '当前状态：' + (labels[mode] || labels.other) + '；当前 Origin：' + location.origin + '；首次入口：' + (state.firstEntry || '尚未记录');
    }
    document.getElementById('qc-entry-save').onclick = function () {
      var v = validOriginal(input.value.trim());
      if (!v) { log.textContent = '保存失败：仅接受 HTTPS QuickConnect 原始入口或受支持的 Relay 地址；不得包含 Direct、认证参数、非默认端口或其他 QC ID。'; return; }
      state.firstEntry = v; persist(); render(); log.textContent = '首次 QC 入口已保存。';
    };
    document.getElementById('qc-entry-retry').onclick = function () {
      var entered = input.value.trim();
      var v = validOriginal(entered || state.firstEntry);
      if (!v) { log.textContent = '没有可用的原始 QC 入口。请先填写并保存；无法从 Direct 地址可靠反推出 Relay 地址。'; return; }
      state.firstEntry = v; persist(); render();
      log.textContent = '正在新页面打开原始 QC 入口，由 QuickConnect 重新协商连接方式。当前页面和本地索引不会被清除。';
      window.open(v, '_blank', 'noopener,noreferrer');
    };
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountPanel, { once: true }); else mountPanel();
  var mo = new MutationObserver(mountPanel); mo.observe(document.documentElement, { childList: true, subtree: true });

  // Observe Direct transport failures, but never navigate automatically.
  var failures = 0, attempted = false, probeTimer = 0;
  function probe() {
    if (mode !== 'qc-direct' || attempted || document.visibilityState === 'hidden') return;
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timeout = setTimeout(function () { if (controller) controller.abort(); }, 4500);
    fetch(location.href, { method: 'HEAD', cache: 'no-store', credentials: 'same-origin', signal: controller ? controller.signal : undefined })
      .then(function () { failures = 0; })
      .catch(function () {
        failures++;
        if (failures >= 3) {
          attempted = true;
          var fallback = state.firstEntry || readCookie();
          var log = document.getElementById('qc-recovery-log');
          if (log) log.textContent = fallback
            ? 'Direct 连接连续探测失败。为避免擅自切换入口，页面保持不动；如需重新协商，请手动点击设置中的“重新通过 QC 入口连接”。'
            : 'Direct 连接连续探测失败，且当前 Origin 无法取得首次 QC 入口。请在设置中填写原始 QC 地址并保存，再手动重新连接。';
        }
      })
      .finally(function () { clearTimeout(timeout); });
  }
  if (mode === 'qc-direct') {
    probeTimer = setInterval(probe, 12000);
    window.addEventListener('online', function () { failures = 0; attempted = false; probe(); });
  }
})();
