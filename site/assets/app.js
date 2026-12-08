/* ============================================================
   한끗 — 공개 콘텐츠 + 화면 헬퍼 (데이터는 data/trends.js 에서 로드)
   로그인·계정·개인 저장 없이 콘텐츠 읽기와 공유를 제공한다.
   ▶ 신선도: 항상 '오늘'(브라우저 new Date) 대비 analyzedAt 으로 계산해 라이브 표시.
   ============================================================ */
(function (global) {
  'use strict';

  /* ---------- 트렌드 데이터 (data/trends.js) ---------- */
  const _DATA = global.HANGEUT_DATA || { generatedAt:null, trends:[] };
  const TRENDS = _DATA.trends || [];

  /* ---------- 저수준 storage ---------- */
  const LS = global.localStorage;

  /* ---------- 헬퍼 ---------- */
  const H = {};
  H.TRENDS = TRENDS;
  H.generatedAt = _DATA.generatedAt;
  H.trend = (id)=> TRENDS.find(t=>t.id===id) || null;
  H.q  = (s,r)=> (r||document).querySelector(s);
  H.qa = (s,r)=> [...(r||document).querySelectorAll(s)];
  H.esc = (s)=> String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  H.bandTxt = (v)=> v<=20?'낮음':v<=40?'약간':v<=60?'보통':v<=80?'높음':'매우 높음';
  H.fmtDate = (ts)=>{ const d=new Date(ts); const p=n=>String(n).padStart(2,'0'); return `${d.getFullYear()}.${p(d.getMonth()+1)}.${p(d.getDate())}`; };
  // 정적 상세 페이지(trend/<id>.html)는 주소에 ?id= 가 없어서 HG_TREND_ID 로 항목을 알려 준다
  H.param = (k)=> (k==='id' && global.HG_TREND_ID) || new URLSearchParams(global.location.search).get(k);
  H.trunc = (s, n=88)=> {
    s = String(s || '').trim().replace(/\s+/g, ' ');
    return s.length > n ? `${s.slice(0, n - 1)}…` : s;
  };
  H.summary = (t, n=88)=> H.trunc((t && (t.excerpt || t.def || t.stageMsg || t.verdict || t.pull)) || '', n);

  /* ---------- 오늘 / 신선도 (라이브) ---------- */
  H.todayStr = ()=>{ const d=new Date(); const p=x=>String(x).padStart(2,'0'); return `${d.getFullYear()}.${p(d.getMonth()+1)}.${p(d.getDate())}`; };
  H.fmtISO = (iso)=> iso ? String(iso).replace(/-/g,'.') : '';
  H.daysSince = (iso)=>{ if(!iso) return null; const a=new Date(iso+'T00:00:00'); const b=new Date(); if(isNaN(a)) return null; a.setHours(0,0,0,0); b.setHours(0,0,0,0); return Math.round((b-a)/86400000); };
  H.freshness = (iso)=>{ const n=H.daysSince(iso);
    if(n==null) return {n:null,text:'',cls:'ok'};
    if(n<=0)   return {n,text:'오늘 분석',cls:'fresh'};
    if(n<=3)   return {n,text:`${n}일 전`,cls:'fresh'};
    if(n<14)   return {n,text:`${n}일 전`,cls:'ok'};
    return {n,text:`${n}일 전 · 갱신 필요`,cls:'stale'};
  };
  H.freshChip = (iso)=>{ const f=H.freshness(iso); return f.text ? `<span class="fresh-chip ${f.cls}">${f.text}</span>` : ''; };
  // 데이터 묶음 신선도(홈 발행라인용)
  H.feedFreshness = ()=> H.freshness(H.generatedAt);

  /* ---------- UI helpers ---------- */
  // 커버 썸네일용 대표 이미지: 영상 트렌드는 유튜브 썸네일, 아니면 첫 대표 이미지
  H.coverImg = (t)=>{
    if(t && t.video && t.video.youtube) return `https://i.ytimg.com/vi/${t.video.youtube}/hqdefault.jpg`;
    const im = t && t.images && t.images[0];
    return im ? (typeof im==='string'?im:im.u) : '';
  };
  H.COVER_DEFAULTS = {'맛집':'food','디저트':'dessert','카페·핫플':'cafe','신조어':'words','노래·챌린지':'music','패션':'fashion','AI 프롬프트':'ai'};
  H.coverDefault = (t)=>`assets/defaults/${H.COVER_DEFAULTS[t && t.cat]||'general'}.svg`;
  H.coverHTML = (t, opts={})=>{
    const img = H.coverImg(t), fallback = H.coverDefault(t);
    const tag = opts.inline ? 'span' : 'div';
    return `<${tag} class="cover ${H.esc(t.coverCat||'')} ${opts.tall?'tall':''} has-img ${img?'':'is-editorial-cover'}">
      <img class="c-bg" src="${H.esc(img||fallback)}" alt="" width="640" height="480" loading="${opts.tall?'eager':'lazy'}" referrerpolicy="no-referrer" onload="if(this.naturalWidth<40&&this.onerror)this.onerror()" onerror="this.onerror=null;this.src='${fallback}';this.parentNode.classList.add('is-editorial-cover')">
      <span class="cover-credit">${H.esc(t.cat||'한끗')} · 기본 이미지</span>
    </${tag}>`;
  };
  // 상세 페이지 링크 (모든 페이지가 frontend/ 루트에 있어 상대경로로 동작)
  // 상세 대표 주소 = 정적 페이지(검색엔진이 JS 없이도 본문을 읽음, backend/scripts/build-static-pages.mjs 생성).
  // 파일이 없으면 vercel.json rewrite 가 trend-redirect.html 로 보내 trend.html?id= 로 넘긴다.
  H.detailHref = (id)=> `trend/${encodeURIComponent(id)}.html`;
  // 앱형 피드 행 (홈·목록 공용): 말머리(분류)·제목·요약·메타 + 오른쪽 작은 썸네일.
  // 신뢰분석은 판단 라벨과 두 점수를 이름+숫자로(색만으로 구분하지 않음), 트렌드는 유행 단계를 보여준다.
  H.feedRowHTML = (t)=>{
    const ad = t.type==='신뢰분석';
    const score = (v)=> Math.max(0, Math.min(100, Number(v)||0));
    // 올해 분석이면 월.일만(11.27), 지난해면 연도까지
    const ymd = t.analyzedAt ? H.fmtISO(t.analyzedAt) : '';
    const date = ymd ? `<span class="fr-date">분석 ${H.esc(ymd.slice(0,4)===String(new Date().getFullYear()) ? ymd.slice(5) : ymd)}</span>` : '';
    // 최근 이틀 안에 분석한 항목 — 'NEW'(한 번 반짝이고 가만히 있는다)
    const fresh = t.analyzedAt && H.generatedAt && (Date.parse(H.generatedAt) - Date.parse(t.analyzedAt)) <= 86400000*1.5;
    const meta = ad
      ? `<span class="fr-label ${H.esc(t.labelCls||'mid')}">${H.esc(t.label||'')}</span>`
      : `<span class="fr-stage">${H.esc(t.stage||'')}</span>`;
    // 점수는 눈여겨볼 구간일 때만 색을 입힌다(목록 필터 구간과 같은 기준): 광고 의심 50+ 빨강, 후기 신뢰 60+ 초록·40 미만 빨강
    const a = score(t.ad), tr = score(t.trust);
    const foot = ad
      ? `<span class="fr-score sc-ad${a>=50?' hi':''}" style="--v:${a}"><span class="sc-k">광고 의심</span><b>${a}</b></span><span class="fr-score sc-tr${tr>=60?' ok':tr<40?' hi':''}" style="--v:${tr}"><span class="sc-k">후기 신뢰</span><b>${tr}</b></span>${date}`
      : `${date}${t.pureKorean?`<span class="fr-kr">우리말 · ${H.esc(t.pureKorean.split('(')[0].trim())}</span>`:''}${t.prompt?'<span>프롬프트 포함</span>':''}`;
    return `
    <a class="feed-row" href="${H.detailHref(t.id)}">
      <span class="fr-body">
        <span class="fr-meta"><span class="fr-cat"${H.ccAttr(t.cat)}>${H.esc(t.cat||'')}</span>${meta}${fresh?'<span class="fr-new">NEW</span>':''}${(()=>{ const m = H.moodFor(t); return H.emoImg(m.key, 30, 'fr-emo', m.tip); })()}</span>
        <span class="fr-title">${H.esc(t.title)}</span>
        ${H.summary(t)?`<span class="fr-desc">${H.esc(H.summary(t, 110))}</span>`:''}
        <span class="fr-foot">${foot}</span>
      </span>
      <span class="fr-thumb" aria-hidden="true">${H.coverHTML(t,{inline:true})}</span>
    </a>`;
  };
  // 순번 목록 행 (홈 '지금 뜨는 한끗') — n: 1부터 시작하는 표시 순번(최신 분석순이며 인기 순위가 아님)
  H.rankRowHTML = (t, n)=>`
    <a class="rank-row" href="${H.detailHref(t.id)}"${H.ccAttr(t.cat)}>
      <span class="rk-no">${n}</span>
      <span class="rk-body"><span class="rk-title">${H.esc(t.title)}</span><span class="rk-sub">${H.esc(t.cat||'')}${t.analyzedAt?` · 분석 ${H.esc(H.fmtISO(t.analyzedAt).slice(5))}`:''}</span></span>
      <span class="rk-stage${/피크/.test(t.stage||'')?' peak':''}">${H.esc(t.stage||'')}</span>
    </a>`;
  H.toast = (msg)=>{
    let el=H.q('.toast'); if(!el){ el=document.createElement('div'); el.className='toast'; document.body.appendChild(el); }
    el.textContent=msg; el.classList.add('show');
    clearTimeout(H._tt); H._tt=setTimeout(()=>el.classList.remove('show'),1900);
  };

  /* ---------- SEO: 페이지별 title·description·canonical·OG·JSON-LD (CSR 페이지용) ---------- */
  H.SITE_URL = 'https://az2mz.vercel.app';
  H.OG_IMAGE = H.SITE_URL + '/og.png';
  H.absUrl = (path)=> /^https?:\/\//.test(path||'') ? path : `${H.SITE_URL}/${String(path||'').replace(/^\/+/, '')}`;
  H.seo = (o)=>{
    const head = document.head;
    const meta = (attr, key, value)=>{
      if(value==null) return;
      let el = head.querySelector(`meta[${attr}="${key}"]`);
      if(!el){ el = document.createElement('meta'); el.setAttribute(attr, key); head.appendChild(el); }
      el.setAttribute('content', value);
    };
    const url = o.path!=null ? H.absUrl(o.path) : null;
    const image = o.image ? H.absUrl(o.image) : null;
    if(o.title){ document.title = o.title; meta('property','og:title',o.title); meta('name','twitter:title',o.title); }
    if(o.description){ const d = H.trunc(o.description, 155); meta('name','description',d); meta('property','og:description',d); meta('name','twitter:description',d); }
    if(url){
      let link = head.querySelector('link[rel="canonical"]');
      if(!link){ link = document.createElement('link'); link.rel = 'canonical'; head.appendChild(link); }
      link.href = url; meta('property','og:url',url);
    }
    if(image){ meta('property','og:image',image); meta('name','twitter:image',image); }
    if(o.type) meta('property','og:type',o.type);
    if(o.noindex) meta('name','robots','noindex');
    if(o.jsonLd){
      let s = head.querySelector('script[data-seo-ld]');
      if(!s){ s = document.createElement('script'); s.type = 'application/ld+json'; s.setAttribute('data-seo-ld',''); head.appendChild(s); }
      s.textContent = JSON.stringify(o.jsonLd).replace(/</g, '\\u003c');
    }
  };

  /* ---------- 신조어 신선도: 한물간 단어는 사전 '최신'에서 빠지고 '지난 유행어'로 분류 ---------- */
  // 한물 조건: stage에 끝물/한물/지남 표시 OR analyzedAt이 14일+ 미갱신(재확인 안 된 옛 단어).
  H.SLANG_STALE_DAYS = 14;
  H.isFreshSlang = (t)=>{
    if(t.fresh===false) return false;                       // 사람이 '지남'으로 마킹
    if(/끝물|한물|지남|옛유행|outdated/.test(t.stage||'')) return false;
    const d = t.analyzedAt || t.collectedAt;
    if(d){ const days = (Date.now() - new Date(d+'T00:00:00').getTime())/864e5; if(days >= H.SLANG_STALE_DAYS) return false; }
    return true;
  };

  /* ---------- 공유 (네이티브 공유 시트 → 실패 시 링크 복사) ---------- */
  H.share = async (opts)=>{
    const data = { title: opts.title||'한끗', text: opts.text||'', url: opts.url||location.href };
    try{
      if(navigator.share){ await navigator.share(data); return 'shared'; }
    }catch(e){ if(e && e.name==='AbortError') return 'cancel'; }
    try{
      await navigator.clipboard.writeText((data.text?data.text+'\n':'')+data.url);
      H.toast && H.toast('링크를 복사했어요 — 붙여넣기 하세요');
      return 'copied';
    }catch(e){ H.toast && H.toast('공유를 지원하지 않는 환경이에요'); return 'fail'; }
  };

  /* ---------- 테마: 라이트 기본 + 토글 + localStorage 기억 ---------- */
  const THEME_KEY='hangeut.theme';
  H.theme = {
    get(){ try{ return LS.getItem(THEME_KEY)==='dark' ? 'dark' : 'light'; }catch(e){ return 'light'; } },
    apply(t){ if(global.document && document.documentElement){ document.documentElement.setAttribute('data-theme', t==='dark'?'dark':'light'); document.querySelectorAll('meta[name="theme-color"]').forEach(m=>{ m.content = t==='dark'?'#151a23':'#ffffff'; }); } },  // theme-color: 앱 테마(OS 무시)를 따름
    set(t){ t=(t==='dark')?'dark':'light'; try{ LS.setItem(THEME_KEY,t); }catch(e){} H.theme.apply(t); H.updateThemeBtn(t); },
    toggle(){ H.theme.set(H.theme.get()==='dark'?'light':'dark'); }
  };
  H.updateThemeBtn = (t)=>{
    if(!global.document) return;
    const dark=t==='dark', label=dark?'라이트 모드':'다크 모드';
    document.querySelectorAll('.theme-toggle,.mast-theme').forEach(b=>{
      b.innerHTML=`<span class="nav-icon icon-${dark?'sun':'moon'}" aria-hidden="true"></span><span class="nav-label">${label}</span>`;
      b.setAttribute('aria-label',label); b.title=label;
    });
  };
  H.theme.apply(H.theme.get());  // 로드 즉시 적용(테마 깜빡임 최소화)
  // 페이지 이동 애니메이션 방향·취소 처리는 <head> 의 assets/vt.js 가 맡는다(pagereveal 을 놓치지 않도록)

  /* ---------- masthead, injected into [data-mast] ---------- */
  H.NAV_CATEGORIES = [['맛집','utensils'],['디저트','cake-slice'],['카페·핫플','coffee'],['신조어','message-square'],['노래·챌린지','music'],['패션','shirt'],['AI 프롬프트','square-terminal']];
  // 가로 스크롤 칩 줄: 선택된 칩이 화면 밖이면 보이게 옮기고, 더 넘길 칩이 있으면 가장자리를 흐리게 표시
  H.chipRail = (el)=>{
    if(!el) return;
    const on = el.querySelector('.on');
    if(on){
      const er = el.getBoundingClientRect(), r = on.getBoundingClientRect();
      if(r.left < er.left || r.right > er.right) el.scrollLeft += (r.left - er.left) - (er.width - r.width)/2;
    }
    const upd = ()=>{
      el.classList.toggle('fade-l', el.scrollLeft > 4);
      el.classList.toggle('fade-r', el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };
    upd();
    if(!el._rail){ el._rail = true; el.addEventListener('scroll', upd, {passive:true}); global.addEventListener('resize', upd);
      // 웹폰트가 늦게 적용되면 칩 폭이 바뀌므로 한 번 더 맞춘다
      if(document.fonts && document.fonts.status!=='loaded') document.fonts.ready.then(()=>H.chipRail(el)); }
  };
  // 분야 색: 요소에 data-cc 를 붙이면 fun.css 의 --cc(글자)·--cc-soft(배경)·--cc-dot(점)이 정해진다
  H.CAT_KEY = {'맛집':'food','디저트':'dessert','카페·핫플':'cafe','신조어':'slang','노래·챌린지':'song','패션':'fashion','AI 프롬프트':'ai'};
  H.ccAttr = (cat)=>{ const k = H.CAT_KEY[H.normalizeCategory(cat)]; return k && cat ? ` data-cc="${k}"` : ''; };
  // 긴 제목은 쉼표·대시 자리에서 두 덩어리로 끊어 준다(모바일에서 두 줄, 글자 중간에서 끊기지 않게). 못 끊으면 그대로.
  H.titleHTML = (title)=>{
    const s = String(title||'');
    const m = s.length >= 18 && (s.match(/^(.{6,}?(?:[,，]|\s[—–-]))\s+(.{6,})$/) || s.match(/^(.{6,}?)\s+(\(.{4,}\)|［.{4,}］)$/));
    return m ? `<span class="tt-a">${H.esc(m[1])}</span> <span class="tt-b">${H.esc(m[2])}</span>` : H.esc(s);
  };
  // 캐릭터 '한끗'(아재와 MZ가 한 몸) — 포즈별 투명 WebP. 크기를 알아야 CLS 없이 자리를 잡는다.
  H.CHAR_SIZE = {hero:[587,640],head:[320,310],ajae:[406,520],mz:[428,520],search:[454,520],ok:[463,520],think:[437,520],warn:[451,520],cheer:[496,520],read:[468,520],run:[431,520],stamp:[434,520],point:[474,520],type:[453,520]};
  H.charImg = (pose, h, cls)=>{ const s = H.CHAR_SIZE[pose]||[1,1]; return `<img class="${cls||'char'}" src="assets/char/${pose}.webp" alt="" width="${Math.round(h*s[0]/s[1])}" height="${h}" loading="lazy" decoding="async">`; };
  // 게시물 한 건에 어울리는 포즈와 한마디: 광고 분석은 점수대로, 트렌드는 유행 단계대로(식으면 아재, 뜨면 MZ)
  H.charFor = (t)=>{
    if(t.type==='신뢰분석'){
      const ad = +t.ad, tr = +t.trust;
      if(ad>=60) return {pose:'warn', line:'광고 의심도가 높아요. 근거부터 확인해 봐요'};
      if(/보류/.test(t.label||'')) return {pose:'think', line:'판단을 보류했어요. 근거를 더 확인하는 중이에요'};
      if(ad<=30 && tr>=60) return {pose:'ok', line:'광고 흔적이 적고 후기도 믿을 만해요'};
      return {pose:'search', line:'근거를 함께 보고 판단해 주세요'};
    }
    const s = String(t.stage||'');
    if(/하락|끝물/.test(s)) return {pose:'ajae', line:'라떼는 한창이었는데… 요즘은 식는 중이에요'};
    if(/발견|상승/.test(s)) return {pose:'mz', line:'지금 막 뜨는 중이에요'};
    if(/피크/.test(s)) return {pose:'hero', line:'지금이 가장 뜨거워요'};
    return {pose:'hero', line:'자리 잡은 유행이에요'};
  };
  // 이모티콘: 게시물 성격에 따라 표정(e-*)과 분야 소품(p-*) 스티커를 붙인다. 모두 장식이라 alt 는 비우고 title 로만 뜻을 알린다.
  H.EMO_SIZE = {"e-laugh":[200,191],"e-shock":[200,191],"e-heart":[200,192],"e-think":[200,191],"e-shrug":[200,193],"e-wink":[200,192],"e-sleep":[200,193],"e-cry":[200,193],"e-angry":[199,200],"e-cool":[200,193],"e-star":[200,193],"e-smile":[200,194],"p-food":[188,220],"p-dessert":[182,220],"p-cafe":[189,220],"p-slang":[200,220],"p-music":[205,220],"p-fashion":[198,220],"p-ai":[189,220],"p-review":[212,220],"type":[453,520],"stamp":[434,520],"run":[431,520],"cheer":[496,520],"read":[468,520],"point":[474,520]};
  H.emoImg = (key, h, cls, tip)=>{ const s = H.EMO_SIZE[key]; return s ? `<img class="${cls||'emo'}" src="assets/char/${key}.webp" alt="" width="${Math.round(h*s[0]/s[1])}" height="${h}" loading="lazy" decoding="async"${tip?` title="${H.esc(tip)}"`:''}>` : ''; };
  H.PROP_OF = {'맛집':'food','디저트':'dessert','카페·핫플':'cafe','신조어':'slang','노래·챌린지':'music','패션':'fashion','AI 프롬프트':'ai'};
  H.propFor = (t)=>{ const k = H.PROP_OF[H.normalizeCategory(t.cat)]; return k ? 'p-'+k : (t.type==='신뢰분석' ? 'p-review' : ''); };
  // 표정: 광고 분석은 의심도·신뢰도대로, 트렌드는 유행 단계대로
  H.moodFor = (t)=>{
    if(t.type==='신뢰분석'){
      const ad = +t.ad, tr = +t.trust;
      if(ad>=70) return {key:'e-angry', tip:'광고 의심이 아주 높아요'};
      if(ad>=50) return {key:'e-shock', tip:'광고 의심이 높은 편이에요'};
      if(/보류/.test(t.label||'')) return {key:'e-think', tip:'판단을 보류했어요'};
      if(ad<=30 && tr>=60) return {key:'e-heart', tip:'광고 흔적이 적고 믿을 만해요'};
      if(tr<40) return {key:'e-cry', tip:'후기 신뢰가 낮아요'};
      return {key:'e-smile', tip:'무난한 편이에요'};
    }
    const s = String(t.stage||'');
    if(/끝물/.test(s)) return {key:'e-sleep', tip:'슬슬 식는 중이에요'};
    if(/하락/.test(s)) return {key:'e-cry', tip:'이미 한물갔어요'};
    if(/피크.*하락/.test(s)) return {key:'e-shrug', tip:'정점을 지나는 중이에요'};
    if(/상승.*피크/.test(s)) return {key:'e-wink', tip:'정점을 향해 가는 중이에요'};
    if(/피크/.test(s)) return {key:'e-laugh', tip:'지금이 가장 뜨거워요'};
    if(/상승/.test(s)) return {key:'e-cool', tip:'한창 뜨는 중이에요'};
    if(/발견/.test(s)) return {key:'e-star', tip:'막 발견된 유행이에요'};
    return {key:'e-smile', tip:'자리 잡은 유행이에요'};
  };
  // 상세 각 항목 제목 옆에 한끗이 포즈와 한마디로 붙는다(제목 문구로 항목을 찾아, 게시물 성격에 맞는 포즈를 고른다)
  H.decorateSections = (t)=>{
    const ad = t.type==='신뢰분석', adHigh = ad && +t.ad>=60, shops = (t.shops||[]).length;
    const rules = [
      [/지금 뜨는 영상/, 'cheer', '영상으로 보면 더 쉬워요'],
      [/사진 더 보기/, 'mz', '사진으로 분위기부터 확인!'],
      [/자세히 읽기/, 'read', adHigh ? '광고 문구가 없는지 같이 읽어요' : '핵심만 쏙 읽어 봐요'],
      [/어디서 사 먹지/, 'run', shops>1 ? `가게 ${shops}곳, 어디부터 갈까요?` : '여기로 가 보세요!'],
      [/이런 분께/, adHigh ? 'warn' : 'ok', adHigh ? '추천 전에 근거부터 확인해요' : '이런 분께 딱이에요'],
      [/참고 출처/, 'stamp', '눌러서 직접 확인해요'],
      [/함께 (보기|읽는)|비슷한|다른 (분석|말)|이어서/, 'point', '이어서 보면 좋아요'],
      [/이런 뜻이에요/, 'ajae', '아재도 알아듣게 풀어 줄게요'],
      [/대화에서는/, 'mz', '요즘엔 이렇게 써요'],
      [/이럴 때/, 'ok', '이럴 때 쓰면 딱이에요']
    ];
    const heads = document.querySelectorAll('.media-h, .detail-section-title, .sec-head h2, .wd-sec>h2, .wd-main h2, details.src>summary');
    const done = new Set();
    heads.forEach(h=>{
      const host = h.matches('.sec-head h2') ? h.parentElement : h;
      if(done.has(host) || host.querySelector('.sc-say')) return;
      const txt = h.textContent;
      if(h.matches('.detail-section-title') && /한끗 판단/.test(txt)) return;   // 판단 카드엔 이미 큰 말풍선이 있다
      const r = rules.find(x=>x[0].test(txt));
      if(!r) return;
      done.add(host); host.classList.add('has-say');
      host.insertAdjacentHTML('beforeend', `<span class="sc-say" aria-hidden="true" title="${H.esc(r[2])}"><b>${H.esc(r[2])}</b>${H.charImg(r[1], 64, 'sc-img')}</span>`);
    });
  };
  H.normalizeCategory = (cat)=>({'음식':'맛집','핫플':'카페·핫플','밈':'신조어','유행어':'신조어'}[cat]||cat||'전체');
  // Refresh active links without rebuilding the menu or losing drawer/focus state.
  H.syncMastCurrent = ()=>{
    const host=H.q('[data-mast]'); if(!host)return;
    const current = new URL(location.href);
    const currentHref = current.pathname.split('/').pop() || 'index.html';
    const currentListType = current.searchParams.get('type') || 'trend';
    const currentCat = H.normalizeCategory(current.searchParams.get('cat'));
    document.querySelectorAll('#mastNav a, .tabbar a').forEach(a=>{
      a.classList.remove('is-active'); a.removeAttribute('aria-current');
      const target = new URL(a.href, location.href);
      const samePage = target.pathname.split('/').pop()===currentHref;
      const sameListType = currentHref!=='list.html' || target.searchParams.get('type')===currentListType;
      if(samePage && sameListType){
        a.classList.add('is-active');
        a.setAttribute('aria-current',currentCat!=='전체'?'location':'page');
      }
    });
    host.querySelectorAll('.nav-categories a').forEach(a=>{
      a.classList.remove('is-active'); a.removeAttribute('aria-current');
      if(currentHref==='list.html' && currentListType==='trend' && H.normalizeCategory(new URL(a.href).searchParams.get('cat'))===currentCat){
        a.classList.add('is-active'); a.setAttribute('aria-current','page');
      }
    });
  };
  H.renderMast = ()=>{
    const host=H.q('[data-mast]'); if(!host) return;
    if(!document.body.classList.contains('home-redesign')) document.body.classList.add('app-redesign');
    host.className='mast';
    const menu = [
      ['today.html','오늘의 한끗','house'],
      ['list.html?type=ad','광고일까 진짜일까','scan-search','ad'],
      ['list.html?type=trend','요즘 트렌드','chart-no-axes-combined','trend'],
      ['dictionary.html','MZ 사전','book-open'],
      ['about.html','작동 방식','info']
    ];
    const categories = H.NAV_CATEGORIES;
    // 모바일(≤1024px) 하단 탭 바 — 주 메뉴 4개를 엄지 닿는 곳에. 드로어가 열리면 배경과 함께 inert 처리된다.
    const tabs = [['today.html','오늘','house'],['list.html?type=ad','광고 분석','scan-search'],['list.html?type=trend','트렌드','chart-no-axes-combined'],['dictionary.html','MZ 사전','book-open']];
    let tabbar=document.querySelector('.tabbar');
    if(!tabbar){
      tabbar=document.createElement('nav'); tabbar.className='tabbar'; tabbar.setAttribute('aria-label','주요 메뉴 바로가기'); host.after(tabbar);
      // 지금 보고 있는 탭을 다시 누르면 새로고침 대신 맨 위로(앱의 탭 바 관례)
      const norm = (u)=> u.pathname.replace(/\/index\.html$/, '/') + u.search;
      tabbar.addEventListener('click', (e)=>{
        const a = e.target.closest('a'); if(!a) return;
        if(norm(new URL(a.href)) === norm(new URL(location.href))){
          e.preventDefault();
          global.scrollTo({ top:0, behavior: global.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        }
      });
    }
    tabbar.innerHTML=tabs.map(([url,label,icon])=>`<a href="${url}"><span class="nav-icon icon-${icon}" aria-hidden="true"></span><span>${label}</span></a>`).join('');
    host.innerHTML=`<div class="wrap">
      <div class="mast-brand"><a class="wordmark" href="index.html" aria-label="한끗 소개 첫 화면"><img class="wordmark-mascot" src="assets/char/head.webp" alt="" width="35" height="34">한<b>끗</b></a></div>
      <button class="mast-theme" type="button" aria-label="테마 전환"></button>
      <button class="nav-toggle" type="button" aria-label="메뉴 열기" aria-expanded="false" aria-controls="mastPanel"><span class="nav-icon icon-menu" aria-hidden="true"></span></button>
      <div class="mast-panel" id="mastPanel" tabindex="-1">
        <div class="drawer-head"><b>메뉴</b><button class="drawer-close" type="button" aria-label="메뉴 닫기"><span class="nav-icon icon-x" aria-hidden="true"></span></button></div>
        <nav id="mastNav" aria-label="주 메뉴">${menu.map(([url,label,icon,mm])=>`<a href="${url}" title="${label}" aria-label="${label}"${mm?` data-mm="${mm}"`:''}><span class="nav-icon icon-${icon}" aria-hidden="true"></span><span class="nav-label">${label}</span></a>${mm?`<button type="button" class="mm-btn" data-mm="${mm}" aria-controls="mm-${mm}" aria-expanded="false" aria-label="${label} 하위 메뉴"></button>`:''}`).join('')}</nav>
        <nav class="nav-categories" aria-label="트렌드 카테고리"><span class="nav-section-label">카테고리</span>${categories.map(([cat,icon])=>`<a href="list.html?type=trend&cat=${encodeURIComponent(cat)}"${H.ccAttr(cat)}><span class="nav-icon icon-${icon}" aria-hidden="true"></span><span class="nav-label">${H.esc(cat)}</span></a>`).join('')}</nav>
        <div class="mast-actions"><button class="theme-toggle" type="button" aria-label="테마 전환"></button></div>
      </div>
    </div><button class="nav-scrim" type="button" aria-label="메뉴 닫기" tabindex="-1" hidden></button>`;
    H.syncMastCurrent();
    const tg=host.querySelector('.nav-toggle'), panel=host.querySelector('.mast-panel');
    const close=host.querySelector('.drawer-close'), scrim=host.querySelector('.nav-scrim');
    const compact=global.matchMedia('(max-width:1024px)');
    let opened=false;
    const backgroundState=new Map();
    const sync=()=>{
      host.classList.toggle('nav-open',opened);
      document.body.classList.toggle('nav-open',opened);
      panel.inert=compact.matches && !opened;
      scrim.hidden=!opened;
      if(compact.matches && opened){panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','사이트 메뉴');}
      else {panel.removeAttribute('role');panel.removeAttribute('aria-modal');panel.removeAttribute('aria-label');}
      const label=opened?'메뉴 닫기':'메뉴 열기';
      tg.setAttribute('aria-label',label); tg.title=label;
      tg.setAttribute('aria-expanded',String(opened));
    };
    const setOpen=(value,restore=true)=>{
      opened=Boolean(value) && compact.matches;
      if(opened){
        [...document.body.children].filter(el=>el!==host && !['SCRIPT','STYLE'].includes(el.tagName)).forEach(el=>{if(!backgroundState.has(el))backgroundState.set(el,el.inert);el.inert=true;});
      }else {backgroundState.forEach((value,el)=>{el.inert=value;});backgroundState.clear();}
      sync();
      if(opened)global.requestAnimationFrame(()=>{if(opened)close.focus({preventScroll:true});});
      else if(restore)tg.focus({preventScroll:true});
    };
    tg.addEventListener('click',()=>setOpen(!opened));
    close.addEventListener('click',()=>setOpen(false));
    scrim.addEventListener('click',()=>setOpen(false));
    panel.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{if(opened)setOpen(false,false);}));
    document.addEventListener('keydown',e=>{
      if(!opened)return;
      if(e.key==='Escape'){e.preventDefault();setOpen(false);return;}
      if(e.key==='Tab'){
        const items=[...panel.querySelectorAll('a[href],button')].filter(el=>el.getClientRects().length && !el.disabled);
        const first=items[0],last=items[items.length-1];
        if(e.shiftKey && (document.activeElement===first || !panel.contains(document.activeElement))){e.preventDefault();last.focus();}
        else if(!e.shiftKey && (document.activeElement===last || !panel.contains(document.activeElement))){e.preventDefault();first.focus();}
      }
    });
    compact.addEventListener('change',()=>{const focusInside=panel.contains(document.activeElement);setOpen(false,false);if(compact.matches && focusInside)tg.focus();});
    sync();
    H.megaMenu(host, compact);
    H.updateThemeBtn(H.theme.get());
    host.querySelectorAll('.theme-toggle,.mast-theme').forEach(tb=>tb.addEventListener('click',()=> H.theme.toggle()));
  };

  /* ---------- 넓은 화면 헤더: 펼침 패널과 스크롤 시 숨김 ---------- */
  const MM_DESC = { '맛집':'웨이팅·가격 후기', '디저트':'신상·편의점 디저트', '카페·핫플':'요즘 가는 공간', '신조어':'뜻과 쓰임',
    '노래·챌린지':'지금 따라 하는 것', '패션':'입는 유행', 'AI 프롬프트':'복사해 쓰는 프롬프트' };
  const megaHTML = (kind)=>{
    const ad = kind==='ad';
    const list = TRENDS.filter(t=>t.type===(ad?'신뢰분석':'트렌드'))
      .sort((a,b)=>(b.analyzedAt||'').localeCompare(a.analyzedAt||''));
    const link = (href, title, desc, n, cc)=>`<a class="mm-link" href="${href}"${cc||''}><b>${H.esc(title)}${n!=null?` <i>${n}</i>`:''}</b><span>${H.esc(desc)}</span></a>`;
    const cat = (c)=>{ const n = list.filter(t=>t.cat===c).length;
      return n ? link(`list.html?type=${kind}&cat=${encodeURIComponent(c)}`, c, MM_DESC[c]||'', null, H.ccAttr(c)) : ''; };
    const col = (head, body)=>`<div class="mm-col"><span class="mm-h">${head}</span>${body}</div>`;
    const cols = ad
      ? col('분야', ['맛집','디저트','카페·핫플'].map(cat).join(''))
        + col('판단별', link('list.html?type=ad&label=good','믿고 가볼 만함','후기를 믿을 만한 곳')
          + link('list.html?type=ad&label=warn','주의 필요','광고 신호가 보이는 곳')
          + link('list.html?type=ad&sort=trust','후기 신뢰 높은순','신뢰 점수부터 보기'))
      : col('먹고 놀기', ['맛집','디저트','카페·핫플','패션'].map(cat).join(''))
        + col('말·콘텐츠', ['신조어','노래·챌린지','AI 프롬프트'].map(cat).join(''));
    const top = list.find(t=>H.coverImg(t)) || list[0];   // 사진이 있는 가장 최근 항목
    return `<div class="mm" id="mm-${kind}" data-mm="${kind}" hidden>
      ${top?`<a class="mm-feature" href="${H.detailHref(top.id)}">${H.coverHTML(top,{inline:true})}<span><small>${ad?'최신 광고 분석':'최신 트렌드'}</small><b>${H.esc(top.title)}</b></span></a>`:''}
      ${cols}</div>`;
  };
  H.megaMenu = (host, compact)=>{
    host.insertAdjacentHTML('beforeend', megaHTML('ad') + megaHTML('trend'));
    const triggers = [...host.querySelectorAll('#mastNav [data-mm]')], panels = [...host.querySelectorAll('.mm')];
    let cur = null, timer = 0;
    const show = (kind)=>{
      clearTimeout(timer); if(compact.matches) kind = null; cur = kind;
      panels.forEach(p=> p.hidden = p.dataset.mm!==kind);
      host.querySelectorAll('.mm-btn').forEach(b=> b.setAttribute('aria-expanded', String(b.dataset.mm===kind)));
      triggers.forEach(t=> t.classList.toggle('mm-on', t.dataset.mm===kind));
    };
    const later = ()=>{ clearTimeout(timer); timer = setTimeout(()=>show(null), 180); };
    [...triggers, ...panels].forEach(el=>{
      el.addEventListener('pointerenter', (e)=>{ if(e.pointerType==='mouse') show(el.dataset.mm); });
      el.addEventListener('pointerleave', (e)=>{ if(e.pointerType==='mouse') later(); });
    });
    host.querySelectorAll('.mm-btn').forEach(b=> b.addEventListener('click', (e)=>{
      const open = cur!==b.dataset.mm || e.detail===0 ? b.dataset.mm : null;   // 키보드(detail 0)는 열고 첫 링크로
      show(e.detail===0 && cur===b.dataset.mm ? null : open);
      if(e.detail===0 && cur) { const a = host.querySelector(`#mm-${cur} a`); if(a) a.focus(); }
    }));
    host.addEventListener('focusout', (e)=>{ if(cur && e.relatedTarget && !e.relatedTarget.closest('.mm,.mm-btn')) show(null); });
    document.addEventListener('keydown', (e)=>{
      if(e.key!=='Escape' || !cur) return;
      const b = host.querySelector(`.mm-btn[data-mm="${cur}"]`); show(null); if(b) b.focus();
    });
    document.addEventListener('click', (e)=>{ if(cur && !host.contains(e.target)) show(null); });
    compact.addEventListener('change', ()=>show(null));
    // 아래로 읽어 내려가면 헤더를 접고, 올리면 다시 보인다(메뉴를 쓰는 중이면 그대로)
    let last = global.scrollY, ticking = false;
    const onScroll = ()=>{
      ticking = false;
      const y = Math.max(0, global.scrollY), d = y - last;
      document.body.classList.toggle('mast-scrolled', y > 8);
      if(Math.abs(d) < 6) return;
      last = y;
      const hide = d > 0 && y > 160 && !host.contains(document.activeElement);
      if(hide) show(null);
      document.body.classList.toggle('mast-hidden', hide);
    };
    global.addEventListener('scroll', ()=>{ if(!ticking){ ticking = true; global.requestAnimationFrame(onScroll); } }, { passive:true });
    host.addEventListener('focusin', ()=> document.body.classList.remove('mast-hidden'));
    onScroll();
  };

  /* 정적 상세 페이지는 <base href="/"> 라 '#섹션' 링크가 홈으로 가지 않게 같은 페이지 안에서 스크롤한다 */
  if(global.document && document.querySelector('base')){
    document.addEventListener('click', (e)=>{
      const a = e.target.closest && e.target.closest('a[href^="#"]'); if(!a) return;
      const el = document.getElementById(a.getAttribute('href').slice(1)); if(!el) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: global.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start' });
      if(el.id==='main') el.focus({preventScroll:true});
      history.replaceState(null, '', location.pathname + location.search + '#' + el.id);
    });
  }

  /* ---------- 같은 페이지 안 목록 교체 애니메이션 (페이지 간 이동은 assets/vt.js) ----------
     카테고리 탭 등으로 목록만 바뀔 때 목록 영역만 살짝 바꿔 끼운다 */
  H.swap = (update)=>{
    // types 를 못 쓰는 브라우저는 페이지 전체가 움직이므로 그냥 바꾼다
    const ok = document.startViewTransition && global.ViewTransition && 'types' in global.ViewTransition.prototype
      && !global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(!ok){ update(); return; }
    // 목록 교체 애니메이션이 이미 움직이므로 그동안 새 행은 등장 애니메이션을 하지 않는다(건너뛰어져도 update 는 돈다)
    H._rvQuiet = (H._rvQuiet||0) + 1;
    const done = ()=>{ H._rvQuiet = Math.max(0, H._rvQuiet - 1); };
    document.startViewTransition({ update, types:['swap'] }).updateCallbackDone.then(done, done);
  };

  /* ---------- 화면 안 등장 애니메이션 ----------
     페이지 스크립트가 무엇을 언제 그리든 DOM 변화를 지켜보다가 블록·행에 data-rv 를 붙인다.
     · 지금 화면 안: 차례로(45ms 간격) 떠오름. 단, 페이지 전환으로 들어온 첫 화면은 그대로 둔다(html[data-vt], vt.js).
     · 화면 아래: 스크롤해 들어올 때 떠오름.  · 이미 지나친 위쪽: 그대로.
     · 같은 차례에 바깥 블록이 움직이면 안쪽 행은 따로 움직이지 않는다.
     · 목록 교체 애니메이션(H.swap) 중이거나 0.7초 안에 연달아 다시 그리면(검색 타이핑 등) 그대로 둔다. */
  H.motion = (()=>{
    const de = document.documentElement;
    if(!('IntersectionObserver' in global) || !('MutationObserver' in global)
      || global.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    de.classList.add('motion');
    const BLOCKS = ['main .home-intro','main .lead','main .featured','main .home-section','main .list-surface','main .pager',
      'main .dict-tools','main .sec-head','main .tp-tabs','main .tp-panel','main .ab-sec','.detail-page #main > *'].join(',');
    const ITEMS = ['.feed-row','.rank-row','.dlist > *','#tpList > *','.art-q','.stage-box','.ab-card','.sc','.ab-cards > li','.ab-roles > li','.shop-card','.detail-page .related > a'].join(',');
    // 첫 화면 단계: 페이지 스크립트가 처음 그리기를 마칠 때(DOMContentLoaded 직후)까지.
    // rAF 는 백그라운드 탭에서 멈추므로 타이머로 끝낸다.
    let settled = false, lastItems = 0, stagger = 0, staggerAt = 0;
    document.addEventListener('DOMContentLoaded', ()=> setTimeout(()=>{ settled = true; }, 60));
    // 게시물(목록 행)이 스크롤로 들어오면 점수가 0에서 올라온다. 끝값은 항상 보장(백그라운드 탭에서 rAF 가 멈춰도)
    const countScores = (row)=>{
      row.querySelectorAll('.fr-score b').forEach(b=>{
        const end = parseInt(b.textContent, 10); if(!(end > 0)) return;
        const t0 = performance.now(), dur = 650; let done = false;
        const fin = ()=>{ done = true; b.textContent = end; };
        const step = (t)=>{ if(done) return; const p = Math.min(1, (t - t0) / dur); b.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))); if(p < 1) requestAnimationFrame(step); else fin(); };
        b.textContent = 0; requestAnimationFrame(step); setTimeout(fin, dur + 250);
      });
    };
    const show = (el, now)=>{
      if(now){ el.classList.add('rv-in','rv-now'); return; }
      if(el.matches && el.matches('.feed-row')) countScores(el);
      const t = performance.now();
      if(t - staggerAt > 120) stagger = 0;   // 새 묶음이면 순번을 처음부터
      staggerAt = t;
      const d = Math.min(stagger++, 8) * 45;
      el.style.setProperty('--rv-d', d + 'ms');
      el._rvEnd = t + d + 520;
      el.classList.add('rv-in');
    };
    // 바깥 블록이 아직 숨어 있거나 떠오르는 중이면 안쪽은 따로 움직이지 않는다(블록과 함께 나타남)
    const parentBusy = (el)=>{
      for(let p = el.parentElement; p; p = p.parentElement){
        if(!p.hasAttribute('data-rv')) continue;
        if(!p.classList.contains('rv-in') || (p._rvEnd && performance.now() < p._rvEnd)) return true;
      }
      return false;
    };
    const io = new IntersectionObserver((ents)=> ents.forEach(en=>{
      if(en.isIntersecting){ io.unobserve(en.target); show(en.target, false); }
    }), { rootMargin:'0px 0px -6% 0px' });
    const scan = ()=>{
      const fresh = [...document.querySelectorAll(BLOCKS + ',' + ITEMS)].filter(el=> !el.hasAttribute('data-rv'));
      if(!fresh.length) return;
      const quiet = H._rvQuiet > 0;
      const vh = global.innerHeight, t = performance.now();
      const itemsOnly = fresh.every(el=> el.matches(ITEMS));
      const burst = itemsOnly && settled && t - lastItems < 700;
      if(itemsOnly) lastItems = t;
      const marked = new Set(fresh);
      fresh.forEach(el=>{
        el.setAttribute('data-rv', '');
        // 같은 차례에 바깥 블록도 새로 붙었거나, 바깥 블록이 아직 움직이는 중이면 그 블록이 대표로 움직인다
        for(let p = el.parentElement; p; p = p.parentElement) if(marked.has(p)){ show(el, true); return; }
        if(parentBusy(el)){ show(el, true); return; }
        const r = el.getBoundingClientRect();
        if(r.bottom < 0) show(el, true);                                      // 이미 지나친 위쪽
        else if(r.top > vh) io.observe(el);                                   // 화면 아래 — 스크롤 때
        else show(el, quiet || burst || (!settled && de.dataset.vt==='1'));   // 지금 화면 안
      });
    };
    // MutationObserver 콜백은 이미 한 차례 변경을 모아서 부른다 — 바로 훑는다(교체 애니메이션 표시가 살아 있을 때)
    new MutationObserver(scan).observe(document.body, { childList:true, subtree:true });
    scan();
    return { scan };
  })();

  /* ---------- per-page boot ---------- */
  H.boot = ()=>{ H.renderMast(); };

  global.H = H;
})(window);
