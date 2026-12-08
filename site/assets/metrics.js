/* 한끗 익명 지표 — 방문·검색어·상세 열람·출처 클릭·공유·캐릭터 클릭만 센다. 의존성 없음.
   · 쿠키·계정·IP 를 쓰지 않는다. sid 는 탭을 닫으면 사라지는 임의 문자열이다.
   · 설정(assets/metrics-config.js)이 비어 있거나 '추적 안 함(DNT)'·localStorage hm-off=1 이면 아무것도 보내지 않는다.
   · 보내는 건 Supabase events 표에 쓰기뿐(읽기 권한 없음). 실패해도 화면에는 영향이 없다. */
(function (w, d) {
  'use strict';
  var C = w.HM_CONFIG;
  if (!C || !C.url || !C.key) return;
  try { if (w.localStorage.getItem('hm-off') === '1') return; } catch (e) {}
  if (navigator.doNotTrack === '1' || w.doNotTrack === '1') return;

  var sid;
  try {
    sid = w.sessionStorage.getItem('hm-sid');
    if (!sid) { sid = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); w.sessionStorage.setItem('hm-sid', sid); }
  } catch (e) { sid = 'x' + Math.random().toString(36).slice(2, 12); }

  var path = location.pathname.replace(/\/+$/, '') || '/';
  var detail = path.match(/^\/trend\/([^/.]+)\.html$/) ? RegExp.$1 : (path.slice(-10) === 'trend.html' ? new URLSearchParams(location.search).get('id') : null);

  function send(name, extra) {
    var row = { sid: sid, name: name, page: path.slice(0, 120) };
    if (extra) { for (var k in extra) if (extra[k] != null) row[k] = extra[k]; }
    try {
      w.fetch(C.url + '/rest/v1/events', {
        method: 'POST', keepalive: true,
        headers: C.key.indexOf('sb_') === 0   // 새 공개 키는 JWT 가 아니라 apikey 헤더만
          ? { apikey: C.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' }
          : { apikey: C.key, Authorization: 'Bearer ' + C.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify(row)
      }).catch(function () {});
    } catch (e) {}
  }

  send('page_view');
  if (detail) send('detail_view', { ref_id: String(detail).slice(0, 120) });

  // 검색어: 입력이 1.2초 멈추면 한 번(같은 말은 세션에서 한 번만), 최대 40자
  var said = {}, t = 0;
  function watchSearch(input) {
    input.addEventListener('input', function () {
      clearTimeout(t);
      t = setTimeout(function () {
        var q = input.value.trim().toLowerCase().slice(0, 40);
        if (q.length >= 2 && !said[q]) { said[q] = 1; send('search', { q: q }); }
      }, 1200);
    });
  }
  d.addEventListener('DOMContentLoaded', function () { d.querySelectorAll('#q').forEach(watchSearch); });

  // 출처·공유·캐릭터 클릭(이벤트 위임)
  d.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('a, button');
    if (!el) return;
    if (el.matches('.src-chip, .src-list a, .shop-card a, .sh-link')) send('outbound', { ref_id: detail ? String(detail).slice(0, 120) : null });
    else if (el.id === 'shareBtn') send('share', { ref_id: detail ? String(detail).slice(0, 120) : null });
    else if (el.matches('.hc-btn')) { var hc = el.closest('.hc'); send('char_click', { meta: { pose: hc && hc.dataset.pose } }); }
  }, { capture: true });
})(window, document);
