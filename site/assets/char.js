/* 캐릭터 '한끗' 도우미 — 페이지 오른쪽 아래에서 슬쩍 나타나 스크롤에 흔들리고, 눌러 주면 포즈와 한마디가 바뀐다.
   의존성 없음. 상세 게시물은 설명 옆에 자기 포즈가 붙어 있으므로 여기서는 띄우지 않는다. */
(function (w, d) {
  'use strict';
  var path = location.pathname.split('/').pop() || '';
  if (!path || path === 'index.html' || path === 'trend.html' || location.pathname.indexOf('/trend/') === 0) return;
  try { if (w.localStorage.getItem('hc-off') === '1') return; } catch (e) {}
  var still = w.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var SIZE = { hero: [587, 640], ajae: [406, 520], mz: [428, 520], search: [454, 520], ok: [463, 520], think: [437, 520], warn: [451, 520] };
  var LINES = {
    hero: ['한끗 차이로 달라져요', '오늘의 한끗, 같이 볼까요?'],
    mz: ['이거 완전 찐이에요!', '요즘 이게 대세래요'],
    ajae: ['라떼는 말이야~', '아재가 쉽게 풀어 줄게요'],
    think: ['흠… 더 알아볼게요', '이게 무슨 뜻일까?'],
    ok: ['이건 믿어도 돼요', '한끗 통과!'],
    search: ['광고인지 같이 찾아봐요', '근거부터 볼게요'],
    warn: ['헉! 광고 냄새…', '잠깐, 근거부터!']
  };
  var ORDER = ['hero', 'mz', 'ajae', 'think', 'ok', 'search', 'warn'];
  var q = new URLSearchParams(location.search);
  var start = path === 'list.html' ? (q.get('type') === 'ad' ? 'search' : 'mz')
    : path === 'dictionary.html' ? 'ajae'
    : path === 'about.html' ? 'ok' : 'hero';

  var idx = ORDER.indexOf(start), pose = start, n = 0, saidAuto = 0, hideT = 0;
  // 접근성: 버튼 안에 버튼을 넣지 않는다 — 래퍼(div) 안에 '말 걸기' 버튼과 '숨기기' 버튼을 형제로 둔다
  var wrap = d.createElement('div'); wrap.className = 'hc';
  var btn = d.createElement('button');
  btn.type = 'button'; btn.className = 'hc-btn'; btn.setAttribute('aria-label', '한끗 캐릭터 — 눌러서 말 걸기');
  var img = d.createElement('img'); img.alt = ''; img.decoding = 'async';
  var bub = d.createElement('span'); bub.className = 'hc-b'; bub.setAttribute('aria-hidden', 'true');
  var x = d.createElement('button'); x.type = 'button'; x.className = 'hc-x'; x.setAttribute('aria-label', '캐릭터 숨기기'); x.textContent = '×';
  // 말풍선은 장식(스크롤 때도 뜸)이라 낭독하지 않고, 눌렀을 때의 한마디만 이 영역으로 읽어 준다
  var live = d.createElement('span'); live.className = 'hc-live'; live.setAttribute('aria-live', 'polite');
  btn.appendChild(img); wrap.appendChild(btn); wrap.appendChild(x); wrap.appendChild(bub); wrap.appendChild(live);

  function set(p) {
    pose = p; var s = SIZE[p];
    img.width = s[0]; img.height = s[1]; img.src = 'assets/char/' + p + '.webp';
    wrap.dataset.pose = p;
  }
  function say(text) {
    bub.textContent = text; wrap.classList.add('is-say');
    clearTimeout(hideT); hideT = setTimeout(function () { wrap.classList.remove('is-say'); }, 2600);
  }
  function hop() {
    if (still) return;
    wrap.classList.remove('is-hop'); void wrap.offsetWidth; wrap.classList.add('is-hop');
    setTimeout(function () { wrap.classList.remove('is-hop'); }, 600);
  }
  function pick(p) { var a = LINES[p]; return a[(n++) % a.length]; }

  set(start);
  d.body.appendChild(wrap);
  setTimeout(function () { wrap.classList.add('is-in'); }, still ? 0 : 900);
  if (still) wrap.style.translate = 'none';

  btn.addEventListener('click', function () {
    idx = (idx + 1) % ORDER.length; set(ORDER[idx]); hop(); var t = pick(pose); say(t); live.textContent = t;
    if (ORDER[(idx + 1) % ORDER.length]) { var pre = new Image(); pre.src = 'assets/char/' + ORDER[(idx + 1) % ORDER.length] + '.webp'; }
  });
  function off() {
    try { w.localStorage.setItem('hc-off', '1'); } catch (e) {}
    // 누른 버튼이 사라지면 키보드 포커스가 길을 잃는다 — 본문으로 옮겨 준다
    var m = d.getElementById('main') || d.querySelector('main');
    var had = wrap.contains(d.activeElement);
    wrap.remove();
    if (had && m) { if (!m.hasAttribute('tabindex')) m.setAttribute('tabindex', '-1'); m.focus({ preventScroll: true }); }
  }
  x.addEventListener('click', off);

  // 페이지 맨 아래(페이지 번호·하단 버튼·푸터)에선 비켜 준다 — 동작 줄이기여도 적용
  function dodge() {
    var de = d.documentElement;
    wrap.classList.toggle('is-away', w.scrollY + w.innerHeight >= de.scrollHeight - 260);
  }
  dodge();

  // 스크롤하면 몸을 흔들고, 멈추면 깡총
  var sT = 0, moving = false;
  w.addEventListener('scroll', function () {
    dodge();
    if (still) return;
    if (!moving) { moving = true; wrap.classList.add('is-scroll'); }
    clearTimeout(sT);
    sT = setTimeout(function () { moving = false; wrap.classList.remove('is-scroll'); hop(); }, 180);
  }, { passive: true });

  // 가만히 있으면 먼저 한마디(한 페이지에서 최대 3번)
  function idle() {
    if (!d.body.contains(wrap)) return;
    if (d.visibilityState === 'visible' && saidAuto < 3 && !wrap.classList.contains('is-say')) { saidAuto++; hop(); say(pick(pose)); }
    setTimeout(idle, 16000);
  }
  setTimeout(idle, 7000);
})(window, document);
