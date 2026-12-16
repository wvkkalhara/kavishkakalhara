/* Midnight: the visitor holds the only moving light.
   Relit portrait, light on the lettering, cursor and small interactions.
   Everything here is an extra: the page is complete without this file. */
(function () {
  'use strict';

  var root = document.documentElement;
  var doc = document;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  /* frame-rate independent easing toward a target */
  var toward = function (from, to, rate, dt) { return from + (to - from) * (1 - Math.pow(1 - rate, dt / 16.667)); };

  var FINE = '(hover: hover) and (pointer: fine)';
  var REDUCE = '(prefers-reduced-motion: reduce)';
  var FORCED = '(forced-colors: active)';
  var mqFine = window.matchMedia(FINE);
  var mqReduce = window.matchMedia(REDUCE);
  var mqForced = window.matchMedia(FORCED);
  var motionOK = function () { return !mqReduce.matches && !mqForced.matches; };
  var pointerOK = function () { return mqFine.matches && motionOK(); };
  /* listeners get their own query lists: Chrome can swallow "change" on a list that is also being polled */
  var watched = [];
  var onChange = function (query, fn) {
    var mq = window.matchMedia(query);
    watched.push(mq);
    if (mq.addEventListener) mq.addEventListener('change', fn);
    else if (mq.addListener) mq.addListener(fn);
  };

  /* ---------- Scroll reveals ---------- */
  function reveals() {
    if (!('IntersectionObserver' in window) || !motionOK()) return;
    var items = $$('[data-reveal], [data-heading], .project');
    $$('[data-heading="letters"] .word text').forEach(function (s, i) { s.style.setProperty('--i', i); });
    var show = function (el) {
      if (el.classList.contains('in')) return;
      el.classList.add('in');
      el.dispatchEvent(new CustomEvent('reveal'));
    };
    // Anything already on screen is marked first, so nothing visible ever blinks out.
    items.forEach(function (el) {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.92) show(el);
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting || en.boundingClientRect.top < 0) {
          show(en.target);
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.04 });
    items.forEach(function (el) { if (!el.classList.contains('in')) io.observe(el); });
    root.classList.add('reveals');
    var all = function () { items.forEach(show); };
    window.addEventListener('beforeprint', all);
    window.addEventListener('scroll', function () {
      if (window.innerHeight + window.scrollY >= root.scrollHeight - 4) all();
    }, { passive: true });
    onChange(REDUCE, function () { if (mqReduce.matches) root.classList.remove('reveals'); });
  }

  /* ---------- Printing: fetch every photograph that has not been scrolled to ---------- */
  function printing() {
    window.addEventListener('beforeprint', function () {
      $$('img[loading="lazy"]').forEach(function (img) { img.loading = 'eager'; });
    });
  }

  /* ---------- The name fills the cover without distorting its letters ---------- */
  function fit() {
    var hero = $('.hero');
    if (!hero) return;
    var lines = $$('.layer', hero).map(function (layer, i) {
      var svg = $('svg', layer), text = $('text', svg);
      /* with the display face loaded, the second line is tracked so both share one letter shape */
      return { layer: layer, svg: svg, text: text, view: svg.viewBox.baseVal.width, length: +text.getAttribute('textLength'), tracked: i === 1 };
    });
    if (!lines.length) return;
    var NATURAL = 3538 / 816;           /* width over height of the first line as drawn */
    var designed = false;               /* spacing is only safe with the real font */
    var run = function () {
      var w = lines[0].layer.offsetWidth, h = lines[0].layer.offsetHeight;
      if (!w || !h) return;
      /* the letters widen by up to 28%; beyond that the extra goes between them */
      var ratio = w / h / NATURAL;
      var spaced = designed && ratio > 1.28;
      var first = w * 816 / (h * Math.max(1.28, ratio * 0.85));
      lines.forEach(function (line) {
        var view = spaced ? first * line.view / 3538 : line.view;
        line.svg.setAttribute('viewBox', '31 -2 ' + view.toFixed(0) + ' 816');
        line.text.setAttribute('textLength', spaced ? (view + line.length - line.view).toFixed(0) : String(line.length));
        line.text.setAttribute('lengthAdjust', designed && (spaced || line.tracked) ? 'spacing' : 'spacingAndGlyphs');
      });
    };
    root.classList.add('fit');
    run();
    if (doc.fonts && doc.fonts.load) {
      doc.fonts.load("900 1000px 'Big Shoulders Display'").then(function (faces) { designed = faces.length > 0; run(); }, function () {});
    }
    if (window.ResizeObserver) new ResizeObserver(run).observe(lines[0].layer);
    else window.addEventListener('resize', run, { passive: true });
  }

  /* ---------- The time in Imaduwa ---------- */
  function clock() {
    var big = $('[data-clock]'), text = $('[data-clock-text]');
    if (!big || !text || !window.Intl || !Intl.DateTimeFormat.prototype.formatToParts) return;
    var fmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Colombo' });
    var plural = function (n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); };
    var tick = function () {
      var now = new Date(), part = {};
      fmt.formatToParts(now).forEach(function (p) { part[p.type] = p.value; });
      var period = (part.dayPeriod || '').toLowerCase().replace(/\./g, '');
      big.textContent = part.hour + ':' + part.minute + ' ' + period;
      var diff = 330 + now.getTimezoneOffset();
      var rel = 'You are on the same clock.';
      if (diff !== 0) {
        var h = Math.floor(Math.abs(diff) / 60), m = Math.abs(diff) % 60, bits = [];
        if (h) bits.push(plural(h, 'hour'));
        if (m) bits.push(plural(m, 'minute'));
        rel = 'That is ' + bits.join(' ') + (diff > 0 ? ' ahead of you.' : ' behind you.');
      }
      text.textContent = 'The time right now in Imaduwa, Sri Lanka (UTC+5:30). ' + rel;
    };
    tick();
    window.setInterval(tick, 15000);
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden) tick(); });
  }

  /* ---------- The lab test, replayed at real speed ---------- */
  function race() {
    var box = $('[data-race]');
    var btn = $('[data-replay]');
    if (!box || !btn || !motionOK()) return;
    var lanes = $$('.lane', box).map(function (l) {
      var t = $('.time', l);
      return { bar: $('.bar', l), time: t, to: parseFloat(t.getAttribute('data-to')) };
    });
    var longest = Math.max.apply(null, lanes.map(function (l) { return l.to; }));
    var raf = 0;
    var finish = function () {
      window.cancelAnimationFrame(raf);
      lanes.forEach(function (l) { l.bar.style.transform = ''; l.time.textContent = l.to.toFixed(2) + ' s'; });
      raf = 0;
    };
    var run = function () {
      window.cancelAnimationFrame(raf);
      var start = performance.now();
      var step = function (now) {
        var t = Math.max(0, (now - start) / 1000);
        lanes.forEach(function (l) {
          var p = Math.min(t / l.to, 1);
          l.bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
          l.time.textContent = Math.min(t, l.to).toFixed(2) + ' s';
        });
        if (t < longest) raf = window.requestAnimationFrame(step);
        else finish();
      };
      raf = window.requestAnimationFrame(step);
    };
    btn.hidden = false;
    btn.addEventListener('click', run);
    window.addEventListener('beforeprint', finish);
  }

  /* ---------- A note by email or WhatsApp, and copying the address ---------- */
  function note() {
    var form = $('[data-note]');
    if (form) {
      var text = $('textarea', form);
      var pressed = 'email';
      $$('button', form).forEach(function (b) { b.addEventListener('click', function () { pressed = b.value; }); });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var kind = (e.submitter && e.submitter.value) || pressed;
        var body = text.value.trim();
        if (kind === 'whatsapp') {
          window.open('https://wa.me/94722816456' + (body ? '?text=' + encodeURIComponent(body) : ''), '_blank', 'noopener');
        } else {
          window.location.href = 'mailto:wvkavishka@gmail.com?subject=' + encodeURIComponent('Hello Kavishka') + (body ? '&body=' + encodeURIComponent(body) : '');
        }
      });
      root.classList.add('ready');
    }
    var copy = $('[data-copy]');
    if (copy) {
      var label = $('span', copy), timer = 0;
      var legacy = function (value) {
        var area = doc.createElement('textarea');
        area.value = value;
        area.setAttribute('readonly', '');
        area.style.cssText = 'position:fixed;left:-999px;top:0;opacity:0';
        doc.body.appendChild(area);
        area.select();
        var ok = false;
        try { ok = doc.execCommand('copy'); } catch (err) { ok = false; }
        area.remove();
        copy.focus({ preventScroll: true });
        return ok;
      };
      var done = function (ok) {
        label.textContent = ok ? 'Copied' : 'Press Ctrl C';
        window.clearTimeout(timer);
        timer = window.setTimeout(function () { label.textContent = 'Copy'; }, 2200);
      };
      copy.hidden = false;
      copy.setAttribute('aria-label', 'Copy the email address');
      copy.addEventListener('click', function () {
        var value = copy.getAttribute('data-copy');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(value).then(function () { done(true); }, function () { done(legacy(value)); });
        } else done(legacy(value));
      });
    }
  }

  /* ---------- Photo viewer ---------- */
  function viewer() {
    var box = $('.lightbox');
    if (!box || typeof box.showModal !== 'function') return;
    var img = $('img', box), cap = $('figcaption', box), close = $('.lb-close', box);
    $$('a.photo').forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        img.src = a.getAttribute('href');
        img.alt = $('img', a).alt;
        cap.textContent = a.getAttribute('data-caption') || '';
        box.showModal();
        root.style.overflow = 'hidden';
        doc.dispatchEvent(new CustomEvent('overlay', { detail: box }));
      });
    });
    close.addEventListener('click', function () { box.close(); });
    box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
    box.addEventListener('close', function () {
      root.style.overflow = '';
      doc.dispatchEvent(new CustomEvent('overlay', { detail: null }));
    });
  }

  /* ---------- The cursor: an ember, and the ring that follows it ---------- */
  function cursor() {
    if (!window.PointerEvent) return;
    var el = null, dot, ring, disc, label, icon;
    var live = false, dead = false, raf = 0, last = 0;
    var mx = 0, my = 0, rx = 0, ry = 0, state = '', magnet = null, host = doc.body;

    var place = function (n, x, y) { n.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)'; };

    var build = function () {
      el = doc.createElement('div');
      el.className = 'cursor';
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<div class="c-ring"><i></i></div>' +
        '<div class="c-disc"><i><b><span></span><svg class="ico" viewBox="0 0 20 20"><path/></svg></b></i></div>' +
        '<div class="c-dot"><i></i></div>';
      host.appendChild(el);
      ring = $('.c-ring', el); disc = $('.c-disc', el); dot = $('.c-dot', el);
      label = $('.c-disc span', el); icon = $('.c-disc path', el);
    };

    var hide = function () {
      live = false;
      root.classList.remove('cursor-live');
      if (el) el.classList.remove('on', 'is-down');
      window.cancelAnimationFrame(raf);
      raf = 0;
    };
    var kill = function () {
      dead = true;
      hide();
      if (el && el.parentNode) el.parentNode.removeChild(el);
    };
    var guard = function (fn) {
      return function (e) {
        if (dead) return;
        try { fn(e); } catch (err) { kill(); }
      };
    };

    var ICONS = { Visit: 'M5.5 14.5 14.5 5.5M7 5.5h7.5V13', View: 'M10 4.5v11M4.5 10h11' };
    var update = function (target) {
      var next = '', word = '';
      magnet = null;
      if (target && target.closest) {
        var button = target.closest('button, .btn, .nav-cv');
        var tagged = target.closest('[data-cursor]');
        if (target.closest('input, textarea, select, [contenteditable="true"]')) next = 'text';
        else if (button) { next = 'link'; if (button.hasAttribute('data-magnetic')) magnet = button; }
        else if (tagged) { next = 'disc'; word = tagged.getAttribute('data-cursor'); }
        else if (target.closest('a, label, summary, [role="button"]')) next = 'link';
      }
      if (word && label.textContent !== word) {
        label.textContent = word;
        icon.setAttribute('d', ICONS[word] || ICONS.Visit);
      }
      state = next;
      el.classList.toggle('is-link', next === 'link');
      el.classList.toggle('is-disc', next === 'disc');
      el.classList.toggle('is-text', next === 'text');
    };

    var frame = function (now) {
      raf = 0;
      if (dead || !live) return;
      try {
        var dt = clamp(now - last, 1, 50);
        last = now;
        var gx = mx, gy = my;
        if (magnet) {
          var r = magnet.getBoundingClientRect();
          gx += (r.left + r.width / 2 - mx) * 0.24;
          gy += (r.top + r.height / 2 - my) * 0.24;
        }
        var ox = rx, oy = ry;
        var k = state === 'disc' ? 0.2 : 0.17;
        rx = toward(rx, gx, k, dt);
        ry = toward(ry, gy, k, dt);
        /* the ring stretches along its direction of travel, like a spark */
        var vx = rx - ox, vy = ry - oy;
        var stretch = state ? 0 : Math.min(Math.sqrt(vx * vx + vy * vy) / 46, 0.36);
        var angle = Math.atan2(vy, vx);
        ring.style.transform = 'translate3d(' + rx.toFixed(2) + 'px,' + ry.toFixed(2) + 'px,0) rotate(' + angle.toFixed(3) + 'rad) scale(' + (1 + stretch).toFixed(3) + ',' + (1 - stretch * 0.6).toFixed(3) + ')';
        place(disc, rx, ry);
        if (Math.abs(gx - rx) < 0.1 && Math.abs(gy - ry) < 0.1) {
          rx = gx; ry = gy;
          place(ring, rx, ry); place(disc, rx, ry);
          return;
        }
        raf = window.requestAnimationFrame(frame);
      } catch (err) { kill(); }
    };
    var wake = function () {
      if (!raf && live) { last = performance.now(); raf = window.requestAnimationFrame(frame); }
    };

    window.addEventListener('pointermove', guard(function (e) {
      if (e.pointerType !== 'mouse' || !pointerOK()) { if (live) hide(); return; }
      mx = e.clientX; my = e.clientY;
      if (!el) build();
      place(dot, mx, my);
      update(e.target);
      if (!live) {
        live = true;
        rx = mx; ry = my;
        place(ring, rx, ry); place(disc, rx, ry);
        el.classList.add('on');
        /* hide the system cursor only once ours has been painted */
        window.requestAnimationFrame(function () {
          window.requestAnimationFrame(function () {
            if (live && !dead && el && el.isConnected) root.classList.add('cursor-live');
          });
        });
      }
      wake();
    }), { passive: true });

    window.addEventListener('pointerdown', guard(function (e) {
      if (e.pointerType === 'mouse') { if (el) el.classList.add('is-down'); }
      else hide();
    }), { passive: true });
    var up = guard(function () { if (el) el.classList.remove('is-down'); });
    window.addEventListener('pointerup', up, { passive: true });
    window.addEventListener('pointercancel', up, { passive: true });

    var refresh = guard(function () {
      if (!live) return;
      update(doc.elementFromPoint(mx, my));
      wake();
    });
    window.addEventListener('scroll', refresh, { passive: true });
    /* a modal photo viewer sits above everything, so the cursor moves into it */
    doc.addEventListener('overlay', guard(function (e) {
      host = e.detail || doc.body;
      if (el) host.appendChild(el);
      window.requestAnimationFrame(refresh);
    }));

    root.addEventListener('mouseleave', hide);
    doc.addEventListener('mouseout', function (e) { if (!e.relatedTarget) hide(); });
    window.addEventListener('blur', hide);
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) hide(); });
    doc.addEventListener('contextmenu', hide);
    [FINE, REDUCE, FORCED].forEach(function (q) { onChange(q, function () { if (!pointerOK()) hide(); }); });
    window.addEventListener('error', kill);
    window.addEventListener('unhandledrejection', kill);
  }

  /* ---------- Relighting the portrait in real time (WebGL) ---------- */
  var VERT = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    'precision mediump float;',
    'varying vec2 v;',
    'uniform sampler2D u_photo, u_map;',
    'uniform vec3 u_light;',
    'uniform float u_dim;',
    'const vec3 WARM = vec3(1.0, 0.44, 0.22);',
    'const vec3 HOT = vec3(1.0, 0.72, 0.55);',
    'const vec3 COOL = vec3(0.42, 0.55, 0.70);',
    'void main(){',
    '  vec4 t = texture2D(u_photo, v);',
    '  if (t.a < 0.003) { gl_FragColor = vec4(0.0); return; }',
    '  vec3 base = t.rgb / t.a;',
    '  vec3 m = texture2D(u_map, v).rgb;',
    '  vec2 nxy = m.rg * 2.0 - 1.0;',
    '  float nz = sqrt(max(0.0, 1.0 - dot(nxy, nxy)));',
    '  vec3 n = vec3(nxy, nz);',
    '  vec2 p = vec2((v.x - 0.5) * 0.8, v.y - 0.5);',
    '  vec2 d2 = u_light.xy - p;',
    '  vec3 L = normalize(vec3(d2, u_light.z));',
    '  float dist = length(d2);',
    '  float fall = 1.0 / (1.0 + dist * dist * 2.2);',
    '  vec2 dir = d2 / max(dist, 0.001);',
    '  float facing = max(dot(nxy, dir), 0.0);',
    '  float wrap = max(dot(n, L), 0.0);',
    '  float key = wrap * smoothstep(0.05, 0.75, facing + (1.0 - nz) * 0.25) * fall;',
    '  float rim = m.b * smoothstep(0.0, 0.85, facing) * (0.4 + 0.6 * fall);',
    '  float lum = dot(base, vec3(0.2126, 0.7152, 0.0722));',
    '  vec3 col = base * u_dim;',
    '  vec3 lit = WARM * (0.16 + 1.15 * lum) * key * 1.21;',
    '  lit += mix(WARM, HOT, rim * rim) * rim * 0.86;',
    '  float back = m.b * smoothstep(0.1, 0.9, max(dot(nxy, -dir), 0.0));',
    '  lit += COOL * back * 0.13;',
    '  col = 1.0 - (1.0 - clamp(col, 0.0, 1.0)) * (1.0 - clamp(lit, 0.0, 1.0));',
    '  gl_FragColor = vec4(col * t.a, t.a);',
    '}'
  ].join('\n');

  function makeRelight(frame) {
    var canvas = doc.createElement('canvas');
    canvas.className = 'relight';
    canvas.setAttribute('aria-hidden', 'true');
    var gl = null;
    try {
      gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    } catch (err) { gl = null; }
    if (!gl || (navigator.connection && navigator.connection.saveData)) return null;

    var api = { ready: false, draw: null, onready: null };
    var images = null, uLight = null, uDim = null, last = [-0.62, -0.3, 1];

    var load = function (src) {
      return new Promise(function (resolve, reject) {
        var i = new Image();
        i.onload = function () { resolve(i); };
        i.onerror = reject;
        i.src = src;
      });
    };
    var shader = function (type, source) {
      var s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
      return s;
    };
    var texture = function (unit, image, premultiply) {
      var t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    };
    var resize = function () {
      var w = frame.offsetWidth, h = frame.offsetHeight;
      if (!w || !h) return;
      var cw = Math.min(Math.round(w * Math.min(window.devicePixelRatio || 1, 2)), 1200);
      var ch = Math.round(cw * h / w);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    };
    var render = function () {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(uLight, last[0], last[1], 0.22);
      gl.uniform1f(uDim, last[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    var setup = function () {
      var program = gl.createProgram();
      gl.attachShader(program, shader(gl.VERTEX_SHADER, VERT));
      gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('link');
      gl.useProgram(program);
      var buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var at = gl.getAttribLocation(program, 'p');
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      texture(0, images[0], true);
      texture(1, images[1], false);
      gl.uniform1i(gl.getUniformLocation(program, 'u_photo'), 0);
      gl.uniform1i(gl.getUniformLocation(program, 'u_map'), 1);
      uLight = gl.getUniformLocation(program, 'u_light');
      uDim = gl.getUniformLocation(program, 'u_dim');
      var holder = $('.portrait-in', frame);
      if (!canvas.parentNode) holder.appendChild(canvas);
      resize();
      render();
      if (gl.getError() !== gl.NO_ERROR) throw new Error('draw');
      api.ready = true;
      /* swap the still photograph for the live one only after it has drawn */
      window.requestAnimationFrame(function () { if (api.ready && motionOK()) frame.classList.add('relit'); });
      if (api.onready) api.onready();
    };
    var fail = function () { api.ready = false; frame.classList.remove('relit'); if (canvas.parentNode) canvas.parentNode.removeChild(canvas); };

    api.draw = function (x, y, dim) {
      last = [x, y, dim];
      if (api.ready) render();
    };
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); api.ready = false; frame.classList.remove('relit'); });
    canvas.addEventListener('webglcontextrestored', function () { try { setup(); } catch (err) { fail(); } });
    if (window.ResizeObserver) new ResizeObserver(function () { if (api.ready) { resize(); render(); } }).observe(frame);
    else window.addEventListener('resize', function () { if (api.ready) { resize(); render(); } });
    [REDUCE, FORCED].forEach(function (q) { onChange(q, function () { frame.classList.toggle('relit', api.ready && motionOK()); }); });

    var data = doc.createElement('script');
    data.src = '/assets/midnight/relight-data.js';
    data.async = true;
    data.onload = function () {
      var d = window.MIDNIGHT_RELIGHT;
      if (!d) return;
      Promise.all([load(d.photo), load(d.map)]).then(function (all) {
        images = all;
        try { setup(); } catch (err) { fail(); }
      }, fail);
    };
    /* the 150 KB of lighting data is a bonus: fetch it once the page itself has finished loading */
    var fetchData = function () { doc.head.appendChild(data); };
    var later = function () { (window.requestIdleCallback || function (fn) { window.setTimeout(fn, 200); })(fetchData); };
    if (doc.readyState === 'complete') later(); else window.addEventListener('load', later);
    return api;
  }

  /* ---------- The cover: one light for the ground, the lettering and the portrait ---------- */
  function cover() {
    var hero = $('.hero');
    if (!hero || !motionOK()) return;
    var lamp = $('.lamp');
    var l1 = $('.layer-1', hero), l2 = $('.layer-2', hero), body = $('.portrait-move', hero), frame = $('.portrait', hero);
    var lines = $$('.line', hero).map(function (svg) { return { svg: svg, grad: $('radialGradient', svg) }; });
    var relight = null;
    try { relight = makeRelight(frame); } catch (err) { relight = null; }

    var REST = { x: -0.6, y: -0.3 };
    var INTRO = 2300;
    var born = performance.now();
    if (root.classList.contains('kk-load')) window.addEventListener('kk-loader-out', function () { born = performance.now(); start(); }, { once: true });
    var pointer = null;               /* where the light is held, in client pixels */
    var holdTimer = 0, raf = 0, last = born, onScreen = true, lampLit = false;
    var cur = { lx: -1.3, ly: -0.22, px: 0, py: 0, s: window.scrollY, gx: 0, gy: 0, gr: 1, ax: 0, ay: 0 };

    var ease = function (t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); };
    var touchOnly = function () { return !mqFine.matches; };

    var step = function (now) {
      raf = 0;
      if (!motionOK()) return;
      var dt = clamp(now - last, 1, 48);
      last = now;
      var age = now - born;
      var intro = ease((age - 150) / INTRO);
      var h = hero.offsetHeight || window.innerHeight;
      var w = window.innerWidth;

      /* where the light wants to be */
      var tx = REST.x, ty = REST.y, tpx = 0, tpy = 0;
      var rect = frame.getBoundingClientRect();
      if (pointer) {
        tx = clamp(((pointer.x - rect.left) / rect.width - 0.5) * 0.8, -1, 1);
        ty = clamp((pointer.y - rect.top) / rect.height - 0.5, -0.62, 0.5);
        tpx = clamp(pointer.x / w * 2 - 1, -1, 1);
        tpy = clamp(pointer.y / window.innerHeight * 2 - 1, -1, 1);
      } else if (touchOnly()) {
        /* no pointer to hold the light: scrolling walks it across the portrait */
        var walk = clamp(cur.s / (h * 0.55), 0, 1);
        tx = REST.x + walk * 1.2;
        ty = REST.y + walk * 0.12;
      }
      var rate = (!pointer && age < INTRO) ? 0.045 : 0.085;
      var before = cur.lx + cur.ly * 3.1 + cur.px * 7.3 + cur.py * 11.9;
      cur.lx = toward(cur.lx, tx, rate, dt);
      cur.ly = toward(cur.ly, ty, rate, dt);
      cur.px = toward(cur.px, tpx, 0.07, dt);
      cur.py = toward(cur.py, tpy, 0.07, dt);

      /* the lamp on the dark ground */
      if (pointer && lamp) {
        if (!lampLit) { lampLit = true; cur.ax = pointer.x; cur.ay = pointer.y; lamp.classList.add('on'); }
        cur.ax = toward(cur.ax, pointer.x, 0.12, dt);
        cur.ay = toward(cur.ay, pointer.y, 0.12, dt);
        lamp.style.transform = 'translate3d(' + cur.ax.toFixed(1) + 'px,' + cur.ay.toFixed(1) + 'px,0)';
      }

      var gradBusy = false;
      if (onScreen) {
        if (relight) relight.draw(cur.lx, cur.ly, 0.2 + 0.8 * intro);
        l1.style.transform = 'translate3d(' + (cur.px * -9).toFixed(2) + 'px,' + (cur.py * -5).toFixed(2) + 'px,0)';
        body.style.transform = 'translate3d(' + (cur.px * 8).toFixed(2) + 'px,' + (cur.py * 4 + cur.s * 0.08).toFixed(2) + 'px,0)';
        l2.style.transform = 'translate3d(' + (cur.px * 18).toFixed(2) + 'px,' + (cur.py * 7 - cur.s * 0.04).toFixed(2) + 'px,0)';

        /* light on the lettering: one slow sweep as the page opens, then wherever the pointer is */
        var sweep = (age - 500) / 1900;
        var sweeping = !pointer && sweep < 1;
        var wantR = pointer || (sweeping && sweep > 0) ? 1250 : 1;
        var lr = l1.getBoundingClientRect();
        var wx = cur.gx, wy = cur.gy;
        if (sweeping) {
          wx = lr.left + lr.width * (-0.2 + 1.4 * ease(sweep));
          wy = lr.top + lr.height * (0.5 + sweep * 1.1);
          cur.gx = wx; cur.gy = wy;
        } else if (pointer) {
          cur.gx = toward(cur.gx, pointer.x, 0.14, dt);
          cur.gy = toward(cur.gy, pointer.y, 0.14, dt);
          wx = cur.gx; wy = cur.gy;
        }
        var prevR = cur.gr;
        cur.gr = toward(cur.gr, wantR, 0.06, dt);
        gradBusy = Math.abs(cur.gr - prevR) > 0.5 || sweeping || (pointer && Math.abs(pointer.x - cur.gx) + Math.abs(pointer.y - cur.gy) > 0.5);
        lines.forEach(function (line) {
          var r = line.svg.getBoundingClientRect(), box = line.svg.viewBox.baseVal;
          if (!r.width || !box) return;
          var ux = box.x + (wx - r.left) * box.width / r.width, uy = box.y + (wy - r.top) * box.height / r.height;
          line.grad.setAttribute('cx', ux.toFixed(0));
          line.grad.setAttribute('cy', uy.toFixed(0));
          line.grad.setAttribute('r', Math.max(1, cur.gr).toFixed(0));
        });
      }

      var after = cur.lx + cur.ly * 3.1 + cur.px * 7.3 + cur.py * 11.9;
      var busy = age < INTRO + 400 || gradBusy || Math.abs(after - before) > 0.0006 ||
        (pointer && lamp && Math.abs(pointer.x - cur.ax) + Math.abs(pointer.y - cur.ay) > 0.4);
      if (busy) wake();
    };
    var wake = function () {
      if (!raf) { raf = window.requestAnimationFrame(step); }
    };
    var start = function () { last = performance.now(); wake(); };

    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || !motionOK()) return;
      pointer = { x: e.clientX, y: e.clientY };
      start();
    }, { passive: true });
    var release = function () {
      pointer = null;
      lampLit = false;
      if (lamp) lamp.classList.remove('on');
      start();
    };
    root.addEventListener('mouseleave', release);
    window.addEventListener('blur', release);

    /* touch: a tap on the cover holds the light there for a moment */
    hero.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' || !motionOK()) return;
      window.clearTimeout(holdTimer);
      pointer = { x: e.clientX, y: e.clientY };
      lampLit = false;
      start();
      holdTimer = window.setTimeout(release, 2400);
    }, { passive: true });

    window.addEventListener('scroll', function () {
      var s = Math.max(0, window.scrollY);
      if (s > hero.offsetHeight * 1.2) return;
      cur.s = s;
      start();
    }, { passive: true });
    window.addEventListener('resize', start, { passive: true });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { onScreen = en[0].isIntersecting; if (onScreen) start(); }).observe(hero);
    }
    if (relight) relight.onready = start;
    onChange(REDUCE, function () {
      if (!mqReduce.matches) return;
      [l1, l2, body].forEach(function (n) { n.style.transform = ''; });
      lines.forEach(function (line) { line.grad.setAttribute('r', '1'); });
      if (lamp) lamp.classList.remove('on');
    });
    start();
  }

  /* ---------- Work: screens that lean toward you, with a layer that lifts off ---------- */
  function screens() {
    if (!motionOK()) return;
    var rounded = function (r) {
      var x1 = r[0], y1 = r[1], x2 = r[2], y2 = r[3], rad = Math.min(r[4], (x2 - x1) / 2, (y2 - y1) / 2), out = [];
      var arc = function (cx, cy, from) {
        for (var i = 0; i <= 6; i++) {
          var a = (from + i * 15) * Math.PI / 180;
          out.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
        }
      };
      arc(x2 - rad, y1 + rad, -90); arc(x2 - rad, y2 - rad, 0); arc(x1 + rad, y2 - rad, 90); arc(x1 + rad, y1 + rad, 180);
      return out;
    };
    var near = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.__build(); near.unobserve(en.target); } });
    }, { rootMargin: '240px 0px' }) : null;
    var centred = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        en.target.classList.toggle('lit', en.isIntersecting && !mqFine.matches && motionOK());
      });
    }, { rootMargin: '-46% 0px -46% 0px' }) : null;

    $$('.project').forEach(function (p) {
      var shot = $('.shot', p), base = $('img', shot);
      var built = false;
      p.__build = function () {
        if (built) return;
        built = true;
        var shapes = [];
        try { shapes = JSON.parse(shot.getAttribute('data-lift') || '[]'); } catch (err) { shapes = []; }
        if (!shapes.length) return;
        var w = +base.getAttribute('width'), h = +base.getAttribute('height');
        var lift = doc.createElement('div');
        lift.className = 'lift';
        lift.setAttribute('aria-hidden', 'true');
        shapes.forEach(function (sh) {
          var pts = sh.poly || rounded(sh.rr);
          var xs = pts.map(function (q) { return q[0]; }), ys = pts.map(function (q) { return q[1]; });
          var layer = doc.createElement('div');
          layer.className = 'depth';
          layer.style.setProperty('--z', sh.z);
          layer.style.setProperty('--ox', ((Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2 / w * 100).toFixed(2) + '%');
          layer.style.setProperty('--oy', ((Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2 / h * 100).toFixed(2) + '%');
          var copy = doc.createElement('img');
          copy.alt = '';
          copy.decoding = 'async';
          copy.src = base.getAttribute('src');
          copy.style.clipPath = 'polygon(' + pts.map(function (q) { return (q[0] / w * 100).toFixed(2) + '% ' + (q[1] / h * 100).toFixed(2) + '%'; }).join(',') + ')';
          layer.appendChild(copy);
          lift.appendChild(layer);
        });
        shot.appendChild(lift);
        p.classList.add('has-lift');
      };
      if (near) near.observe(p); else p.__build();
      if (centred) centred.observe(p);

      var vars = ['--rx', '--ry', '--gx', '--gy', '--lx', '--ly'];
      p.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse' || !motionOK()) return;
        var r = shot.getBoundingClientRect();
        var x = clamp((e.clientX - r.left) / r.width, 0, 1), y = clamp((e.clientY - r.top) / r.height, 0, 1);
        shot.style.setProperty('--ry', ((x - 0.5) * 3.2).toFixed(2) + 'deg');
        shot.style.setProperty('--rx', ((0.5 - y) * 3.2).toFixed(2) + 'deg');
        shot.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
        shot.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
        shot.style.setProperty('--lx', ((x - 0.5) * 7).toFixed(2) + 'px');
        shot.style.setProperty('--ly', ((y - 0.5) * 6).toFixed(2) + 'px');
      }, { passive: true });
      p.addEventListener('pointerleave', function () { vars.forEach(function (k) { shot.style.removeProperty(k); }); });
      p.addEventListener('focusin', p.__build);
    });
  }

  /* ---------- Photographs: your light shows their true colour ---------- */
  function spotlight() {
    if (!motionOK()) return;
    $$('a.photo[data-spot]').forEach(function (a) {
      var base = $('img', a), light = null;
      var aim = function (e) {
        var r = a.getBoundingClientRect();
        a.style.setProperty('--sx', (e.clientX - r.left).toFixed(0) + 'px');
        a.style.setProperty('--sy', (e.clientY - r.top).toFixed(0) + 'px');
      };
      var set = function (value) { if (light) light.style.setProperty('--sr', value); };
      a.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse' || !pointerOK()) return;
        if (!light) {
          light = doc.createElement('img');
          light.className = 'reveal-light';
          light.alt = '';
          light.setAttribute('aria-hidden', 'true');
          light.src = base.currentSrc || base.getAttribute('src');
          a.appendChild(light);
          a.classList.add('spot');
        }
        aim(e);
        window.requestAnimationFrame(function () { set(Math.round(a.offsetWidth * 0.62) + 'px'); });
      });
      a.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') aim(e); }, { passive: true });
      a.addEventListener('pointerleave', function () { set('0px'); });
    });
  }

  /* ---------- Magnetic buttons, filling from where the pointer enters ---------- */
  function buttons() {
    $$('.btn').forEach(function (b) {
      var origin = function (e) {
        var r = b.getBoundingClientRect();
        b.style.setProperty('--bx', (e.clientX - r.left) + 'px');
        b.style.setProperty('--by', (e.clientY - r.top) + 'px');
      };
      b.addEventListener('pointerenter', origin);
      b.addEventListener('pointerleave', function (e) { origin(e); b.style.translate = ''; });
      if (!b.hasAttribute('data-magnetic')) return;
      b.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse' || !pointerOK()) return;
        var r = b.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        b.style.translate = clamp(dx * 0.14, -9, 9).toFixed(1) + 'px ' + clamp(dy * 0.26, -7, 7).toFixed(1) + 'px';
      }, { passive: true });
    });
  }

  /* ---------- Characters that answer the light ---------- */
  function proximity() {
    var respond = function (area, items, reach, measure) {
      if (!area || !items.length) return;
      area.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse' || !motionOK()) return;
        items.forEach(function (item) {
          var r = item.getBoundingClientRect();
          item.style.setProperty('--n', clamp(1 - measure(e, r) / reach(r), 0, 1).toFixed(3));
        });
      }, { passive: true });
      area.addEventListener('pointerleave', function () {
        items.forEach(function (item) { item.style.removeProperty('--n'); });
      });
    };
    var radial = function (e, r) {
      var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      return Math.sqrt(dx * dx + dy * dy * 0.6);
    };
    var lcd = $('.lcd');
    var cells = lcd ? $$('span', lcd) : [];
    respond($('.about-body'), cells, function () { return 120; }, radial);
    respond($('.hello'), $$('.hello .word text'), function (r) { return r.width * 1.7; }, function (e, r) { return Math.abs(e.clientX - (r.left + r.width / 2)); });

    /* the name is written into its sixteen cells, once, when it arrives */
    if (lcd && motionOK()) {
      lcd.addEventListener('reveal', function () {
        cells.forEach(function (c, i) {
          window.setTimeout(function () { c.style.setProperty('--n', '1'); }, 350 + i * 55);
          window.setTimeout(function () { c.style.removeProperty('--n'); }, 760 + i * 55);
        });
      }, { once: true });
    }

    $$('.tool-list dd span').forEach(function (s) {
      s.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') s.classList.add('hot'); });
      s.addEventListener('pointerleave', function () { s.classList.remove('hot'); });
    });
  }

  /* ---------- Touch: a short ripple where you tapped ---------- */
  function ripple() {
    var start = null;
    window.addEventListener('pointerdown', function (e) {
      start = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY, t: performance.now() };
    }, { passive: true });
    window.addEventListener('pointercancel', function () { start = null; }, { passive: true });
    window.addEventListener('pointerup', function (e) {
      if (!start || !motionOK()) return;
      var dx = e.clientX - start.x, dy = e.clientY - start.y;
      var tap = Math.sqrt(dx * dx + dy * dy) < 14 && performance.now() - start.t < 700;
      start = null;
      if (!tap) return;
      var s = doc.createElement('span');
      s.className = 'ripple';
      s.setAttribute('aria-hidden', 'true');
      s.style.left = e.clientX + 'px';
      s.style.top = e.clientY + 'px';
      (e.target.closest && e.target.closest('dialog') || doc.body).appendChild(s);
      window.setTimeout(function () { s.remove(); }, 760);
    }, { passive: true });
  }

  /* the LCD listens for its reveal, so it must be wired before reveals run */
  [printing, fit, proximity, reveals, clock, race, note, viewer, cursor, cover, screens, spotlight, buttons, ripple].forEach(function (part) {
    try { part(); } catch (err) {
      /* one broken extra must never take the page with it */
      root.classList.remove('reveals', 'cursor-live');
      if (window.console) console.warn('Midnight: ' + part.name + ' was skipped.', err);
    }
  });
})();
