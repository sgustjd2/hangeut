# 한끗 공개판 — 트렌드 번역 사이트 + 에이전트 스킬 + 근거 대조 게이트

**AZ와 MZ는 한 끗 차이.** 처음 듣는 유행(신조어·디저트·맛집·카페·패션·노래·AI 프롬프트)의 **뜻 · 지금 유행 단계 · 근거 출처**를 한 화면에 모아 1분 안에 이해하게 하는 모바일 웹, [한끗](https://az2mz.vercel.app)의 공개판입니다.

운영 저장소(수집 기록·DB 연결·계정 설정)는 비공개이고, 다른 사람이 다시 쓸 수 있는 세 부분만 떼어 냈습니다.

## 데모

- 써 보는 곳: https://az2mz.vercel.app/today — 가입 없이, 휴대폰에서도 열림. 검색창에 궁금한 말을 넣고 상세 → '근거 출처'로 원문까지 확인
- 이 저장소만으로 보기: 아래 "실행 방법" 1)번 (`site/` 정적 파일. 트렌드 데이터는 공개 저장소에 싣지 않아 목록·상세는 비어 보임)

| 폴더 | 무엇 | 다시 쓰는 법 |
|---|---|---|
| `site/` | 정적 사이트(HTML·CSS·JS. 트렌드 데이터 `site/data/trends.js`는 운영 DB에서 생성되며 공개하지 않음) | 아래 "실행 방법" |
| `scripts/serve.mjs` | 의존성 없는 로컬 서버 — `/today` 처럼 `.html` 없는 주소를 열고, 옛 `.html` 주소는 새 주소로 넘김 | `node scripts/serve.mjs` |
| `skills/` | Hermes 에이전트 스킬 17개(`SKILL.md`) — 수집·초안·출처 확인·재판정·검수·요청 처리 | 내 Hermes `skills/` 에 복사, 경로 변수만 바꿈 |
| `scripts/trend_categories.py` | 슬롯별 분야 로테이션 표(7개 분야 → 하루 3슬롯) | 표 `ROTATION` 만 고치면 분야가 바뀜 |
| `gate/` | 근거 대조 게이트 — 에이전트가 쓴 설명의 수치·매체·확산 표현이 출처 본문에 있는지 LLM 없이 대조 | `node gate/check.mjs` |

> **주소 형식(2026-12-12~):** 페이지 주소에서 `.html` 을 뺐습니다(`/today`, `/list?type=ad`, `/trend/<id>`). 운영은 Vercel `cleanUrls` 가 하고, 옛 `.html` 주소는 새 주소로 넘어갑니다. 정적 호스팅에 올릴 때도 같은 기능(`cleanUrls`, 없는 `/trend/<id>` 는 `trend-redirect` 로 보내는 rewrite)이 필요합니다.

## 어떤 문제를 푸나

30~50대 직장인·부모가 자녀·후배와 대화하다 처음 듣는 말을 만나면, 뜻은 사전에·이유는 기사에·지금도 유행인지는 SNS에 흩어져 있고 오래된 글이 최신처럼 보입니다. 한끗은 이를 한 화면에 모으고, 분석한 지 14일이 지나면 '갱신 필요'로 표시합니다.

에이전트가 글을 쓰면 출처에 없는 말이 섞입니다(2026-10-08 전수 감사: 설명 182개 중 139개). 그래서 **에이전트가 모으고 쓰고, 프로그램이 검사하고, 애매한 것만 사람이 정합니다.**

```
Hermes 수집·초안 (skills/hangeut-run, -write, -shops)
   → 프로그램 검문 (출처 생존 · 주제 관련성 · gate/grounding.mjs 근거 대조)
   → 보류분은 사람이 디스코드 버튼으로 결정 (skills/hangeut-approve)
   → 게시 → 매일 유행 단계 재판정 (skills/hangeut-restage)
```

## 실행 방법

필요한 것: Node.js 18 이상(사이트 미리 보기·게이트), Python 3(분야 표 확인). API 키 없이 실행됩니다.

