---
name: hangeut-pulse
description: "한끗 트렌드 펄스 큐레이터: 매주(주 1회, 대신 세밀하게) 창업으로 이어질 트렌드를 분야별로 수집·분석해 '이번 주 트렌드'로 정리. 트렌드마다 상세 창업 아이디어 3개. '펄스 갱신/이번 주 창업 트렌드 정리'에 사용."
version: 1.0.0
author: 한끗
license: MIT
metadata:
  hermes:
    tags: [한끗, 펄스, 창업, 트렌드레이더, 주간, 아이디어]
    related_skills: [hangeut-verify, hangeut-source, hangeut-write, hangeut-curate]
---

# 한끗 — 트렌드 펄스 큐레이터 (창업 레이더, 주간)

쇼핑·SNS·뉴스에서 **'사업이 되는 각도'가 보이는 트렌드**를 분야별로 모아 `pulse.html`의 '이번 주 트렌드'로 정리한다. **매일이 아니라 주 1회 — 대신 깊고 세밀하게.**

## 0단계 — 교훈 먼저
- `learnings.md`를 읽고 한물간 것·소스 규칙 적용. 새 교훈은 기록.

## 🗓 요일별 분야 로테이션 (매일 가볍게 → 일주일에 1회전)
11개 분야를 요일로 쪼개 **오늘 분야만** 깊게 분석한다. 하루 1~2분야라 무료 쿼터도 가볍고, 일주일이면 전체가 한 번 갱신된다. (`"/opt/homebrew/bin/python3" "$HERMES_HOME/scripts/pulse_categories.py"`(절대경로)가 오늘 분야를 알려줌 — 그걸 따른다.)

| 요일 | 분야 |
|---|---|
| 월 | 테크 · 금융 |
| 화 | K뷰티 · 패션 |
| 수 | 헬스 · 등산 |
| 목 | 푸드 · 관광 |
| 금 | 교육 · 엔터 |
| 토 | 라이프 |
| 일 | (분석 X) 한 주 수집분 **종합 검수·정리** — 출처검증·중복제거·주간 요약 |

- **오늘 분야**에서 **2~4건**을 깊게: "왜 지금 뜨나(배경)" + "어디서 화제(플랫폼)" + "성장 추세" + **상세 창업 아이디어 3개**.
- 빈도보다 **밀도**. 적게라도 진짜 지금 뜨는 것만.
- 최신성: youtube_search·ddgs 최신 한정어로 **이번 주·이번 달 실제 화제**인지 확인. 한물간 건 제외.
- "한끗 펄스"(요일 자동)·"한끗 펄스 테크"(분야 지정) 둘 다 지원.

## ⚙️ 도구
- 검색: `"$DDGS_EXE" text -q "검색어" -m 8` (환경변수 `PYTHONIOENCODING=utf-8`,`PYTHONUTF8=1`).
- 화제성: `"/opt/homebrew/bin/python3" "$HERMES_HOME/scripts/youtube_search.py" "키워드"` (조회수·업로드일).
- 출처 검증(절대경로): `node $AZTOMZ_HOME/backend/scripts/check-source.mjs`(본문 관련성) · `node $AZTOMZ_HOME/backend/scripts/check-links.mjs`(상태).

## 📐 출력 스키마 (pulse 항목)
`backend/data/pulse.json`의 **주간 픽(`daily[]`)**에 추가. 빌트인 110개(`trends[]`)는 read-only — 건드리지 않는다.
각 항목:
```json
{
  "id": "w-<날짜>-<n>", "date": "YYYY-MM-DD",
  "kw": "트렌드 키워드", "cat": "분야",
  "pl": ["Google","YouTube","X"],         // 화제 플랫폼
  "gr": 240,                               // 성장률% (추정)
  "why": "왜 지금 뜨나 — 배경 1~2문장",
  "angle": "핵심 사업 각도 한 줄",
  "ideas": [                               // ★ 상세 창업 아이디어 3개(각 한 줄 설명 포함)
    "아이디어1 — 누구에게/뭘 파나 한 줄",
    "아이디어2 — …",
    "아이디어3 — …"
  ],
  "sc": {"g":3,"m":3,"c":2,"f":2},         // 점수(성장/시장/경쟁/적합)
  "sp": [15,22,30,40,52,60,70,78,85,90,95,100], // 스파크라인(추세)
  "total": 10
}
```
- `ideas` 3개는 **서로 다른 결**로: ① 핵심 제품/SaaS ② 콘텐츠·커뮤니티·미디어 ③ 교육·툴·마켓 등. 각 한 줄로 "누구에게 뭘 파나"가 보이게(hangeut-write 톤).
- `total` 10=즉시실행 / 8~9=유망 / 6~7=관찰 / ≤5=보류.

## 반영
- 작성분을 `backend/data/pulse.json` daily[]에 추가 → **`node backend/scripts/pulse-refresh.mjs`**로 `frontend/data/pulse.js` 재생성 → 펄스 '이번 주 트렌드'에 노출(카드 펼치면 ideas 3개 인라인).
- ⚠️ 자동 사이트 반영 금지 — 디스코드 초안/curate까지만, 사이트 반영은 사람 승인 후.

## 원칙
- 성장률·점수는 추정치(투자·창업 권유 아님). 끝물은 정직하게.
- 빌트인 110개 덮어쓰지 말 것. daily[]만 소유.
- 새 교훈은 `learnings.md`에 기록.
