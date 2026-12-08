---
name: hangeut-build
description: "한끗 개발 에이전트: auto-build.mjs로 curate.json 항목을 출처 자동검증 후 DB(public.trends)에 반영·재생성·git push(자동 배포). 검증 통과분만."
version: 1.0.0
author: 한끗
license: MIT
metadata:
  hermes:
    tags: [한끗, 개발, 반영, 배포]
    related_skills: [hangeut-curate, hangeut-design]
---

# 한끗 — 개발 에이전트 (Builder)

curate.json 항목을 **출처 자동검증 후 자동으로** 사이트에 반영·배포한다. 위험한 검증·JSON병합·git은 **결정적 스크립트(`auto-build.mjs`)가 전담** — 봇은 호출만 한다(LLM이 직접 JSON·git을 만지지 않는다). 크론·온디맨드 모두 이걸로 끝낸다. 호출 예: "한끗 개발 반영", 또는 hangeut-run/hangeut-collect 흐름 끝.

## 절차 (한 줄)
```
node $AZTOMZ_HOME/backend/scripts/auto-build.mjs $AZTOMZ_HOME/.pipeline/curate.json
```
이 스크립트가 결정적으로 다음을 전부 한다:
1. curate.json 로드 → **중복(id/title) 제거**(이미 사이트에 있으면 스킵, 멱등).
2. 각 항목의 **출처 자동검증**: 상태(fetch, 404/410=죽음 제거) + 본문 관련성(ddgs extract — 제목 핵심어가 본문에 있어야 통과, 일반어뿐이면 무관). **검증 통과 출처(1개+)가 있는 항목만** 채택, 0개면 보류.
3. 채택 항목을 DB(Supabase `public.trends`)에 추가(collectedAt=첫 수집일 보존, analyzedAt=오늘, coverCat 자동) → **trends.js 재생성**.
4. **git pull --rebase → add → commit → push** → Vercel 자동 배포.
5. stdout에 `게시 N · 보류 M · 중복 K` + 목록 보고.

→ 봇은 이 stdout을 그대로 받아 디스코드에 보고한다. 옵션: `--no-git`(파일만, push 생략) · `--dry`(검증만) · `--strict`(핵심어 2종+만 통과).

## 원칙·제약
- **검증 통과분만 게시** — 죽음·무관·못읽음 출처만 있는 항목은 자동 보류(사이트에 안 올라감). 신뢰 철칙은 스크립트가 지킨다.
- **봇이 직접 DB·trends.js를 편집하거나 git 명령을 치지 말 것.** 전부 auto-build.mjs에 맡긴다(깨진 JSON·잘못된 push 방지).
- 스크립트가 없거나 실패하면 그대로 보고(임의로 우회 빌드 금지).
- 디자인 변경이 필요한 새 카테고리/카드 유형이면 `hangeut-design` 을 먼저 호출하라고 안내.
