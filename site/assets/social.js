/* 한끗 — 회원(아이디·비밀번호 또는 Google 로그인)·좋아요·댓글·신고·조회수 (Supabase)
   설정: assets/supabase-config.js (window.HANGEUT_SUPABASE). community 가 false 면 화면에 아무것도 안 그린다.
   권한은 DB 의 RLS 가 막는다(backend/supabase/community.sql). 이 파일은 화면과 호출만 맡는다.
   SDK(supabase-js)는 로그인·내 정보·상세 페이지에서만 필요할 때 불러온다. 헤더의 로그인 여부는 저장된 세션 키로만 본다.
   app.js 다음에 불러온다. */
(function (global) {
  const H = global.H;
  const cfg = global.HANGEUT_SUPABASE || {};
  let preview = false;
  try { preview = global.localStorage.getItem('hk-community') === '1'; } catch (e) {}
  const SDK = { src: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js',
    integrity: 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV' };
  const S = H.social = { enabled: !!(cfg.url && cfg.anonKey && (cfg.community || preview)), client: null, user: null };
  const REF = (String(cfg.url || '').match(/^https:\/\/([a-z0-9]+)\./) || [])[1] || '';
  const TOKEN_KEY = 'sb-' + REF + '-auth-token';

  /* ---------- 경로: 정적 상세(/trend/<id>.html)에서도 사이트 루트 기준으로 ---------- */
  S.here = () => (location.pathname.replace(/^\/+/, '') || 'index.html') + location.search;
  S.safeNext = (v) => (/^(?:[a-z-]+\.html|trend\/[A-Za-z0-9_-]+\.html)(\?[\w=&%.\-]*)?(#[\w-]+)?$/.test(v || '') ? v : '');
  S.loginHref = (anchor) => {
    // 로그인 화면에서 다시 부르면 자기 자신을 next 로 삼지 않고, 지금 들고 있는 next 를 그대로 넘긴다
    if (/^login\.html/.test(S.here())) { const n = S.safeNext(new URLSearchParams(location.search).get('next')); return '/login.html' + (n && !/^login\.html/.test(n) ? '?next=' + encodeURIComponent(n) : ''); }
    return '/login.html?next=' + encodeURIComponent(S.here() + (anchor ? '#' + anchor : ''));
  };
  // 저장된 세션(SDK 없이 헤더 표시용). 없거나 깨졌으면 null
  const stored = () => { try { const v = JSON.parse(global.localStorage.getItem(TOKEN_KEY) || 'null'); return v && v.access_token ? v : null; } catch (e) { return null; } };
  S.hasSession = () => !!stored();
  // 액세스 토큰이 지났나 — 그러면 SDK 를 불러 갱신해 보고(실패하면 세션이 지워진다) 헤더를 다시 그린다
  const staleSession = () => { const v = stored(); return !!v && (!v.expires_at || v.expires_at * 1000 < Date.now()); };

  /* ---------- 연결 ---------- */
  let readyP = null;
  S.ready = () => readyP || (readyP = new Promise((resolve, reject) => {
    if (!S.enabled) return resolve(null);
    const start = () => {
      S.client = global.supabase.createClient(cfg.url, cfg.anonKey, {
        // implicit: Google 에서 돌아온 주소 해시(#access_token)를 SDK 가 바로 처리한다
        auth: { flowType: 'implicit', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true }
      });
      S.client.auth.onAuthStateChange((event, session) => { S.user = session ? session.user : null; S.mountMast(); });
      S.client.auth.getSession().then(({ data }) => { S.user = data.session ? data.session.user : null; resolve(S.client); }, reject);
    };
    if (global.supabase && global.supabase.createClient) return start();
    const s = document.createElement('script');
    s.src = SDK.src; s.integrity = SDK.integrity; s.crossOrigin = 'anonymous'; s.async = true;
    s.onload = start; s.onerror = () => reject(new Error('sdk_load_failed'));
    document.head.appendChild(s);
  }));

  /* ---------- 오류 문구 ---------- */
  S.msg = (e) => {
    if (!e) return '';
    const code = String(e.code || ''), m = String(e.message || e);
    if (/bad_parent/.test(m)) return '이 댓글에는 답글을 달 수 없어요. 새로고침해 주세요.';
    if (/rate_limited/.test(m)) return '너무 빨리 남기고 있어요. 잠시 뒤 다시 시도해 주세요.';
    if (code === 'PGRST301' || /JWT expired/i.test(m)) return '로그인이 만료됐어요. 다시 로그인해 주세요.';
    if (/invalid_credentials|Invalid login credentials/i.test(code + m)) return '아이디나 비밀번호가 맞지 않아요.';
    if (/user_already_exists|already registered|signup_no_session/i.test(code + m)) return '이미 있는 아이디예요. 다른 아이디를 골라 주세요.';
    if (/weak_password|Password should be/i.test(code + m)) return '비밀번호는 8자 이상으로 정해 주세요.';
    if (/rate limit|over_email_send_rate_limit|over_request_rate_limit|email rate/i.test(code + m)) return '요청이 너무 잦아요. 잠시 뒤 다시 시도해 주세요.';
    if (/otp_expired|expired|invalid.*(token|link)/i.test(code + m)) return '로그인 링크가 만료됐어요. 새 링크를 받아 주세요.';
    if (code === '23505') return /nickname|profiles/.test(m) ? '이미 쓰는 닉네임이에요.' : '이미 처리됐어요.';
    if (code === '23514') return '입력 길이를 확인해 주세요.';
    if (code === '42501' || /row-level security/i.test(m)) return '이 작업을 할 권한이 없어요.';
    if (m === 'sdk_load_failed' || /Failed to fetch|NetworkError|Load failed/i.test(m)) return '연결이 불안정해요. 잠시 뒤 다시 시도해 주세요.';
    return '문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.';
  };
  const must = ({ data, error }) => { if (error) throw error; return data; };

  /* ---------- 계정 ---------- */
  // Google 로그인: 가입과 로그인이 같은 흐름(처음이면 계정이 만들어진다). Google 화면으로 갔다가 login.html 로 돌아온다
  S.signInGoogle = async (next) => {
    const c = await S.ready();
    const to = location.origin + '/login.html' + (next ? '?next=' + encodeURIComponent(next) : '');
    return must(await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: to } }));
  };
  // 아이디·비밀번호: Supabase 는 이메일 칸이 필요해서 아이디를 메일이 가지 않는 주소(<아이디>@hangeut.local)로 바꿔 넣는다.
  // 메일 인증은 꺼 두었으므로 가입하면 바로 로그인된다. 비밀번호를 잊으면 찾을 방법이 없다(메일이 없으므로)
  const ID_DOMAIN = 'hangeut.local';
  S.ID_RE = /^[a-z0-9_]{4,20}$/;
  S.loginIdOf = (u) => { const m = String((u && u.email) || '').match(/^([a-z0-9_]+)@hangeut\.local$/); return m ? m[1] : ''; };
  S.signInId = async (id, pw) => must(await (await S.ready()).auth.signInWithPassword({ email: id + '@' + ID_DOMAIN, password: pw }));
  S.signUpId = async (id, pw) => {
    const d = must(await (await S.ready()).auth.signUp({ email: id + '@' + ID_DOMAIN, password: pw }));
    if (!d.session) throw new Error('signup_no_session');   // 메일 인증이 다시 켜졌거나, 이미 있는 아이디
    return d;
  };
  // 앱 안 브라우저(카카오톡·인스타 등)는 Google 이 로그인을 막는다(disallowed_useragent)
  S.inApp = () => /KAKAOTALK|Instagram|FBAN|FBAV|FB_IAB|Line\/|NAVER\(inapp|DaumApps|everytimeApp|; wv\)/i.test(navigator.userAgent);
  // 로그아웃: 서버 요청이 실패해도(네트워크·만료) 이 브라우저의 세션은 반드시 지운다 — 헤더가 로그인 상태로 남지 않게
  S.signOut = async () => {
    const c = await S.ready();
    try { must(await c.auth.signOut()); }
    catch (e) { try { await c.auth.signOut({ scope: 'local' }); } catch (x) {} }
    try { global.localStorage.removeItem(TOKEN_KEY); } catch (e) {}
    S.user = null;
  };
  // 헤더의 로그아웃 버튼: 내 정보 화면이면 오늘의 한끗으로, 다른 화면이면 그 자리에 머문다
  S.logoutHere = async (e) => {
    const b = e && e.currentTarget; if (b) b.disabled = true;
    try {
      await S.signOut();
      if (/^me\.html/.test(S.here())) { S.flash('로그아웃했어요'); location.replace('/today.html'); return; }
      S.mountMast(); H.toast('로그아웃했어요');
    } catch (x) { if (b) b.disabled = false; H.toast(S.msg(x)); }
  };
  // 로그인이 풀린 상태(다른 탭에서 로그아웃·토큰 갱신 실패)면 '다시 로그인' 안내로 이어지게
  const uid = () => { if (!S.user) throw new Error('JWT expired'); return S.user.id; };
  S.myProfile = async () => {
    const c = await S.ready(); if (!S.user) return null;
    return must(await c.from('profiles').select('id,nickname,created_at').eq('id', S.user.id).single());
  };
  // 가입 때 자동으로 붙는 닉네임 — 옛 형식(user_ + 15자리)과 새 형식(한글 형용사+명사+숫자 3자리, 예: 말랑한탕후루042)
  S.isOldDefaultNick = (n) => /^user_[0-9a-f]{15}$/.test(n || '');
  // DB random_nickname()(backend/supabase/community.sql) 과 같은 단어 목록 — 한쪽을 바꾸면 다른 쪽도 같이(형용사+명사+숫자 3자리, 드물게 6자리) — 직접 정한 '홍길동123' 같은 이름은 자동으로 보지 않는다
  const NICK_ADJ = '말랑한|바삭한|달콤한|상큼한|쫀득한|포근한|반짝이는|느긋한|용감한|수줍은|명랑한|엉뚱한|다정한|씩씩한|졸린|배고픈|신나는|조용한|똑똑한|귀여운|힙한|부지런한|산뜻한|따끈한|시원한|새콤한|고소한|몽글한|폭신한|당당한|차분한|궁금한';
  const NICK_NOUN = '탕후루|마카롱|크로플|붕어빵|떡볶이|호떡|소금빵|베이글|젤리|푸딩|약과|쿠키|라떼|판다|수달|고양이|강아지|햄스터|펭귄|다람쥐|오리|여우|너구리|고래|토끼|부엉이|알파카|카피바라|두더지|미어캣|호랑이|코알라';
  const AUTO_NICK = new RegExp('^(?:' + NICK_ADJ + ')(?:' + NICK_NOUN + ')(?:[0-9]{3}|[0-9]{6})$');
  S.isDefaultNick = (n) => S.isOldDefaultNick(n) || AUTO_NICK.test(n || '');
  // 닉네임 정하기 링크: 저장하고 나면 지금 보던 자리(anchor)로 돌아올 수 있게 next 를 붙인다
  S.nickHref = (anchor) => '/me.html?next=' + encodeURIComponent(S.here() + (anchor ? '#' + anchor : '')) + '#nick';
  // 폼 아래 '어떤 이름으로 남는지' 줄. 바꾸러 갔다가 저장하면 이 자리(anchor)로 돌아올 수 있게 한다
  S.paintAs = (el, nickname, verb, anchor) => {
    if (!el) return;
    el.innerHTML = `<b>${H.esc(nickname)}</b> 이름으로 ${verb} · <a href="${H.esc(S.nickHref(anchor))}">닉네임 바꾸기</a>`;
    el.hidden = false;
  };
  S.updateNickname = async (nickname) => {
    const c = await S.ready();
    must(await c.from('profiles').update({ nickname }).eq('id', uid()).select('id').single());   // 바뀐 행이 없으면 오류
  };
  // 계정은 지워졌으니 로그아웃 요청이 실패해도 이 브라우저의 세션은 반드시 지운다
  S.deleteAccount = async () => {
    const c = await S.ready(); must(await c.rpc('delete_my_account'));
    try { await c.auth.signOut({ scope: 'local' }); } catch (e) {}
    try { global.localStorage.removeItem(TOKEN_KEY); } catch (e) {}
    S.user = null;
  };

  /* ---------- 확인창(브라우저 기본 confirm 대신 사이트 디자인) ---------- */
  // S.ask({ title, body, ok, danger }) → Promise<boolean>. Esc·바깥 누르기·취소는 false
  S.ask = ({ title, body, ok = '확인', danger = false }) => new Promise((resolve) => {
    const back = document.activeElement;
    const d = document.createElement('dialog');
    d.className = 'ask'; d.setAttribute('aria-labelledby', 'ask-t'); d.setAttribute('aria-describedby', 'ask-b');
    d.innerHTML = `<h2 id="ask-t">${H.esc(title)}</h2><p id="ask-b">${H.esc(body)}</p>
      <div class="ask-row"><button class="btn" type="button" value="no">취소</button>
      <button class="btn ${danger ? 'danger' : 'accent'}" type="button" value="yes">${H.esc(ok)}</button></div>`;
    let done = false;
    const finish = (v) => {   // close 이벤트에 기대지 않고 바로 정리(백그라운드 탭에선 늦게 오기도 한다)
      if (done) return; done = true;
      if (d.open) d.close();
      d.remove(); if (back && back.focus) back.focus(); resolve(v);
    };
    d.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) return finish(b.value === 'yes');
      const r = d.getBoundingClientRect();   // 카드 바깥(배경)을 누른 경우만 닫는다(안쪽 여백 클릭은 무시)
      if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) finish(false);
    });
    d.addEventListener('cancel', (e) => { e.preventDefault(); finish(false); });   // Esc
    d.addEventListener('close', () => finish(false));
    document.body.appendChild(d); d.showModal();
    d.querySelector('button[value="no"]').focus();   // 되돌릴 수 없는 일이라 기본 초점은 취소
  });

  /* ---------- 공개 집계(좋아요·댓글·조회) — SDK 없이 공개 키로 ---------- */
  S.stats = async (ids) => {
    const key = cfg.anonKey;
    const r = await fetch(cfg.url + '/rest/v1/rpc/trend_stats', {
      method: 'POST',
      headers: key.indexOf('sb_') === 0 ? { apikey: key, 'Content-Type': 'application/json' }
        : { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids })
    });
    if (!r.ok) throw new Error('stats ' + r.status);
    const out = {};
    (await r.json()).forEach((row) => { out[row.trend_id] = row; });
    return out;
  };

  /* ---------- 좋아요·댓글·신고 ---------- */
  S.likedByMe = async (trendId) => {
    const c = await S.ready(); if (!S.user) return false;
    return !!must(await c.from('likes').select('trend_id').eq('trend_id', trendId).eq('user_id', uid()).maybeSingle());
  };
  S.setLike = async (trendId, on) => {
    const c = await S.ready();
    if (on) must(await c.from('likes').insert({ trend_id: trendId }));
    else must(await c.from('likes').delete().eq('trend_id', trendId).eq('user_id', uid()));
  };
  S.listComments = async (trendId) => must(await (await S.ready()).from('comments')
    .select('id,parent_id,body,created_at,user_id,is_hidden,profiles!comments_user_id_fkey(nickname)')
    .eq('trend_id', trendId).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(100));
  S.addComment = async (trendId, body, parentId) => must(await (await S.ready()).from('comments').insert(parentId ? { trend_id: trendId, body, parent_id: parentId } : { trend_id: trendId, body }));
  S.removeComment = async (id) => must(await (await S.ready()).from('comments').delete().eq('id', id));
  S.reportComment = async (id) => must(await (await S.ready()).from('comment_reports').insert({ comment_id: id }));
  // 화면에 보이는 댓글 것만 묻는다(내 신고 기록 전체를 받지 않음)
  S.myReports = async (ids) => {
    const c = await S.ready(); if (!S.user || !ids.length) return new Set();
    return new Set(must(await c.from('comment_reports').select('comment_id').eq('user_id', uid()).in('comment_id', ids)).map((r) => r.comment_id));
  };

  /* ---------- 분석 요청 게시판(request.html) ---------- */
  S.REQ_PAGE = 30;
  S.listRequests = async (page = 0) => must(await (await S.ready()).from('requests')
    .select('id,user_id,kind,title,link,note,status,trend_id,answer,is_hidden,created_at,profiles!requests_user_id_fkey(nickname)')
    .order('created_at', { ascending: false }).order('id', { ascending: false })
    .range(page * S.REQ_PAGE, page * S.REQ_PAGE + S.REQ_PAGE));   // 한 개 더 받아 '더 보기' 여부를 안다
  S.addRequest = async (r) => must(await (await S.ready()).from('requests').insert(r));
  S.removeRequest = async (id) => must(await (await S.ready()).from('requests').delete().eq('id', id));
  S.fmtTime = (iso) => fmtTime(iso);

  /* ---------- 내 활동(me.html) — RLS 로 본인 행만(숨겨진 내 댓글·요청 포함) ---------- */
  S.MY_PAGE = 20;
  const mine = (q, page) => q.eq('user_id', uid()).order('created_at', { ascending: false })
    .range(page * S.MY_PAGE, page * S.MY_PAGE + S.MY_PAGE);   // 한 개 더 받아 '더 보기' 여부를 안다
  S.myLikes = async (page = 0) => must(await mine((await S.ready()).from('likes').select('trend_id,created_at'), page));
  S.myComments = async (page = 0) => must(await mine((await S.ready()).from('comments').select('id,trend_id,body,is_hidden,created_at'), page).order('id', { ascending: false }));
  S.myRequests = async (page = 0) => must(await mine((await S.ready()).from('requests').select('id,user_id,kind,title,link,note,status,trend_id,answer,is_hidden,created_at'), page).order('id', { ascending: false }));
  // 알림(답글·분석 요청 상태) — 행은 DB 트리거만 만든다. 읽음 표시와 삭제만 본인이
  S.myNotifications = async (page = 0) => must(await mine((await S.ready()).from('notifications')
    .select('id,kind,trend_id,comment_id,request_id,status,read_at,created_at,actor:profiles!notifications_actor_id_fkey(nickname),reply:comments(body),req:requests(title,answer)'), page)
    .order('id', { ascending: false }));
  S.unreadCount = async () => {
    const r = await (await S.ready()).from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid()).is('read_at', null);
    if (r.error) throw r.error; return r.count || 0;
  };
  S.markAllRead = async () => {
    must(await (await S.ready()).from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', uid()).is('read_at', null));
    S.setUnread(0);
  };
  // 헤더 아이콘의 새 알림 점 — 페이지마다 묻지 않게 탭 세션에 1분 담아 둔다
  const UNREAD_KEY = 'hkUnread';
  S.setUnread = (n, keep = true) => {
    try { if (keep) global.sessionStorage.setItem(UNREAD_KEY, JSON.stringify({ n, at: Date.now() })); else global.sessionStorage.removeItem(UNREAD_KEY); } catch (e) {}
    document.querySelectorAll('.mast-account,.mast-me').forEach((el) => {
      el.classList.toggle('has-new', n > 0);
      const base = el.dataset.label || el.getAttribute('aria-label') || '내 정보';
      el.dataset.label = base;
      const label = n > 0 ? `${base} · 새 알림 ${n}개` : base;
      el.setAttribute('aria-label', label); el.title = label;
      if (n > 0) el.href = '/me.html#alerts'; else if (/#alerts$/.test(el.getAttribute('href') || '')) el.href = '/me.html';
    });
  };
  const paintUnread = () => {
    let c = null;
    try { c = JSON.parse(global.sessionStorage.getItem(UNREAD_KEY) || 'null'); } catch (e) {}
    if (c && Date.now() - c.at < 60000) { S.setUnread(c.n); return; }
    const run = () => S.ready().then(() => (S.user ? S.unreadCount() : 0)).then(S.setUnread, () => {});
    if (global.requestIdleCallback) global.requestIdleCallback(run, { timeout: 3000 }); else setTimeout(run, 1200);
  };
  // 탭 숫자와 요청 상태 요약
  S.myCounts = async () => {
    const c = await S.ready(), me = uid();
    const n = async (t) => { const r = await c.from(t).select('*', { count: 'exact', head: true }).eq('user_id', me); if (r.error) throw r.error; return r.count || 0; };
    const [likes, comments, st] = await Promise.all([n('likes'), n('comments'), c.from('requests').select('status').eq('user_id', me)]);
    const status = { open: 0, picked: 0, done: 0, declined: 0 };
    must(st).forEach((r) => { if (r.status in status) status[r.status] += 1; });
    return { likes, comments, requests: st.data.length, status };
  };

  /* ---------- 화면: 헤더의 로그인/내 정보 링크 ---------- */
  S.mountMast = () => {
    if (!S.enabled) return;
    const box = H.q('.mast-actions'); if (!box) return;
    let a = box.querySelector('[data-account]');
    if (!a) { a = document.createElement('a'); a.className = 'mast-account'; a.setAttribute('data-account', ''); box.prepend(a); }
    const inn = S.client ? !!S.user : S.hasSession();
    if (inn && !S.client && staleSession()) S.ready().then(S.mountMast, () => {});
    const label = inn ? '내 정보' : '로그인 · 회원가입';
    a.href = inn ? '/me.html' : S.loginHref();
    // 넓은 화면은 아이콘만 보인다(글자는 서랍 메뉴 한 줄에서만). 이름은 aria-label·title 로
    a.innerHTML = `<span class="nav-icon icon-user" aria-hidden="true"></span><span class="mast-account-t">${label}</span>`;
    a.setAttribute('aria-label', label); a.title = label;
    // 로그인했으면 옆에 로그아웃 아이콘 버튼
    const outBtn = (cls) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.setAttribute('data-logout', '');
      b.setAttribute('aria-label', '로그아웃'); b.title = '로그아웃';
      b.innerHTML = '<span class="nav-icon icon-log-out" aria-hidden="true"></span>';
      b.addEventListener('click', S.logoutHere);
      return b;
    };
    let o = box.querySelector('.mast-logout');
    if (inn && !o) a.after(outBtn('mast-logout')); else if (!inn && o) o.remove();
    const here = location.pathname.split('/').pop();
    // 링크가 가리키는 페이지에 지금 있을 때만 현재 위치로 표시(로그인 상태로 login.html 에 있으면 '내 정보'는 현재 페이지가 아님)
    if (here === (inn ? 'me.html' : 'login.html')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    // 좁은 화면(≤1024): 서랍을 열지 않아도 닿게 상단 바에 아이콘 버튼 — 왼쪽부터 내 정보·로그아웃·다크모드·햄버거
    const bar = H.q('.mast > .wrap'), tg = bar && bar.querySelector('.nav-toggle');
    if (tg) {
      let m = bar.querySelector('.mast-me');
      if (!m) { m = document.createElement('a'); m.className = 'mast-me'; m.innerHTML = '<span class="nav-icon icon-user" aria-hidden="true"></span>'; (bar.querySelector('.mast-theme') || tg).before(m); }
      m.href = a.href; m.setAttribute('aria-label', label); m.title = label;
      if (a.hasAttribute('aria-current')) m.setAttribute('aria-current', 'page'); else m.removeAttribute('aria-current');
      let mo = bar.querySelector('.mast-out');
      if (inn && !mo) m.after(outBtn('mast-out')); else if (!inn && mo) mo.remove();
    }
    a.removeAttribute('data-label'); const mm = bar && bar.querySelector('.mast-me'); if (mm) mm.removeAttribute('data-label');
    if (inn) paintUnread(); else S.setUnread(0, false);
    // 주 메뉴에 '분석 요청'(커뮤니티를 켰을 때만) — '작동 방식' 앞에
    const nav = H.q('#mastNav');
    if (nav && !nav.querySelector('[data-req]')) {
      const r = document.createElement('a');
      r.href = 'request.html'; r.title = '분석 요청'; r.setAttribute('aria-label', '분석 요청'); r.setAttribute('data-req', '');
      r.innerHTML = '<span class="nav-icon icon-message-square" aria-hidden="true"></span><span class="nav-label">분석 요청</span>';
      if (here === 'request.html') { r.classList.add('is-active'); r.setAttribute('aria-current', 'page'); }
      nav.insertBefore(r, nav.querySelector('a[href="about.html"]'));
    }
  };

  /* ---------- 화면: 상세 페이지(좋아요·조회수·댓글) ---------- */
  const fmtTime = (iso) => {
    const d = new Date(iso), diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return '방금';
    if (diff < 3600) return Math.floor(diff / 60) + '분 전';
    if (diff < 86400) return Math.floor(diff / 3600) + '시간 전';
    if (diff < 86400 * 7) return Math.floor(diff / 86400) + '일 전';
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  };
  const fmtN = (n) => (n >= 10000 ? (n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + '만' : String(n));

  // 좋아요 버튼·조회수 자리·댓글 칸의 HTML(상세 페이지 템플릿이 끼워 넣는다)
  S.likeButtonHTML = (icon) => S.enabled
    ? `<button class="detail-action like-btn" id="likeBtn" type="button" aria-pressed="false">${icon}<span>좋아요</span><span class="like-n"></span></button>` : '';
  S.viewsHTML = () => (S.enabled ? '<span class="d-views" id="dViews" hidden></span>' : '');
  S.commentsHTML = (icon) => S.enabled ? `<section class="comments" id="comments" aria-labelledby="comments-h">
      <h2 class="detail-section-title" id="comments-h">${icon} 댓글 <span class="source-count cmt-n"></span></h2>
      <p class="cmt-rule">광고·비방·개인정보가 담긴 댓글은 신고 3건이면 자동으로 가려져요.</p>
      <div class="cmt-form-slot"></div><ul class="cmt-list" aria-live="polite"></ul></section>` : '';

  S.mountDetail = async (trendId) => {
    if (!S.enabled) return;
    const btn = H.q('#likeBtn'), views = H.q('#dViews'), sec = H.q('#comments');
    let st = { count: 0, mine: false };
    const paint = () => {
      if (!btn) return;
      btn.setAttribute('aria-pressed', st.mine ? 'true' : 'false');
      btn.classList.toggle('is-on', st.mine);
      btn.querySelector('.like-n').textContent = st.count ? fmtN(st.count) : '';
    };
    // 1) 공개 집계(SDK 없이 먼저)
    S.stats([trendId]).then((m) => {
      const s = m[trendId]; if (!s) return;
      st.count = s.likes; paint();
      if (views && s.views) { views.textContent = `조회 ${fmtN(s.views)}`; views.hidden = false; }
    }, () => {});
    // 2) 좋아요
    let busy = false;
    if (btn) btn.addEventListener('click', async () => {
      if (busy) return;
      try { await S.ready(); } catch (e) { H.toast(S.msg(e)); return; }
      if (!S.user) { location.href = S.loginHref('like'); return; }
      busy = true;
      const prev = { ...st };
      st = { mine: !st.mine, count: Math.max(0, st.count + (st.mine ? -1 : 1)) }; paint();
      try { await S.setLike(trendId, st.mine); }
      catch (e) { st = prev; paint(); H.toast(S.msg(e)); }
      busy = false;
    });
    // 3) 로그인 상태가 필요한 것(내 좋아요·댓글)
    if (sec) sec.querySelector('.cmt-list').innerHTML = '<li class="cmt-empty">댓글을 불러오는 중이에요…</li>';
    try { await S.ready(); } catch (e) {
      if (sec) sec.querySelector('.cmt-list').innerHTML = `<li class="cmt-empty">${H.esc(S.msg(e))}</li>`;
      return;
    }
    if (S.user) S.likedByMe(trendId).then(async (on) => {
      st.mine = on; paint();
      // 좋아요를 누르려다 로그인하고 돌아온 경우(#like): 그 자리로 가서 좋아요를 마저 누른다
      if (location.hash !== '#like' || !btn) return;
      history.replaceState(null, '', location.pathname + location.search);
      btn.scrollIntoView({ block: 'center' });
      if (!on) {
        busy = true;
        try { await S.setLike(trendId, true); st = { mine: true, count: st.count + 1 }; }
        catch (e) { if (String(e.code) !== '23505') { busy = false; H.toast(S.msg(e)); return; } st.mine = true; }   // 이미 눌러 둔 상태면 그대로
        busy = false; paint();
      }
      H.toast('좋아요를 눌렀어요');
    }, () => {});
    if (sec) mountComments(sec, trendId);
  };

  async function mountComments(sec, trendId) {
    const form = sec.querySelector('.cmt-form-slot'), list = sec.querySelector('.cmt-list'), count = sec.querySelector('.cmt-n');

    const drawForm = () => {
      if (!S.user) {
        // 비로그인: 입력란처럼 보이는 링크 — 누르면 로그인 후 이 댓글 자리로 돌아온다
        form.innerHTML = `<a class="cmt-gate" href="${H.esc(S.loginHref('comments'))}">
            <span class="cmt-gate-ph">직접 가 봤거나 써 봤다면 한마디 남겨 주세요</span>
            <span class="cmt-gate-cta">로그인하고 댓글 쓰기</span></a>`;
        return;
      }
      form.innerHTML = `<form class="cmt-form" novalidate>
          <label class="sr-only" for="cmt-body">댓글</label>
          <textarea id="cmt-body" name="body" rows="3" maxlength="500" placeholder="직접 가 봤거나 써 봤다면 한마디 남겨 주세요" required></textarea>
          <div class="cmt-form-row"><span class="cmt-count">0 / 500</span>
            <button class="btn accent" type="submit">등록</button></div>
          <p class="cmt-err" role="alert"></p>
          <p class="cmt-as" hidden></p>
        </form>`;
      // 어떤 이름으로 남는지 보여 준다(처음엔 자동으로 붙은 한글 닉네임)
      S.myProfile().then((p) => { if (p) S.paintAs(form.querySelector('.cmt-as'), p.nickname, '남겨요', 'comments'); }, () => {});
      const f = form.querySelector('form'), ta = f.querySelector('textarea'), cnt = f.querySelector('.cmt-count'), err = f.querySelector('.cmt-err'), b = f.querySelector('button');
      ta.addEventListener('input', () => { cnt.textContent = `${ta.value.length} / 500`; err.textContent = ''; });
      f.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const body = ta.value.trim();
        if (!body) { err.textContent = '내용을 입력해 주세요.'; ta.focus(); return; }
        b.disabled = true;
        try { await S.addComment(trendId, body); ta.value = ''; cnt.textContent = '0 / 500'; await drawList(); H.toast('댓글을 남겼어요'); }
        catch (e) { err.textContent = S.msg(e); }
        b.disabled = false;
      });
    };

    const drawList = async () => {
      let rows, reported = new Set();
      try {
        rows = await S.listComments(trendId);
        reported = await S.myReports(rows.filter((r) => !r.is_hidden).map((r) => r.id)).catch(() => new Set());
      } catch (e) { list.innerHTML = `<li class="cmt-empty">${H.esc(S.msg(e))}</li>`; return; }
      // 답글(parent_id)은 원댓글 아래에 오래된 순으로. 원댓글이 안 보이면(가려짐·삭제) 답글도 그리지 않는다
      const tops = rows.filter((r) => !r.parent_id), kids = {};
      rows.filter((r) => r.parent_id).sort((x, y) => x.id - y.id).forEach((r) => { (kids[r.parent_id] = kids[r.parent_id] || []).push(r); });
      const shown = tops.reduce((n, r) => n + (r.is_hidden ? 0 : 1) + (kids[r.id] || []).filter((k) => !k.is_hidden).length, 0);
      count.textContent = shown ? `${shown}개` : '';
      if (!tops.length) { list.innerHTML = '<li class="cmt-empty">아직 댓글이 없어요. 첫 댓글을 남겨 주세요.</li>'; return; }
      const item = (r, isReply) => {
        const mine = S.user && r.user_id === S.user.id;
        const nick = (r.profiles && r.profiles.nickname) || '알 수 없음';
        const reply = !isReply && !r.is_hidden ? '<button class="cmt-act cmt-reply" type="button" aria-expanded="false">답글</button>' : '';
        const act = mine ? '<button class="cmt-act cmt-del" type="button">삭제</button>'
          : S.user ? (reported.has(r.id) ? '<span class="cmt-act is-done">신고함</span>' : '<button class="cmt-act cmt-report" type="button">신고</button>') : '';
        const sub = isReply ? '' : (kids[r.id] || []).map((k) => item(k, true)).join('');
        return `<li class="cmt${isReply ? ' cmt-re' : ''}${r.is_hidden ? ' is-hidden' : ''}" id="c-${Number(r.id)}" data-id="${r.id}"${isReply ? '' : ` data-replies="${(kids[r.id] || []).length}"`}>
          <div class="cmt-head"><b class="cmt-nick">${H.esc(nick)}</b><time datetime="${H.esc(r.created_at)}">${fmtTime(r.created_at)}</time><span class="cmt-acts">${reply}${act}</span></div>
          ${r.is_hidden ? '<p class="cmt-hidden-note">신고가 모여 다른 사람에게는 가려진 댓글이에요.</p>' : ''}
          <p class="cmt-body">${H.esc(r.body)}</p>${sub ? `<ul class="cmt-replies">${sub}</ul>` : ''}</li>`;
      };
      list.innerHTML = tops.map((r) => item(r, false)).join('');
      // 목록을 다시 그리면 누른 버튼이 사라지므로 초점을 옮긴다(신고: 그 댓글, 삭제: 댓글 제목)
      const refocus = (id) => {
        const el = (id && list.querySelector(`.cmt[data-id="${id}"]`)) || sec.querySelector('#comments-h');
        if (el) { el.tabIndex = -1; el.focus({ preventScroll: true }); }
      };
      // 답글: 원댓글 아래에 입력란을 펼친다(한 번에 하나). 비로그인은 로그인 뒤 댓글 자리로
      list.querySelectorAll('.cmt-reply').forEach((b) => b.addEventListener('click', () => {
        if (!S.user) { location.href = S.loginHref('comments'); return; }
        const li = b.closest('.cmt'), open = li.querySelector(':scope > .cmt-reform');
        list.querySelectorAll('.cmt-reform').forEach((f) => f.remove());
        list.querySelectorAll('.cmt-reply').forEach((x) => x.setAttribute('aria-expanded', 'false'));
        if (open) { b.focus(); return; }
        const id = Number(li.dataset.id), nick = li.querySelector('.cmt-nick').textContent;
        const f = document.createElement('form'); f.className = 'cmt-reform'; f.noValidate = true;
        f.innerHTML = `<label class="sr-only" for="re-${id}">${H.esc(nick)}님 댓글에 답글</label>
          <textarea id="re-${id}" rows="2" maxlength="500" placeholder="${H.esc(nick)}님에게 답글 남기기" required></textarea>
          <div class="cmt-form-row"><button class="btn cmt-recancel" type="button">취소</button><button class="btn accent" type="submit">답글 등록</button></div>
          <p class="cmt-err" role="alert"></p>`;
        li.querySelector(':scope > .cmt-body').after(f);
        b.setAttribute('aria-expanded', 'true');
        const ta = f.querySelector('textarea'), err = f.querySelector('.cmt-err'), sb = f.querySelector('[type=submit]');
        ta.focus();
        ta.addEventListener('input', () => { err.textContent = ''; });
        f.querySelector('.cmt-recancel').addEventListener('click', () => { f.remove(); b.setAttribute('aria-expanded', 'false'); b.focus(); });
        f.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const body = ta.value.trim();
          if (!body) { err.textContent = '내용을 입력해 주세요.'; ta.focus(); return; }
          sb.disabled = true;
          try { await S.addComment(trendId, body, id); await drawList(); refocus(id); H.toast('답글을 남겼어요'); }
          catch (e) { err.textContent = S.msg(e); sb.disabled = false; }
        });
      }));
      list.querySelectorAll('.cmt-del').forEach((b) => b.addEventListener('click', async () => {
        const n = Number(b.closest('.cmt').dataset.replies || 0);
        if (!await S.ask({ title: '댓글을 삭제할까요?', body: n ? `달린 답글 ${n}개도 함께 지워지고, 되돌릴 수 없어요.` : '삭제한 댓글은 되돌릴 수 없어요.', ok: '삭제', danger: true })) return;
        b.disabled = true;
        try { await S.removeComment(Number(b.closest('.cmt').dataset.id)); await drawList(); refocus(); H.toast('댓글을 삭제했어요'); }
        catch (e) { b.disabled = false; H.toast(S.msg(e)); }
      }));
      list.querySelectorAll('.cmt-report').forEach((b) => b.addEventListener('click', async () => {
        if (!await S.ask({ title: '이 댓글을 신고할까요?', body: '광고·비방·개인정보 노출 같은 경우에 써 주세요. 신고가 3건 모이면 자동으로 가려져요.', ok: '신고' })) return;
        b.disabled = true;
        const id = Number(b.closest('.cmt').dataset.id);
        try { await S.reportComment(id); await drawList(); refocus(id); H.toast('신고를 접수했어요'); }
        catch (e) { b.disabled = false; H.toast(S.msg(e)); }
      }));
    };

    drawForm();
    await drawList();
    // 로그인하고 돌아온 경우(#comments): 댓글 자리로 이동하고 입력란에 커서
    if (location.hash === '#comments') {
      sec.scrollIntoView({ block: 'start' });
      const ta = sec.querySelector('textarea'); if (ta) ta.focus({ preventScroll: true });
    }
    // 내 정보에서 댓글을 눌러 온 경우(#c-<id>): 그 댓글로 이동만 한다(입력란에 커서를 두지 않아 키보드가 안 뜬다)
    const m = /^#c-(\d+)$/.exec(location.hash);
    const el = m && list.querySelector('#c-' + m[1]);
    if (el) { el.tabIndex = -1; el.classList.add('is-target'); el.scrollIntoView({ block: 'start' }); el.focus({ preventScroll: true }); }
  }

  // 다른 페이지에서 넘겨 둔 한 번짜리 알림(로그인·로그아웃·탈퇴 뒤 도착한 페이지에서 보여 준다)
  S.flash = (msg) => { try { global.sessionStorage.setItem('hkFlash', msg); } catch (e) {} };
  try {
    const f = global.sessionStorage.getItem('hkFlash');
    if (f) { global.sessionStorage.removeItem('hkFlash'); H.toast(f); }
  } catch (e) {}

  // 헤더는 페이지 스크립트의 H.boot()가 그린다 — 그 뒤에 링크를 붙인다(SDK 없이 저장된 세션으로)
  if (S.enabled) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', S.mountMast);
    else S.mountMast();
  }
})(window);
