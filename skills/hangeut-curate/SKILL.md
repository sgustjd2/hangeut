---
name: hangeut-curate
description: "한끗 정리 에이전트: 검수 결과를 한끗 JSON 스키마로 변환·중복제거하고 분야별 검수용 초안을 디스코드에 올린다."
version: 1.0.0
author: 한끗
license: MIT
metadata:
  hermes:
    tags: [한끗, 정리, 큐레이션, JSON]
    related_skills: [hangeut-review, hangeut-build]
---

# 한끗 — 정리 에이전트 (Curator)

검수 결과를 사이트가 쓰는 **한끗 JSON 스키마**로 변환하고, 기존과 중복을 빼고, **분야별 초안을 디스코드에 게시**한다(검수용, 자동 반영 금지).

## 입력 / 출력
- 입력: `.pipeline/review.json` (없으면 그렇게 보고하고 종료). 기존 항목(`node $AZTOMZ_HOME/backend/scripts/trends-edit.mjs --list`)도 읽어 중복 제거에 사용.
- 출력: `.pipeline/curate.json` 저장 + **디스코드에 분야별 초안 게시**.

## 변환 — 각 항목을 한끗 트렌드 스키마로
```json
{ "id":"영문-슬러그(고유)", "type":"신뢰분석 또는 트렌드", "cat":"분야", "title":"이름",
  "buzz":"화제성 매우 높음|높음|중간|급상승 중|하락",
  "ad":정수, "trust":정수, "sat":"pos|neg|mix",
  "label":"최종 라벨", "labelCls":"good|warn|mid",
  "excerpt":"한 줄 요약", "verdict":"한끗 판단 2~3문장",
  "recs":[["항목","값(◎/△/✕/가능 등)",1또는0]],
  "tags":["분야","지역","키워드"],
  "src":[["출처명","url"]], "collectedAt":"오늘 YYYY-MM-DD", "analyzedAt":"오늘 YYYY-MM-DD" }
```
- **`tags`(해시태그)**: '#' 없이 단어로 3~4개 — **분야**(디저트·베이커리·카페·신조어·패션·AI프롬프트 등) + **지역**(있으면: 성수·다산·남양주…) + **핵심 키워드**(에그타르트·소금빵·밈 등). 상세페이지에서 클릭하면 `index.html?tag=값`으로 같은 태그 트렌드만 필터된다. 지역 태그가 있어야 지역별로 묶어 볼 수 있다.
- **최종 라벨**(ad/trust 조합): 낮은광고+높은신뢰=「믿고 가볼 만함」(good) / 높은광고+낮은신뢰=「광고 가능성 높음, 방문 전 주의」(warn) / 그 외 혼재=「취향 따라 갈림」또는「SNS 기대치 조절 필요」(mid).
- 가게/메뉴는 `type:"신뢰분석"`, 현상·유행 자체는 `type:"트렌드"`(이 경우 stage/stageMsg 추가).
- **중복 제거:** 기존 항목(`node $AZTOMZ_HOME/backend/scripts/trends-edit.mjs --list`)의 id/title 과 겹치면 제외.

## 디스코드 게시 (검수용 초안)
맨 위 `🔎 한끗 정리 초안 — 검수 필요 (YYYY-MM-DD)`. 분야별로 묶어 각 항목을 보기 좋게:
```
[디저트]
1) {title} · 광고 {ad}/신뢰 {trust}/{만족도} · {label}
   {excerpt}
   출처: {url}
...
```
맨 아래: `이 항목들은 출처 자동검증을 통과하면 hangeut-build(auto-build.mjs)가 자동으로 사이트에 반영합니다.` 그리고 `.pipeline/curate.json` 에 전체 JSON 저장.

## 원칙·제약
- **DB·trends.js 직접 수정 금지.** 너는 `.pipeline/curate.json` 까지만 만든다. 사이트 반영은 hangeut-build의 `auto-build.mjs`가 출처 자동검증 후 결정적으로 한다(봇이 DB·git을 직접 만지지 않는다).
- **3분 안에.** 항목이 많으면 분야별 상위 1~2개라도 정리해 올리고 저장.
- ❌ **browser_navigate 금지**(이 호스트 Chrome 불가). 검색 툴만. 정리는 review.json 자료로 충분.
- 모든 점수는 추정치이며 확정 판정이 아님을 초안 하단에 한 줄 명시.
