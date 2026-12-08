/* 한끗 스토리 — 스크롤 진행률로 장면을 바꾼다. 의존성 없음.
   · 모션 줄이기면 고정 무대 없이 모든 내용을 세로로 펼쳐 보여 준다(html.sty-static).
   · 숫자·점수는 실제 데이터(H.TRENDS)에서 읽고, 애니메이션이 멈춰도 끝값이 보이도록 타이머로 보장한다. */
(function (w, d) {
  'use strict';
  var H = w.H, de = d.documentElement, body = d.body;
  if (!H || !H.TRENDS) return;
  var still = w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  de.classList.add(still ? 'sty-static' : 'sty-js');

  var T = H.TRENDS;
  var $ = function (s, r) { return (r || d).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  // ── 데이터 ──
  var ads = T.filter(function (t) { return t.type === '신뢰분석'; });
  var trends = T.filter(function (t) { return t.type === '트렌드'; });
  var latest = ads.slice().sort(function (a, b) { return (b.analyzedAt || '').localeCompare(a.analyzedAt || ''); })[0];
    var s2 = $('#s2');
  if (latest) {
    s2.style.setProperty('--ad-w', clamp(latest.ad, 0, 100) + '%');
    s2.style.setProperty('--tr-w', clamp(latest.trust, 0, 100) + '%');
    $('#mAd').dataset.to = clamp(latest.ad, 0, 100);
    $('#mTr').dataset.to = clamp(latest.trust, 0, 100);
    $('#mNote').textContent = '최근 분석 · ' + latest.title + ' · 추정치';
  }

  // 검색 장면: 실제 신조어 항목으로 채운다
  var slang = T.filter(function (x) { return x.cat === '신조어' && x.def && x.title.length <= 10; })
    .sort(function (a, b) { return (b.analyzedAt || '').localeCompare(a.analyzedAt || ''); });
  var aq = $('#aQ'), ares = $('#aRes');
  if (slang.length && aq && ares) {
    aq.textContent = slang[0].title;
    $('#sA').style.setProperty('--n', Math.max(1, slang[0].title.length));
    ares.innerHTML = slang.slice(0, 2).map(function (x) {
      return '<article class="act-card"><span class="ac-cat" data-cc="slang">' + H.esc(x.cat) + '</span><b>' + H.esc(x.title) + '</b><p>' + H.esc(x.def) + '</p><small>유행 단계 ' + H.esc(x.stage || '') + ' · 출처 ' + ((x.src || []).length) + '개</small></article>';
    }).join('');
  }

  // 여정 장면: 실제 항목 제목을 세 층(먼 곳·중간·가까운 곳)에 흩어 놓는다. 위치는 항상 같다(난수 없음).
  (function () {
    var pool = T.filter(function (x) { return x.title && x.title.length <= 14; });
    var DX = [-34, 22, -12, 36, -28, 8, 30, -20, 14, -36, 26, -6];   // 가운데 기준 가로 위치(%)
    [['jyFar', 22, 14, 3], ['jyMid', 17, 11, 11], ['jyNear', 9, 8, 29]].forEach(function (L) {
      var box = $('#' + L[0]);
      if (!box || !pool.length) return;
      var words = pool.filter(function (x) { return x.title.length <= L[2]; }), html = '';
      for (var i = 0; i < L[1]; i++) {
        var x = words[(i * 7 + L[3]) % words.length];
        var cc = H.ccAttr(x.cat).match(/data-cc="([^"]+)"/);
        html += '<span class="jw"' + (cc ? ' data-cc="' + cc[1] + '"' : '') + ' style="--dx:' + DX[(i * 5 + L[3]) % DX.length] + ';--y:' + ((i + 0.5) / L[1] * 100).toFixed(1) + '%">' + H.esc(x.title) + '</span>';
      }
      box.innerHTML = html;
    });
  })();

  // 분야 칩
  var catBox = $('#styCats');
  (H.NAV_CATEGORIES || []).forEach(function (c) {
    var name = c[0], n = trends.filter(function (t) { return t.cat === name; }).length;
    if (!n) return;
    var li = d.createElement('li');
    var cc = H.ccAttr(name).match(/data-cc="([^"]+)"/);
    if (cc) li.setAttribute('data-cc', cc[1]);
    li.style.transitionDelay = (catBox.children.length * 70) + 'ms';
    var prop = H.PROP_OF && H.PROP_OF[name];
    li.innerHTML = (prop ? H.emoImg('p-' + prop, 28, 'sty-prop') : '') + H.esc(name) + ' <small>' + n + '</small>';
    catBox.appendChild(li);
  });

  // ── 숫자 올리기(끝값은 항상 보장) ──
  function animateNum(el, to, dur) {
    to = Math.round(to); dur = dur || 1100;
    if (still) { el.textContent = to; return; }
    var t0 = performance.now(), done = false;
    var fin = function () { done = true; el.textContent = to; };
    var step = function (t) {
      if (done) return;
      var p = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step); else fin();
    };
    el.textContent = 0; requestAnimationFrame(step); setTimeout(fin, dur + 300);
  }

  // 장면마다 한끗이 일하는 모습으로 등장한다(고정 무대 오른쪽 아래)
  var ACTORS = { sA: ['type', 453, 520], s2: ['read', 468, 520], s3: ['run', 431, 520], sB: ['stamp', 434, 520] };
  Object.keys(ACTORS).forEach(function (id) {
    var sc = d.getElementById(id), a = ACTORS[id], pin = sc && sc.querySelector('.sty-pin');
    if (!pin) return;
    var img = d.createElement('img');
    img.className = 'sty-actor a-' + a[0]; img.alt = ''; img.decoding = 'async'; img.loading = 'lazy';
    img.width = a[1]; img.height = a[2]; img.src = 'assets/char/' + a[0] + '.webp';
    pin.appendChild(img);
  });

  // ── 장면 점 ──
  var scenes = $$('.sty-scene'), tracks = $$('.sty-track');
  var darkScenes = { sW: 1, s1: 1, sBr: 1, s3: 1, s5: 1 };
  var dots = $('#styDots'), dotBtns = [];
  scenes.forEach(function (sc, i) {
    var b = d.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', sc.dataset.title + ' 장면으로 이동');
    b.addEventListener('click', function () { sc.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); });
    dots.appendChild(b); dotBtns.push(b);
  });

  // ── 상태 ──
  var meterState = { ad: false, tr: false };
  function setSteps(tr, idx, steps) {
    tr.dataset.step = idx; tr.classList.add('is-seen');
    $$('.sty-step', tr).forEach(function (el, i) { el.classList.toggle('is-on', i === idx); el.classList.toggle('is-past', i < idx); });
    $$('.sty-ticks i', tr).forEach(function (el, i) { el.classList.toggle('on', i === idx); });
    $$('.sty-caps li', tr).forEach(function (el, i) { el.classList.toggle('is-on', i === idx); });
    $$('.sty-flowcap p', tr).forEach(function (el, i) { el.classList.toggle('is-on', i === idx); });
    $$('.sty-nodes li', tr).forEach(function (el, i) { el.classList.toggle('is-on', i === idx); el.classList.toggle('is-done', i < idx); });
    if (tr.id === 's2') {
      var ad = $('#mAd'), trust = $('#mTr');
      if (idx >= 1 && !meterState.ad) { meterState.ad = true; animateNum(ad, +ad.dataset.to, 1000); }
      if (idx < 1 && meterState.ad) { meterState.ad = false; ad.textContent = 0; }
      if (idx >= 2 && !meterState.tr) { meterState.tr = true; animateNum(trust, +trust.dataset.to, 1000); }
      if (idx < 2 && meterState.tr) { meterState.tr = false; trust.textContent = 0; }
    }
  }

  var ticking = false, vh = w.innerHeight;
  function update() {
    ticking = false;
    vh = w.innerHeight;
    var sy = w.scrollY, max = Math.max(1, de.scrollHeight - vh);
    $('#styProg').style.transform = 'scaleX(' + clamp(sy / max, 0, 1) + ')';
    $('#s0').style.setProperty('--sp', clamp(sy / vh, 0, 1));
    if (!still) {
      tracks.forEach(function (tr) {
        var steps = +tr.dataset.steps || 1, total = Math.max(1, tr.offsetHeight - vh);
        var p = clamp(-tr.getBoundingClientRect().top / total, 0, 1);
        var idx = Math.min(steps - 1, Math.floor(p * steps));
        tr.style.setProperty('--p', p);
        var rail = $('.sty-rail', tr);
        if (rail) rail.style.setProperty('--t', clamp((p * steps - 0.5) / (steps - 1), 0, 1));
        if (tr.__idx !== idx) { tr.__idx = idx; setSteps(tr, idx, steps); }
      });
    }
    // 화면을 지나가는 정도(0~1)를 장면마다 --sp/--wp/--bp 로 — 단어 벽·브릿지·끝 장면의 움직임이 읽는다
    $$('[data-prog]').forEach(function (el) {
      var r = el.getBoundingClientRect(), p = clamp((vh - r.top) / (vh + r.height), 0, 1);
      el.style.setProperty('--wp', p); el.style.setProperty('--sp', p); el.style.setProperty('--bp', clamp(p * 1.6, 0, 1));
    });
    // 지금 화면 위쪽에 걸린 장면 → 막대 색, 점 표시
    var cur = 0, under = 0;
    scenes.forEach(function (sc, i) {
      var r = sc.getBoundingClientRect();
      if (r.top <= vh * 0.35 && r.bottom > vh * 0.35) cur = i;
      if (r.top <= 34 && r.bottom > 34) under = i;   // 위쪽 막대 바로 뒤에 있는 장면 — 글자색은 이 장면을 따른다
    });
    body.dataset.tone = darkScenes[scenes[under].id] ? 'dark' : 'light';
    dotBtns.forEach(function (b, i) { if (i === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    if ($('#s5').getBoundingClientRect().top < vh * 0.7) $('#s5').classList.add('is-in');
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  w.addEventListener('scroll', onScroll, { passive: true });
  w.addEventListener('resize', onScroll);

  if (still) {
    // 모션 줄이기: 전부 끝값으로
    var a = $('#mAd'), t = $('#mTr'); a.textContent = a.dataset.to || 0; t.textContent = t.dataset.to || 0;
    $('#s5').classList.add('is-in');
  }
  update();
  setTimeout(update, 120);   // 폰트·이미지 늦게 와도 높이를 다시 잰다
})(window, document);