```bash
git clone https://github.com/sgustjd2/hangeut.git && cd hangeut

# 1) 사이트 띄우기 → http://localhost:8000/today  (주소에 .html 이 없는 운영과 같은 방식)
node scripts/serve.mjs 8000

# 2) 근거 대조 게이트 자체 시험
node gate/grounding.mjs
# → ✓ grounding selftest 통과

# 3) 후보 하나 검사해 보기
node gate/check.mjs gate/examples/candidate-bad.json  gate/examples/source.txt   # ⛔ 보류: '품절'·'전국'이 출처에 없음
node gate/check.mjs gate/examples/candidate-good.json gate/examples/source.txt   # ✅ 게시 가능
```

내 후보를 검사하려면 `gate/examples/`(가상 예시 입력) 의 JSON 형식(`excerpt`·`verdict`·`article`·`src`)으로 후보를 쓰고, 출처 본문을 텍스트 파일로 저장해 같은 명령에 넣습니다.

## 에이전트 작업 기록

원본 기록(`runs.jsonl` 수집 실행, `restage.jsonl` 재판정, `reviews.jsonl` 사람 결정, `learnings.md` 교훈)은 비공개 운영 저장소에 있고, 요약은 아래와 같습니다.

- 운영: Hermes 로그 2026-06-05부터, 하루 3회 예약 수집 + 매일 재판정
- 2026-11-07 ~ 12-08: 자동 수집 실행 128회 · 검문 통과 후 자동 게시 221건 · 유행 단계 재판정 반영 70건 · 사람이 한 일은 보류 카드 버튼 결정 22회
- 에이전트가 틀린 것을 잡은 기록
  - 2026-10-08 전수 감사: 에이전트가 쓴 설명 182개 중 139개에 출처에 없는 말 → `gate/grounding.mjs` 근거 대조를 게시 전에 넣음
  - 2026-11-25: 출처에 '전국'이 없는데 '전국적 유행'이라고 씀 → 근거 대조가 자동 보류
  - 2026-11-27: 수집 에이전트가 가게 찾기 단계를 '선택'으로 여겨 139건 중 100건에서 건너뜀 → 에이전트 점검 보고로 발견, 가게마다 출처 대조 검사 추가

## 스킬 다시 쓰기 (Hermes)

1. `skills/` 아래 폴더를 내 Hermes 의 `skills/` 로 복사합니다.
2. 스킬 안의 경로 변수를 내 환경에 맞춥니다: `$AZTOMZ_HOME`(데이터·스크립트 저장소), `$HERMES_HOME`, `$DDGS_EXE`(검색 도구 ddgs 경로). 값은 `.env.example` 참고.
3. 분야를 바꾸려면 `scripts/trend_categories.py` 의 `ROTATION` 표만 고칩니다. 같은 스킬 하나(`hangeut-run`)가 표에 적힌 분야를 슬롯마다 돌립니다. 확인: `python3 scripts/trend_categories.py`

스킬이 부르는 수집·게시 스크립트(`auto-build.mjs` 등)는 운영 저장소에 있어 이 공개판에는 없습니다. 공개판에서 바로 돌아가는 검사는 `gate/` 입니다.

## 한계 (수치)

- 새 유행은 슬롯당 3~5건 × 하루 3회 = 하루 최대 15건, 재판정은 하루 5건(416건 한 바퀴 약 83일)
- 근거 대조는 문자열 대조라 '뜻 바꿔치기'·'오래된 출처로 지금 유행이라고 말하기' 같은 의미 오류는 못 잡습니다
- 검색 도구 ddgs 는 비공식 도구라 막히면 공식 검색 API 로 바꿔야 합니다

## 저작권

`LICENSE` 는 코드(`site/` 의 HTML·CSS·JS, `gate/`, `skills/`)에 적용됩니다. `site/data/` 의 트렌드 글과 이미지, 각 출처 링크의 원문은 라이선스 대상이 아니며 저작권은 각 운영자·원저작자에게 있습니다.
