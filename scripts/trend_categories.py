#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
한끗 '요즘 트렌드' 수집 — 요일별 분야 로테이션 (결정적, LLM 없음).
7개 분야를 요일에 하나씩 배정 → 매일 한 분야만 가볍게 수집(전 분야 몰아치기 금지).
일주일이면 전체 1회전.

cron(no-agent) 또는 hangeut-collect/run 에이전트가 '오늘 분야'를 이걸로 확인한다.
펄스(pulse_categories.py)와 별개 — 이건 메인 '요즘 트렌드'용.
"""
import sys
from datetime import datetime, timezone, timedelta

# 월(0) ~ 일(6)
ROTATION = {
    0: "디저트",        # 월
    1: "식당·맛집",     # 화
    2: "카페·핫플",     # 수
    3: "신조어·밈",     # 목
    4: "노래·챌린지",   # 금
    5: "패션",          # 토
    6: "AI 이미지 프롬프트",  # 일
}
WDAY_KR = ["월", "화", "수", "목", "금", "토", "일"]
KST = timezone(timedelta(hours=9))

# 2026-11-08~ 하루 3회 수집(슬롯별 다른 분야). 슬롯 k 분야 = ROTATION[(요일*3 + k) % 7]
# → 하루 3분야, 분야마다 주 3회. 크론: 13:30 슬롯0 · 17:30 슬롯1 · 21:30 슬롯2.
SLOT_TIMES = ["13:30", "17:30", "21:30"]


def slot_category(now, slot):
    return ROTATION[(now.weekday() * len(SLOT_TIMES) + slot) % 7]


def slot_arg(argv):
    """--slot=N 이 있으면 N, 없으면 None."""
    for a in argv:
        if a.startswith("--slot="):
            return int(a.split("=", 1)[1])
    return None


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    if "--selftest" in sys.argv:
        week = [slot_category(datetime(2026, 11, 9 + d, tzinfo=KST), k) for d in range(7) for k in range(3)]
        assert all(week.count(c) == 3 for c in ROTATION.values()), week
        assert all(len(set(week[i:i + 3])) == 3 for i in range(0, 21, 3))
        assert slot_arg(["x", "--slot=2"]) == 2 and slot_arg([]) is None
        print("selftest OK")
        return 0
    now = datetime.now(KST)
    wd = now.weekday()
    slot = slot_arg(sys.argv)
    if slot is not None:  # 에이전트용: 이 슬롯의 분야 한 줄
        print(f"이번 슬롯({SLOT_TIMES[slot]}) 수집 분야: {slot_category(now, slot)}")
        return 0
    print(f"📋 **한끗 — 오늘의 수집 분야**  ({now.strftime('%Y-%m-%d')} {WDAY_KR[wd]})")
    for k, t in enumerate(SLOT_TIMES):
        print(f"  {t} : {slot_category(now, k)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
