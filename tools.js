/* Dev Tools — shared pure logic.
   UMD: works in the browser (window.DevTools) and in Node (require).
   Every function here is pure and testable; no DOM access. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DevTools = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- helpers: bytes <-> base64 (Unicode-safe) ---------- */
  function bytesToBase64(bytes) {
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function base64ToBytes(b64) {
    if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(b64, 'base64'));
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  function textToBytes(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    return new Uint8Array(Buffer.from(str, 'utf8'));
  }
  function bytesToText(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return Buffer.from(bytes).toString('utf8');
  }
  function isValidBase64(str) {
    var s = String(str).replace(/\s/g, '');
    if (s.length % 4 !== 0) return false;
    return /^[A-Za-z0-9+/]*={0,2}$/.test(s);
  }

  /* ---------- JSON ---------- */
  /* Small JSON scanner used only to locate an error position when the
     engine's error message carries none (Node 24 / modern V8). */
  function jsonErrorPositionFallback(text) {
    var pos = 0, len = text.length;
    function errAt(p) { var e = new Error('Invalid JSON'); e.position = p; throw e; }
    function skipWs() { while (pos < len && /\s/.test(text[pos])) pos++; }
    function parseString() {
      pos++; // opening quote
      while (pos < len) {
        var c = text[pos];
        if (c === '"') { pos++; return; }
        if (c === '\\') { pos += 2; continue; }
        if (c < ' ') errAt(pos);
        pos++;
      }
      errAt(len); // unterminated string
    }
    function parseNumber() {
      var m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(pos));
      if (!m) errAt(pos);
      pos += m[0].length;
    }
    function parseLiteral(word) {
      if (text.slice(pos, pos + word.length) !== word) errAt(pos);
      pos += word.length;
    }
    function parseValue() {
      skipWs();
      if (pos >= len) errAt(len);
      var c = text[pos];
      if (c === '{') parseObject();
      else if (c === '[') parseArray();
      else if (c === '"') parseString();
      else if (c === 't') parseLiteral('true');
      else if (c === 'f') parseLiteral('false');
      else if (c === 'n') parseLiteral('null');
      else if (c === '-' || (c >= '0' && c <= '9')) parseNumber();
      else errAt(pos);
    }
    function parseObject() {
      pos++; skipWs();
      if (text[pos] === '}') { pos++; return; }
      for (;;) {
        skipWs();
        if (text[pos] !== '"') errAt(pos);
        parseString();
        skipWs();
        if (text[pos] !== ':') errAt(pos);
        pos++;
        parseValue();
        skipWs();
        if (text[pos] === ',') { pos++; continue; }
        if (text[pos] === '}') { pos++; return; }
        errAt(pos);
      }
    }
    function parseArray() {
      pos++; skipWs();
      if (text[pos] === ']') { pos++; return; }
      for (;;) {
        parseValue();
        skipWs();
        if (text[pos] === ',') { pos++; continue; }
        if (text[pos] === ']') { pos++; return; }
        errAt(pos);
      }
    }
    parseValue();
    skipWs();
    if (pos < len) errAt(pos);
    return null; // no error found (should not happen after a failed JSON.parse)
  }
  function jsonErrorPosition(text, err) {
    var m = /position (\d+)/.exec(err.message || '');
    var pos = m ? parseInt(m[1], 10) : null;
    if (pos === null) {
      try { jsonErrorPositionFallback(text); }
      catch (e) { if (typeof e.position === 'number') pos = e.position; }
    }
    if (pos === null) return { message: err.message, line: null, column: null, position: null };
    var before = text.slice(0, pos);
    var line = before.split('\n').length;
    var column = pos - before.lastIndexOf('\n');
    return { message: err.message, line: line, column: column, position: pos };
  }
  function validateJSON(text) {
    if (!String(text).trim()) return { ok: false, error: { message: 'Input is empty — paste some JSON first.', line: null, column: null, position: null } };
    try {
      var value = JSON.parse(text);
      return { ok: true, value: value };
    } catch (e) {
      return { ok: false, error: jsonErrorPosition(text, e) };
    }
  }
  function formatJSON(text, indent) {
    var v = validateJSON(text);
    if (!v.ok) return { ok: false, error: v.error };
    var n = (indent === undefined || indent === null) ? 2 : indent;
    return { ok: true, output: JSON.stringify(v.value, null, n) };
  }
  function minifyJSON(text) {
    var v = validateJSON(text);
    if (!v.ok) return { ok: false, error: v.error };
    return { ok: true, output: JSON.stringify(v.value) };
  }

  /* ---------- Base64 ---------- */
  function base64EncodeText(text) {
    return bytesToBase64(textToBytes(String(text)));
  }
  function base64DecodeText(b64) {
    var s = String(b64).replace(/\s/g, '');
    if (!isValidBase64(s)) return { ok: false, error: 'Not valid Base64 — use only A–Z, a–z, 0–9, +, / and up to two = padding characters.' };
    try {
      return { ok: true, output: bytesToText(base64ToBytes(s)) };
    } catch (e) {
      return { ok: false, error: 'Could not decode as UTF-8 text: ' + e.message };
    }
  }
  function base64EncodeBytes(bytes) { return bytesToBase64(bytes); }
  function base64DecodeToBytes(b64) {
    var s = String(b64).replace(/\s/g, '');
    if (!isValidBase64(s)) return { ok: false, error: 'Not valid Base64.' };
    try { return { ok: true, bytes: base64ToBytes(s) }; }
    catch (e) { return { ok: false, error: e.message }; }
  }

  /* ---------- Regex ---------- */
  function regexTest(pattern, flags, text) {
    try {
      var re = new RegExp(pattern, flags);
      var matches = [];
      if (re.global || re.sticky) {
        var m;
        re.lastIndex = 0;
        while ((m = re.exec(text)) !== null) {
          matches.push({ match: m[0], index: m.index, groups: m.slice(1) });
          if (m[0] === '') re.lastIndex++;
        }
      } else {
        var single = re.exec(text);
        if (single) matches.push({ match: single[0], index: single.index, groups: single.slice(1) });
      }
      return { ok: true, matches: matches };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }
  function regexReplace(pattern, flags, text, replacement) {
    try {
      var re = new RegExp(pattern, flags);
      return { ok: true, output: String(text).replace(re, replacement) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }
  function escapeHtmlForHighlight(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function highlightMatches(pattern, flags, text) {
    // Returns HTML with matches wrapped in <mark>. Caller inserts as innerHTML.
    var r = regexTest(pattern, flags, text);
    if (!r.ok) return { ok: false, error: r.error };
    var f = flags.indexOf('g') === -1 ? flags + 'g' : flags;
    var re = new RegExp(pattern, f);
    var out = '', last = 0, m;
    re.lastIndex = 0;
    while ((m = re.exec(text)) !== null) {
      out += escapeHtmlForHighlight(text.slice(last, m.index));
      out += '<mark>' + escapeHtmlForHighlight(m[0] || '∅') + '</mark>';
      last = m.index + m[0].length;
      if (m[0] === '') re.lastIndex++;
    }
    out += escapeHtmlForHighlight(text.slice(last));
    return { ok: true, html: out, count: r.matches.length };
  }

  /* ---------- JWT ---------- */
  function base64UrlDecode(str) {
    var s = String(str).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return base64ToBytes(s);
  }
  function decodeJWTSegment(seg) {
    try { return { ok: true, value: JSON.parse(bytesToText(base64UrlDecode(seg))) }; }
    catch (e) { return { ok: false, error: e.message }; }
  }
  function decodeJWT(token) {
    var t = String(token).trim();
    if (!t) return { ok: false, error: 'Paste a JWT first.' };
    var parts = t.split('.');
    if (parts.length !== 3) return { ok: false, error: 'A JWT has exactly 3 dot-separated parts (header.payload.signature). This one has ' + parts.length + '.' };
    var header = decodeJWTSegment(parts[0]);
    if (!header.ok) return { ok: false, error: 'Header is not valid Base64URL JSON: ' + header.error };
    var payload = decodeJWTSegment(parts[1]);
    if (!payload.ok) return { ok: false, error: 'Payload is not valid Base64URL JSON: ' + payload.error };
    var p = payload.value;
    return {
      ok: true,
      header: header.value,
      payload: p,
      signature: parts[2],
      issuedAt: p.iat ? new Date(p.iat * 1000) : null,
      expiresAt: p.exp ? new Date(p.exp * 1000) : null,
      isExpired: p.exp ? (p.exp * 1000 < Date.now()) : null,
      note: 'Signature NOT verified — this tool only decodes. Never paste a real secret or production token here.'
    };
  }

  /* ---------- UUID ---------- */
  function generateUUIDv4() {
    var bytes = new Uint8Array(16);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (var i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10xx
    var hex = Array.prototype.map.call(bytes, function (b) {
      return ('0' + b.toString(16)).slice(-2);
    }).join('');
    return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' +
      hex.slice(16, 20) + '-' + hex.slice(20);
  }
  function formatUUID(uuid, opts) {
    opts = opts || {};
    var u = String(uuid);
    if (opts.hyphens === false) u = u.replace(/-/g, '');
    if (opts.uppercase) u = u.toUpperCase();
    return u;
  }
  var UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  /* ---------- Cron ---------- */
  var MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  var WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function nameList(field, names, min, max) {
    // Returns a readable description of one cron field, or null if "*".
    if (field === '*') return null;
    var parts = String(field).split(',');
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.indexOf('/') !== -1) {
        var sp = p.split('/');
        var base = sp[0], step = sp[1];
        out.push('every ' + step + (base === '*' ? '' : ' starting at ' + describeSingle(base, names, min, max)));
        continue;
      }
      if (p.indexOf('-') !== -1) {
        var r = p.split('-');
        out.push(describeSingle(r[0], names, min, max) + ' through ' + describeSingle(r[1], names, min, max));
        continue;
      }
      out.push(describeSingle(p, names, min, max));
    }
    return out.join(' and ');
  }
  function describeSingle(v, names, min, max) {
    var n = parseInt(v, 10);
    if (isNaN(n)) {
      var idx = names.map(function (x) { return x.slice(0, 3).toLowerCase(); }).indexOf(String(v).toLowerCase().slice(0, 3));
      if (idx !== -1) return names[idx];
      return v;
    }
    if (names === WEEKDAY_NAMES && n === 7) n = 0; // cron allows 7 = Sunday
    if (names && n >= min && n <= max) return names[n - min + (names === MONTH_NAMES ? 0 : 0)] || String(n);
    // For months (1-12) and weekdays (0-6), names are indexed by value offset.
    if (names === MONTH_NAMES) return names[n - 1] || String(n);
    if (names === WEEKDAY_NAMES) return names[n] || String(n);
    return String(n);
  }
  function explainCron(expr) {
    var fields = String(expr).trim().split(/\s+/);
    if (fields.length !== 5) return { ok: false, error: 'A cron expression has exactly 5 fields: minute hour day-of-month month day-of-week. This one has ' + fields.length + '.' };
    var valid = /^[\d\*\/,\-a-zA-Z]+$/;
    for (var i = 0; i < 5; i++) {
      if (!valid.test(fields[i])) return { ok: false, error: 'Field ' + (i + 1) + ' ("' + fields[i] + '") contains characters cron does not allow.' };
    }
    var minute = fields[0], hour = fields[1], dom = fields[2], month = fields[3], dow = fields[4];
    var timePart;
    if (minute === '*' && hour === '*') timePart = 'every minute';
    else if (minute === '*') timePart = 'every minute during hour ' + hour;
    else if (hour === '*') timePart = 'at minute ' + minute + ' of every hour';
    else {
      var h = parseInt(hour, 10), m = parseInt(minute, 10);
      if (!isNaN(h) && !isNaN(m)) {
        var ampm = h >= 12 ? 'PM' : 'AM';
        var h12 = h % 12 === 0 ? 12 : h % 12;
        timePart = 'at ' + h12 + ':' + ('0' + m).slice(-2) + ' ' + ampm;
      } else timePart = 'at ' + hour + ':' + minute;
    }
    var when = [];
    var monthDesc = nameList(month, MONTH_NAMES, 1, 12);
    if (monthDesc) when.push('in ' + monthDesc);
    var domDesc = nameList(dom, null, 1, 31);
    if (domDesc) when.push('on day ' + domDesc + ' of the month');
    var dowDesc = nameList(dow, WEEKDAY_NAMES, 0, 6);
    if (dowDesc) when.push('on ' + dowDesc);
    var text = 'Runs ' + timePart + (when.length ? ', ' + when.join(', ') : '') + '.';
    // Special-case the classic weekday 9am shape for a crisp reading.
    if (minute === '0' && hour === '9' && dom === '*' && month === '*' && dow === '1-5') {
      text = 'Runs at 9:00 AM, Monday through Friday (weekdays).';
    }
    return { ok: true, text: text };
  }
  function buildCron(f) {
    var parts = [f.minute, f.hour, f.day, f.month, f.weekday].map(function (v, i) {
      var s = String(v === undefined || v === null || v === '' ? '*' : v).trim();
      return s === '' ? '*' : s;
    });
    return parts.join(' ');
  }

  /* ---------- SQL formatter (basic) ---------- */
  var SQL_KEYWORDS = ['SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'AS',
    'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'FULL', 'ON', 'GROUP', 'BY', 'ORDER', 'HAVING',
    'LIMIT', 'OFFSET', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE', 'TABLE',
    'DROP', 'ALTER', 'ADD', 'DISTINCT', 'UNION', 'ALL', 'BETWEEN', 'LIKE', 'CASE', 'WHEN', 'THEN',
    'ELSE', 'END', 'ASC', 'DESC', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX'];
  function formatSQL(sql) {
    var s = String(sql);
    // Protect string literals from keyword mangling.
    var literals = [];
    s = s.replace(/'(?:[^']|'')*'/g, function (m) { literals.push(m); return '\u0001' + (literals.length - 1) + '\u0001'; });
    var kw = new RegExp('\\b(' + SQL_KEYWORDS.join('|') + ')\\b', 'gi');
    s = s.replace(kw, function (m) { return m.toUpperCase(); });
    // Newline before major clauses.
    s = s.replace(/\s+(FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|OFFSET|JOIN|LEFT JOIN|RIGHT JOIN|INNER JOIN|OUTER JOIN|FULL JOIN|UNION|VALUES|SET)\b/g, '\n$1');
    s = s.replace(/,/g, ',\n  ');
    // Indent lines after a newline that are not clause starts.
    var lines = s.split('\n').map(function (line) { return line.trim(); });
    s = lines.map(function (line, i) {
      if (i === 0) return line;
      if (/^(FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|OFFSET|JOIN|LEFT|RIGHT|INNER|OUTER|FULL|UNION|VALUES|SET)\b/.test(line)) return line;
      return '  ' + line;
    }).join('\n');
    s = s.replace(/\u0001(\d+)\u0001/g, function (m, i) { return literals[+i]; });
    return s.replace(/\n{2,}/g, '\n').trim();
  }

  /* ---------- Code minifier (HTML/CSS/JS) ---------- */
  function minifyCode(code, type) {
    var s = String(code);
    var before = s.length;
    if (type === 'css') {
      s = s.replace(/\/\*[\s\S]*?\*\//g, '');
      s = s.replace(/\s*([{}:;,])\s*/g, '$1').replace(/\s+/g, ' ').trim();
    } else if (type === 'js') {
      s = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^\:])\/\/[^\n]*/g, '$1');
      s = s.replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').replace(/\s*([{}();,=+\-<>])\s*/g, '$1').trim();
    } else { // html
      s = s.replace(/<!--[\s\S]*?-->/g, '');
      s = s.replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();
    }
    return { output: s, before: before, after: s.length, saved: before - s.length };
  }

  return {
    validateJSON: validateJSON, formatJSON: formatJSON, minifyJSON: minifyJSON,
    base64EncodeText: base64EncodeText, base64DecodeText: base64DecodeText,
    base64EncodeBytes: base64EncodeBytes, base64DecodeToBytes: base64DecodeToBytes,
    isValidBase64: isValidBase64,
    regexTest: regexTest, regexReplace: regexReplace, highlightMatches: highlightMatches,
    decodeJWT: decodeJWT,
    generateUUIDv4: generateUUIDv4, formatUUID: formatUUID, UUID_V4_RE: UUID_V4_RE,
    explainCron: explainCron, buildCron: buildCron,
    formatSQL: formatSQL, minifyCode: minifyCode
  };
});
