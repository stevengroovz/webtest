/* =========================================================
   STEVE N — "Signal" effects (both pages). Goes with css/fx.css.
   1. Photos arrive like a TV signal: blocky pixels → sharp
   2. Big titles glitch (RGB slices) every few seconds, one at a time
   3. Small labels scramble on hover
   4. VHS on-screen display (▶ PLAY / ● REC + timecode) on the big photos
   6. Fan hero: the name glides down on scroll and leaves a trail of outlines behind it
   Nothing here changes content; with "reduce motion" only the static look stays.
   ========================================================= */
(function () {
  var doc = document.documentElement;
  doc.classList.add('fx');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hover = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function inView(el) {
    var r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  }

  /* ---------- 4. VHS on-screen display ---------- */
  var osds = [];
  document.querySelectorAll('.hl__frame').forEach(function (frame) {
    var sec = frame.closest('section');
    var rec = sec && /\b(sets|booking)\b/.test(sec.className);
    var osd = document.createElement('span');
    osd.className = 'fx-osd' + (rec ? ' fx-osd--rec' : '');
    osd.setAttribute('aria-hidden', 'true');
    osd.innerHTML = '<b>' + (rec ? 'Rec' : 'Play') + '</b><i>SP 00:00:00:00</i>';
    frame.appendChild(osd);
    osds.push({ el: osd.querySelector('i'), base: rnd(60, 3000), on: false });
  });
  if (osds.length) {
    var t0 = performance.now();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var tick = function (now) {
      osds.forEach(function (o) {
        if (!o.on) return;
        var s = o.base + (now - t0) / 1000;
        o.el.textContent = 'SP ' + pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s / 60) % 60) + ':' +
          pad(Math.floor(s) % 60) + ':' + pad(Math.floor((s % 1) * 25));
      });
      if (!reduce) requestAnimationFrame(tick);
    };
    if ('IntersectionObserver' in window) {
      var io4 = new IntersectionObserver(function (es) {
        es.forEach(function (e) { osds.forEach(function (o) { if (o.el.parentNode === e.target) o.on = e.isIntersecting; }); });
      });
      osds.forEach(function (o) { io4.observe(o.el.parentNode); });
    } else osds.forEach(function (o) { o.on = true; });
    if (reduce) { osds.forEach(function (o) { o.on = true; }); tick(t0); }   // static timecode
    else requestAnimationFrame(tick);
  }

  if (reduce) return;   /* everything below moves */

  /* ---------- 1. Pixel "signal" reveal ---------- */
  var TARGETS = '.hl__frame img, .latest__art img, .release__art img, .disc__art img, .clip__media img';
  var small = document.createElement('canvas');

  // where the picture is drawn inside its box (object-fit: cover + object-position), relative to the box's parent
  function geometry(img, box) {
    var b = box.getBoundingClientRect(), r = img.getBoundingClientRect();
    var nw = img.naturalWidth, nh = img.naturalHeight;
    var s = Math.max(r.width / nw, r.height / nh), dw = nw * s, dh = nh * s;
    var pos = getComputedStyle(img).objectPosition.split(' ');
    var px = parseFloat(pos[0]) / 100, py = parseFloat(pos[1] || '50%') / 100;
    if (isNaN(px)) px = .5; if (isNaN(py)) py = .5;
    return { W: Math.round(b.width), H: Math.round(b.height),
      x: r.left - b.left + (r.width - dw) * px, y: r.top - b.top + (r.height - dh) * py, w: dw, h: dh,
      cx: r.left - b.left, cy: r.top - b.top, cw: r.width, ch: r.height };
  }

  function paint(cv, img, g, block, tear) {
    var sw = Math.max(1, Math.round(g.W / block)), sh = Math.max(1, Math.round(g.H / block));
    small.width = sw; small.height = sh;
    var s = small.getContext('2d'), k = sw / g.W;
    s.save(); s.beginPath(); s.rect(g.cx * k, g.cy * k, g.cw * k, g.ch * k); s.clip();
    s.drawImage(img, g.x * k, g.y * k, g.w * k, g.h * k);
    s.restore();
    var c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, g.W, g.H);
    c.drawImage(small, 0, 0, g.W, g.H);
    for (var i = 0; i < tear; i++) {           // a few horizontal bands slip sideways
      var y = Math.floor(rnd(0, g.H * .9)), h = Math.ceil(rnd(4, g.H * .08)), dx = Math.round(rnd(-1, 1) * block * 1.5);
      c.drawImage(cv, 0, y, g.W, h, dx, y, g.W, h);
    }
  }

  function signal(img, steps, done) {
    var box = img.parentElement, g;
    try { g = geometry(img, box); } catch (e) { g = null; }
    if (!g || !g.W || !g.H || !img.naturalWidth) { img.classList.remove('fx-wait'); if (done) done(); return; }
    var cv = document.createElement('canvas');
    cv.className = 'fx-px';
    cv.width = g.W; cv.height = g.H;
    var cs = getComputedStyle(img);
    cv.style.borderRadius = cs.borderRadius;
    if (cs.zIndex !== 'auto') cv.style.zIndex = cs.zIndex;
    if (cs.filter !== 'none') cv.style.filter = cs.filter;
    img.insertAdjacentElement('afterend', cv);
    var i = 0;
    (function next() {
      if (i < steps.length) {
        try { paint(cv, img, g, steps[i], steps[0] > 30 && i < 2 ? 3 : 0); } catch (e) { i = steps.length; }
        if (i === 0) img.classList.remove('fx-wait');
        i++;
        setTimeout(next, 75);
      } else {
        cv.remove();
        if (done) done();
      }
    })();
  }

  if ('IntersectionObserver' in window) {
    var io1 = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var img = e.target;
        io1.unobserve(img);
        var go = function () { signal(img, img.closest('.hl__frame') ? [34, 20, 11, 6, 3] : [16, 8, 4]); };
        if (img.complete && img.naturalWidth) go();
        else {
          img.addEventListener('load', go, { once: true });
          img.addEventListener('error', function () { img.classList.remove('fx-wait'); }, { once: true });
        }
      });
    }, { threshold: .15 });
    document.querySelectorAll(TARGETS).forEach(function (img) {
      img.classList.add('fx-wait');
      io1.observe(img);
    });
    // never leave a picture hidden (e.g. a box with no size yet)
    setTimeout(function () {
      document.querySelectorAll('.fx-wait').forEach(function (img) { if (inView(img)) img.classList.remove('fx-wait'); });
    }, 4000);
  }

  // hovering a cover: quick signal hiccup
  if (hover) {
    document.querySelectorAll('.disc, .clip, .latest__art, .release__art').forEach(function (card) {
      var busy = false;
      card.addEventListener('mouseenter', function () {
        var img = card.querySelector('img');
        if (busy || !img || img.classList.contains('fx-wait') || card.classList.contains('is-playing')) return;
        busy = true;
        signal(img, [9, 4], function () { setTimeout(function () { busy = false; }, 600); });
      });
    });
  }

  /* ---------- 2. Title glitches ---------- */
  var titles = [].slice.call(document.querySelectorAll('.hero__title, .title, .latest__title, .release__title'));
  var photo = document.querySelector('.hero__photo');
  function glitch(t) {
    if (t.classList.contains('fx-glitching')) return;
    t.classList.add('fx-glitching');
    var ghosts = ['a', 'b'].map(function (k) {
      var g = t.cloneNode(true);
      g.removeAttribute('id');
      g.style.transform = '';          // the hero name may be mid-glide; don't shift the copy twice
      g.querySelectorAll('[data-i18n]').forEach(function (n) { n.removeAttribute('data-i18n'); });
      g.removeAttribute('data-i18n');
      g.className += ' fx-ghost fx-ghost--' + k;
      g.setAttribute('aria-hidden', 'true');
      return g;
    });
    ghosts.forEach(function (g) { t.appendChild(g); });   // after cloning both, so one never ends up inside the other
    if (photo && t.classList.contains('hero__title')) photoGlitch();
    setTimeout(function () {
      ghosts.forEach(function (g) { g.remove(); });
      t.classList.remove('fx-glitching');
    }, 460);
  }
  // Portrait glitch: two thin horizontal bands of the picture flash with an RGB split (they stay in place),
  // three quick frames (~0.2s), then it's clean again. The picture itself never moves.
  function photoGlitch() {
    if (photo.dataset.fxBusy || !photo.complete || !photo.offsetParent) return;
    photo.dataset.fxBusy = '1';
    var par = photo.offsetParent, pr = par.getBoundingClientRect(), r = photo.getBoundingClientRect();
    var cs = getComputedStyle(photo), mask = cs.webkitMaskImage || cs.maskImage;
    var masked = !!mask && mask !== 'none';   // phones: the picture fades out lower down, keep the bands where it's solid
    var slices = [0, 1].map(function () {
      var c = new Image();
      c.src = photo.currentSrc || photo.src;
      c.alt = ''; c.setAttribute('aria-hidden', 'true');
      c.className = 'fx-slice';
      c.style.cssText = 'left:' + (r.left - pr.left - par.clientLeft) + 'px;top:' + (r.top - pr.top - par.clientTop) + 'px;width:' + r.width + 'px;height:' + r.height + 'px;';
      if (masked) { c.style.webkitMaskImage = mask; c.style.maskImage = mask; }
      photo.after(c);
      return c;
    });
    function band(c, minH, maxH) {
      var top = rnd(14, masked ? 36 : 58), h = rnd(minH, maxH);
      c.style.clipPath = 'inset(' + top + '% 0 ' + Math.max(0, 100 - top - h) + '% 0)';
      c.style.visibility = 'visible';
    }
    var frames = [
      function () { band(slices[0], 1.5, 5); band(slices[1], .6, 2.2); },
      function () { band(slices[0], 2, 7); slices[1].style.visibility = 'hidden'; },
      function () { band(slices[1], .5, 1.6); slices[0].style.visibility = 'hidden'; }
    ];
    var f = 0;
    (function next() {
      if (f < frames.length) { frames[f++](); setTimeout(next, rnd(55, 85)); return; }
      slices.forEach(function (c) { c.remove(); });
      delete photo.dataset.fxBusy;
    })();
  }
  (function loop() {
    setTimeout(function () {
      if (!document.hidden) {
        var vis = titles.filter(inView);
        if (vis.length) glitch(vis[Math.floor(Math.random() * vis.length)]);
      }
      loop();
    }, rnd(3800, 8500));
  })();
  setTimeout(function () { var h = document.querySelector('.hero__title'); if (h && inView(h)) glitch(h); }, 1300);

  /* ---------- 3. Label scramble on hover ---------- */
  if (hover) {
    var CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&/+<>_';
    document.querySelectorAll('.nav__links a, .nav__pill, .btn, .tlink, .seg, .footer__top').forEach(function (el) {
      var running = false;
      el.addEventListener('mouseenter', function () {
        if (running) return;
        var nodes = [];
        el.childNodes.forEach(function (n) { if (n.nodeType === 3 && n.nodeValue.trim()) nodes.push({ n: n, v: n.nodeValue }); });
        if (!nodes.length) return;
        running = true;
        var start = performance.now(), DUR = 380;
        (function frame(now) {
          var p = Math.min(1, (now - start) / DUR);
          nodes.forEach(function (o) {
            if (!o.n.isConnected) return;
            var keep = Math.floor(o.v.length * p), out = o.v.slice(0, keep);
            for (var i = keep; i < o.v.length; i++) out += /\s/.test(o.v[i]) ? o.v[i] : CH[Math.floor(Math.random() * CH.length)];
            o.n.nodeValue = out;
          });
          if (p < 1) requestAnimationFrame(frame);
          else { nodes.forEach(function (o) { if (o.n.isConnected) o.n.nodeValue = o.v; }); running = false; }
        })(start);
      });
    });
  }

  /* ---------- 6. Fan hero: scroll glide + trail ---------- */
  (function () {
    var sec = document.querySelector('.fhero'), title = sec && sec.querySelector('.fhero__title');
    var lead = sec && sec.querySelector('.fhero__lead');
    if (!title || !lead) return;
    var cv = document.createElement('canvas');
    cv.className = 'fx-trail';
    cv.setAttribute('aria-hidden', 'true');
    sec.insertBefore(cv, sec.firstChild);
    var ctx = cv.getContext('2d'), sprite = document.createElement('canvas'), solid = document.createElement('canvas');
    var g = null, cur = 0, raf = 0;

    // Draw the name once as thin outlines, letter by letter where the browser placed each one
    function build() {
      var sr = sec.getBoundingClientRect(), tr = title.getBoundingClientRect();
      var fs = parseFloat(getComputedStyle(title).fontSize), dpr = Math.min(window.devicePixelRatio || 1, 2);
      var y0 = tr.top - sr.top - cur, pad = Math.ceil(fs * .12);
      var room = lead.getBoundingClientRect().top - sr.top - (y0 + tr.height) - fs * .25;
      g = { W: sec.clientWidth, dpr: dpr, fs: fs, pad: pad, nav: (document.querySelector('.nav') || {}).offsetHeight || 0, x: tr.left - sr.left - pad, y: y0 - pad,
        w: Math.ceil(tr.width + pad * 2), h: Math.ceil(tr.height + pad * 2), max: Math.max(0, Math.min(room, fs * 1.75)) };
      sprite.width = g.w * dpr; sprite.height = g.h * dpr;
      var s = sprite.getContext('2d');
      s.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr);
      s.fillStyle = s.strokeStyle = '#fff';
      s.lineJoin = 'round';
      s.textBaseline = 'alphabetic';
      s.font = '900 expanded ' + fs + 'px Archivo';
      var fm = s.measureText('N');
      var asc = fm.fontBoundingBoxAscent || fs * .878, desc = fm.fontBoundingBoxDescent || fs * .21;
      var lw = Math.max(1.3, fs * .011) * 2, shapes = [];
      var walk = document.createTreeWalker(title, NodeFilter.SHOW_TEXT), n, r = document.createRange();
      while ((n = walk.nextNode())) {
        if (n.parentElement.closest('.fx-ghost, .pxn')) continue;
        for (var i = 0; i < n.nodeValue.length; i++) {
          var ch = n.nodeValue[i].toUpperCase();
          if (/\s/.test(ch)) continue;
          r.setStart(n, i); r.setEnd(n, i + 1);
          var b = r.getBoundingClientRect(), mw = s.measureText(ch).width;
          shapes.push({ ch: ch, x: b.left - tr.left, y: b.top - tr.top + b.height * asc / (asc + desc), k: (b.width + fs * .035) / mw });
        }
      }
      var svg = title.querySelector('.pxn svg'), pb = svg.getBoundingClientRect();
      shapes.push({ p: new Path2D(svg.querySelector('path').getAttribute('d')), x: pb.left - tr.left, y: pb.top - tr.top, k: pb.width / 11, ky: pb.height / 9 });
      // stroke everything, then remove the insides: only a clean outer line is left
      [0, 1].forEach(function (pass) {
        s.globalCompositeOperation = pass ? 'destination-out' : 'source-over';
        shapes.forEach(function (o) {
          s.save(); s.translate(o.x, o.y); s.scale(o.k, o.ky || 1);
          if (o.p) {
            s.lineWidth = lw / o.k;
            if (pass) s.fill(o.p); else s.stroke(o.p);
          } else {
            s.lineWidth = lw;
            if (pass) s.fillText(o.ch, 0, 0); else s.strokeText(o.ch, 0, 0);
          }
          s.restore();
        });
      });
      solid.width = sprite.width; solid.height = sprite.height;
      var f = solid.getContext('2d');
      f.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr);
      f.fillStyle = '#fff'; f.font = s.font; f.textBaseline = 'alphabetic';
      shapes.forEach(function (o) {
        f.save(); f.translate(o.x, o.y); f.scale(o.k, o.ky || 1);
        if (o.p) f.fill(o.p); else f.fillText(o.ch, 0, 0);
        f.restore();
      });
      cv.width = g.W * dpr; cv.height = Math.ceil(g.h + g.max + 4) * dpr;
      cv.style.width = g.W + 'px'; cv.style.height = cv.height / dpr + 'px'; cv.style.top = g.y + 'px';
      draw();
    }

    function draw() {
      title.style.transform = cur > .3 ? 'translate3d(0,' + cur.toFixed(2) + 'px,0)' : '';
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (cur < 2) return;
      ctx.scale(g.dpr, g.dpr);
      var p = cur / g.max, fade = Math.min(1, p * 3);
      var bow = -Math.min(g.fs * .06, Math.max(0, g.x + g.pad) * .5) * p;        // slight sideways curve, stays inside the margin
      var X = function (u) { return g.x + bow * Math.sin(Math.PI * u); };
      // 1. a soft light smear: the filled name dragged along the path, thin at the top, denser near the letters
      var m = Math.max(8, Math.min(48, Math.round(cur / 3)));
      for (var i = 0; i < m; i++) {
        var u = i / m;
        ctx.globalAlpha = .05 * u * u * fade;
        ctx.drawImage(solid, X(u), u * cur, g.w, g.h);
      }
      // 2. a few crisp outlines, spaced wider as they get older, fading out
      var n = Math.max(1, Math.min(6, Math.round(cur / (g.fs * .22))));
      for (var k = 1; k <= n; k++) {
        var v = 1 - Math.pow(k / (n + 1), 1.35);
        ctx.globalAlpha = (.12 + .58 * Math.pow(v, 2)) * fade;
        ctx.drawImage(sprite, X(v), Math.round(v * cur), g.w, g.h);
      }
      // colour by height: the portrait's blues and violets at the start, red light near the letters
      ctx.globalCompositeOperation = 'source-in';
      ctx.globalAlpha = 1;
      var end = cur + g.h * .7, top = Math.min(end - g.fs * .5, Math.max(g.pad, window.scrollY + g.nav - g.y));   // start at the part below the menu bar
      var c = ctx.createLinearGradient(0, top, 0, end);
      c.addColorStop(0, '#1565D8'); c.addColorStop(.3, '#5A35D6'); c.addColorStop(.55, '#C2187A');
      c.addColorStop(.8, '#FF1230'); c.addColorStop(1, '#FF5A4A');
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, g.W, cv.height / g.dpr);
      // soft edge under the menu bar instead of a hard cut
      ctx.globalCompositeOperation = 'destination-in';
      var mk = ctx.createLinearGradient(0, top, 0, top + g.fs * .7);
      mk.addColorStop(0, 'rgba(0,0,0,0)'); mk.addColorStop(1, '#000');
      ctx.fillStyle = mk;
      ctx.fillRect(0, 0, g.W, cv.height / g.dpr);
    }

    function goal() {
      var y = Math.max(0, window.scrollY);
      return g.max ? g.max * (1 - Math.exp(-1.9 * y / g.max)) : 0;
    }
    function step() {
      var t = goal(), d = t - cur;
      cur = Math.abs(d) < .25 ? t : cur + d * .12;      // eases after the scroll, so it glides and settles
      draw();
      raf = cur !== t ? requestAnimationFrame(step) : 0;
    }
    function kick() {
      if (!g || raf || document.hidden) return;
      if (window.scrollY > sec.offsetHeight) return;    // hero is off screen
      raf = requestAnimationFrame(step);
    }
    addEventListener('scroll', kick, { passive: true });
    var w = 0, again = function () { if (sec.clientWidth !== w) { w = sec.clientWidth; build(); kick(); } };
    var start = function () { again(); addEventListener('resize', again); };
    if (document.fonts && document.fonts.load) {
      document.fonts.load('900 expanded 100px Archivo', 'STEVN.').then(function () { return document.fonts.ready; }).then(start, start);
    } else start();
  })();
})();
