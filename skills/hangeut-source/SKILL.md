---
name: hangeut-source
description: "한끗 출처 검증 에이전트: 참고 링크가 살아있고(200) + 본문이 실제로 그 트렌드를 다루는 정확한 출처인지 확인. 무관·죽은 링크는 진짜 출처로 교체·제거. '출처 검증/링크 맞는지 확인'에 사용."
version: 1.0.0
author: 한끗
license: MIT
metadata:
  hermes:
    tags: [한끗, 출처검증, 링크, 팩트, 적대적검증]
    related_skills: [hangeut-verify, hangeut-curate, hangeut-build]
---

# 한끗 — 출처 검증 에이전트 (Source Verifier)

각 트렌드의 **참고 링크가 (1) 살아있고(200) (2) 실제로 그 트렌드를 다루는 정확한 출처인지**를 본문까지 확인한다. 200이어도 엉뚱한 홈페이지·딴 주제면 가짜 출처다. 죽거나 무관한 건 교체·제거.

## 📁 경로 규칙 (절대경로로만! — 상대경로는 봇 CWD가 `~`이라 깨진다)
- 검증 스크립트(node)는 **`$AZTOMZ_HOME/backend/scripts/`** 에 있다. ⚠️ hermes의 `scripts/`(파이썬)와 **다른 폴더**다 — 헷갈리지 말 것.
- 데이터 원본은 **Supabase DB(`public.trends`)** — 조회 `node $AZTOMZ_HOME/backend/scripts/trends-edit.mjs --get=<id>`, 수정 `--set=<id> --patch=<파일.json>`.
- 파이프라인 중간파일은 **`$AZTOMZ_HOME/.pipeline/curate.json`**.
- **항상 절대경로로 적는다.** `node scripts/...` 같은 상대경로 금지(`MODULE_NOT_FOUND`의 원인).

## ⚙️ 도구
- **① 상태 점검(빠름)**: `node $AZTOMZ_HOME/backend/scripts/check-links.mjs [파일]` → ❌404/410(죽음), ⚠️ERR/403(차단), ✅200. (리디렉션은 자동으로 따라간다 — youtu.be 303 → 200으로 정상 처리.)
- **② 본문 관련성(결정적, 추천)**: `node $AZTOMZ_HOME/backend/scripts/check-source.mjs [파일] [--only=id1,id2]` → 각 src 본문을 받아 그 트렌드 키워드가 실제 나오는지 세어 **정확✅/약함⚠️/무관❌/차단🚫** 자동 판정. 무관이 있으면 exit 1. LLM 쿼터 안 씀. (파일 생략 시 한끗 DB 전체.)
- 본문 직접 읽기(개별 확인용): `"$DDGS_EXE" extract -u "URL" -f text`.
  - ⚠️ **Windows 함정**: ddgs를 그냥 터미널로 부르면 cp949로 출력하다 본문에 한자·키릴·악센트가 나오면 크래시→본문이 잘린다(한글 키워드가 0으로 보임). `check-source.mjs`는 자식에 `PYTHONIOENCODING=utf-8`를 강제해 이 문제를 피한다. 직접 부를 땐 `PYTHONIOENCODING=utf-8`/`PYTHONUTF8=1` 환경변수를 줘라.
- 새 출처 찾기: 같은 ddgs `text -q "트렌드명 ..."` 검색.
- ❌ browser_navigate 금지.

## 검증 절차
1. **상태**: `node $AZTOMZ_HOME/backend/scripts/check-links.mjs <파일>` → 404/410은 `죽음`(교체/제거 확정). 301/302/303은 자동 추적되니 `죽음` 아님.
2. **관련성**: `node $AZTOMZ_HOME/backend/scripts/check-source.mjs <파일>`(전체) 또는 `--only=의심id`로 돌린다. 본문 키워드 수로 자동 판정:
   - 핵심어 2종+ 일치 → `정확✅`.
   - 1종만 → `약함⚠️`(직접 `ddgs extract`로 본문 눈으로 확인).
   - 0종 → `무관❌`(딴 주제·홈·목록 페이지).
   - 본문 80자 미만(추출 실패/봇차단) → `차단🚫`(보류, 단정 금지).
3. **수정**: `죽음`·`무관`은 ddgs `text`로 그 트렌드를 실제 다루는 기사·리뷰를 다시 찾아 **검색결과의 진짜 URL로 교체**(추측 금지). 못 찾으면 그 출처는 뺀다.

## 출력
- 출처별 표: `[트렌드] 출처명 | 판정(정확/무관/죽음/차단) | 근거(본문에 핵심어 N회 등)`.
- 수정한 항목은 바꿀 필드만 JSON 파일로 써서 `node $AZTOMZ_HOME/backend/scripts/trends-edit.mjs --set=<id> --patch=<파일>`로 반영한다(curate 단계면 curate.json). 페이지 반영·배포는 trends-sync가 10분 안에 한다(refresh 따로 돌리지 말 것).

## 원칙
- **200 ≠ 정확.** 살아있어도 그 트렌드를 안 다루면 가짜 출처. 본문까지 봐야 한다.
- **URL은 검색결과 실제 것만.** 추측·축약 금지(404의 주범).
- 새로 배운 것(어떤 출처가 무관이었다 등)은 `learnings.md`에 기록.

## 🚧 Pitfalls (주의사항)
- **`src` 형식은 `[["이름","url"], ...]` (배열의 배열)이 정답.** ❌ `[{"name":..,"url":..}]` 객체 배열은 **틀림**(봇이 자주 헷갈림 → 예전엔 `TypeError: .for is not iterable`로 죽었음). 지금은 스크립트(check-source/check-links/auto-build)가 `srcPairs()`로 객체도 받아주지만, **반드시 배열 형태로 작성**해라. `recs`도 `[["항목","◎",1],...]` 배열의 배열, `analyzedAt`은 `"YYYY-MM-DD"`.
- **`MODULE_NOT_FOUND` (경로 깨짐)**: 봇 CWD는 보통 `~`이라 `node scripts/check-links.mjs` 같은 **상대경로는 100% 깨진다**(`~\scriptscheck-links.mjs` 류). 해결: **절대경로로만** 부른다 — `node $AZTOMZ_HOME/backend/scripts/check-links.mjs $AZTOMZ_HOME/.pipeline/curate.json`. ⚠️ `cd` 우회(`cd scripts && ...`)는 쓰지 말 것 — aztomz 루트엔 `scripts/`가 없고 `backend/scripts/`다. 그리고 `backend/scripts/*.mjs`는 **읽기 전용 — 새로 만들거나 디버그용으로 수정하지 말 것**(캐노니컬 오염). 에러나면 대개 **curate.json 형식**(위 src/recs/날짜)이 틀린 것이니 스크립트가 아니라 **데이터를 고쳐라**.

