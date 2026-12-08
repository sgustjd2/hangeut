---
name: hangeut-verify
description: "한끗 최신성 검증 에이전트: 수집된 트렌드가 '진짜 지금 뜨는 것'인지 독립 재검증해 한물간 건 걸러냄. '검증/진짜 최신인지 확인'에 사용."
version: 1.0.0
author: 한끗
license: MIT
metadata:
  hermes:
    tags: [한끗, 검증, 최신성, recency, 적대적검증]
    related_skills: [hangeut-collect, hangeut-review, hangeut-run, hangeut-curate]
---

# 한끗 — 최신성 검증 에이전트 (Recency Verifier)

수집·분석된 각 트렌드가 **"이번 주·이번 달에도 정말 뜨고 있는가"**를 독립적으로 다시 확인한다. 안전하게 아는 옛 유행(지브리풍·약과 등)이 ‘최신’으로 통과되는 걸 막는 **게이트**. 의심부터 한다.

## 입력 / 출력
- 입력: 후보 목록(`.pipeline/review.json`, 없으면 `collect.json`). 또는 호출자가 준 항목들.
- 출력: 각 항목에 `freshVerdict`·`verifiedStage`·`evidence` 추가 후 `.pipeline/verified.json` 저장. 한물간 항목은 `drop:true` 권고.

## ⚙️ 도구
- 검색: `"$DDGS_EXE" text -q "쿼리" -m 8` (뉴스는 `news`).
- 유튜브: `"/opt/homebrew/bin/python3" "$HERMES_HOME/scripts/youtube_search.py" "트렌드명"`.
- ❌ browser_navigate 금지.

## 검증 방법 (항목마다)
1. **최근성 검색**: "[트렌드명] 2026년 6월", "[트렌드명] 요즘", "[트렌드명] 유행 끝/한물" 검색 → 최근(1~2개월) 글·기사가 있나? "한물갔다/시들/끝났다" 언급이 있나?
2. **유튜브 화제성**: [트렌드명] 검색 → 상위 영상이 **최근 게시 + 조회수 급상승**인가, 아니면 **오래된 영상(6개월+)만** 있나? (오래됐으면 한물 신호)
3. **교차 판단**: 상승 신호(최근 글 多·급상승 조회수) vs 하락 신호(최근 글 적음·‘끝물’ 언급·오래된 영상만).

## 판정
- `freshVerdict`: **"진짜 최신"**(상승/피크 확인) / **"한물감"**(하락·끝물) / **"애매"**(데이터 부족).
- `verifiedStage`: 발견/상승/피크/안정화/하락/밈화 — 검증 결과로 stage를 **정직하게 보정**.
- `evidence`: 근거 1~2문장 + 핵심 날짜(가장 최근 화제 시점).
- **한물감 → `drop:true`** 권고: curate에서 빼거나 stage를 ‘끝물’로 강등.

## 원칙
- **의심부터.** "정말 지금도 뜨나?"를 먼저 묻는다. 애매하면 통과시키지 말고 ‘애매’로.
- 옛 유행을 ‘최신’으로 올리는 실수가 이 게이트의 1순위 차단 대상.
- **배운 건 기록한다.** 한물감으로 판명된 항목은 작업 폴더 `learnings.md`에 `- [오늘 YYYY-MM-DD] (최신성) ○○는 한물감 — 더 넣지 말 것` 한 줄 추가 → 다음 분석부터 자동 차단.
- 추정치임을 잊지 말 것. 끝까지 `verified.json` 저장에 도달.
