"""가격 알림(웹 푸시) 발송 — GitHub Actions price-alerts.yml 이 하루 두 번(12:10·19:10, Cloudflare 크론이 시작) 실행한다.

쿠팡 API는 부르지 않는다. 사이트가 빌드 때 만든 가격 요약(/price-index.json)과 사이트 DB의 알림 신청(/api/alerts/queue)만 읽는다.

알림 조건 (상품마다)
  - target: 지금 가격 ≤ 신청한 목표 가격
  - low:    사이트의 '평소보다 싸지면' 기준(lib/data.ts isAlertLow)을 price-index.json 의 low 값으로 그대로 쓴다
            (판매 조건을 바꾼 뒤 기록 7일 이상, 평균보다 3~40% 쌈)
  - 가격이 오늘 8시간 안에 확인된 것만 (오래된 가격으로 알리지 않는다)
  - 같은 상품은 7일에 한 번. 그 사이 마지막 알림 가격보다 더 내려가면 다시 보낸다
  - 한 사람에게 한 번에 3개까지 (할인 폭이 큰 순)
지키는 것
  - 밤 9시~아침 8시(한국)에는 보내지 않는다 (광고성 정보 야간 전송 제한). 이 시간에 실행되면 그냥 끝낸다
  - 알림에는 우리 사이트 상품 페이지 주소만 넣는다 (쿠팡 링크 없음)
  - 제목 앞 "(광고)" 와 끄는 방법 안내: 가격 알림이 광고성 정보인지 확실하지 않아 안전한 쪽으로 붙인다 (AD_PREFIX)
  - 푸시 서비스가 404·410 으로 답한 기기는 지운다 (사용자가 알림을 끈 것)

환경 변수: MNBAP_ADMIN_TOKEN(관리자 키), VAPID_PRIVATE_KEY(웹 푸시 비공개 키)
  python tools/send_alerts.py --dry-run   보낼 내용만 보여 주고 보내지도 기록하지도 않는다
  python tools/send_alerts.py --test-user 1   그 사람 기기에만 "알림 시험"을 보낸다 (조건·7일 제한 무시, 보낸 기록은 남기지 않음.
                                              광고가 아니라 도착 확인용이라 "(광고)"를 붙이지 않는다)
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
import urllib.request

SITE = os.environ.get("MNBAP_SITE", "https://mnbap.com")
KST = dt.timezone(dt.timedelta(hours=9))
AD_PREFIX = "(광고) "
COOLDOWN_DAYS = 7
FRESH_HOURS = 8
PER_USER = 3
MAX_PER_RUN = 3000
SEND_START, SEND_END = dt.time(8, 0), dt.time(20, 50)
UA = "mnbap-alerts (+https://mnbap.com)"


def get_json(url: str, token: str | None = None) -> dict:
    req = urllib.request.Request(url, headers={"user-agent": UA, **({"authorization": f"Bearer {token}"} if token else {})})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))


def post_json(url: str, body: dict, token: str) -> dict:
    req = urllib.request.Request(
        url, data=json.dumps(body).encode("utf-8"), method="POST",
        headers={"user-agent": UA, "content-type": "application/json", "authorization": f"Bearer {token}"},
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))


def won(n: int) -> str:
    return f"{n:,}원"


def short(name: str, n: int = 28) -> str:
    return name if len(name) <= n else name[: n - 1] + "…"


def fresh(p: dict, now: dt.datetime) -> bool:
    if p.get("asOf") != now.date().isoformat():
        return False
    t = p.get("asOfTime")
    if not t:
        return True
    h, m = map(int, t.split(":"))
    seen = now.replace(hour=h, minute=m, second=0, microsecond=0)
    return (now - seen) <= dt.timedelta(hours=FRESH_HOURS)


def parse_utc(s: str | None) -> dt.datetime | None:
    if not s:
        return None
    try:
        return dt.datetime.strptime(s, "%Y-%m-%d %H:%M:%S").replace(tzinfo=dt.timezone.utc)
    except ValueError:
        return None


def pick(alert: dict, p: dict, now: dt.datetime) -> tuple[str, float] | None:
    """보낼 이유와 정렬 점수(할인 폭). 보내지 않으면 None"""
    cur = int(p["current"])
    reasons = []
    if alert.get("target") and cur <= int(alert["target"]):
        reasons.append((f"목표 {won(int(alert['target']))} 이하가 됐어요", 100.0))
    if alert.get("low") and p.get("low"):
        pct = -float(p.get("vsAvg") or 0)
        reasons.append((f"평소보다 {round(pct)}% 싸요", pct))
    if not reasons:
        return None
    last = parse_utc(alert.get("lastSentAt"))
    if last and now - last < dt.timedelta(days=COOLDOWN_DAYS):
        lp = alert.get("lastSentPrice")
        if not lp or cur >= int(lp):
            return None  # 7일 안에 보냈고 그때보다 싸지지 않았다
    text, score = max(reasons, key=lambda r: r[1])
    return text, score


def push(sub: dict, payload: str) -> str:
    """한 기기로 보내기 → "ok" | "dead"(404·410: 사용자가 알림을 끔) | "failed" """
    from pywebpush import WebPushException, webpush  # GitHub 작업에서만 설치한다

    try:
        webpush(
            subscription_info={"endpoint": sub["endpoint"], "keys": {"p256dh": sub["p256dh"], "auth": sub["auth"]}},
            data=payload,
            vapid_private_key=os.environ["VAPID_PRIVATE_KEY"],
            vapid_claims={"sub": SITE},
            ttl=6 * 3600,  # 6시간 안에 기기에 닿지 않으면 버린다 (밤에 늦게 뜨지 않게)
            timeout=15,
        )
        return "ok"
    except WebPushException as e:
        code = getattr(e.response, "status_code", None)
        print(f"  기기 발송 실패 {code}: {str(e)[:120]}")
        return "dead" if code in (404, 410) else "failed"
    except Exception as e:  # 네트워크 오류 등
        print(f"  기기 발송 실패: {str(e)[:120]}")
        return "failed"


def send_test(users: list, user_id: int, token: str) -> int:
    u = next((x for x in users if x["userId"] == user_id), None)
    if not u:
        print(f"사람 {user_id}: 알림을 신청했고 기기가 등록된 기록이 없습니다 (가격 알림을 하나 이상 신청해야 목록에 나옵니다).")
        return 1
    payload = json.dumps({"title": "멍냥밥 알림 시험", "body": "가격 알림이 이 기기에 잘 도착했어요. 실제 알림은 신청한 조건이 맞을 때 보내 드려요.", "url": "/alerts/", "tag": "alert-test"}, ensure_ascii=False)
    res = {s["endpoint"]: push(s, payload) for s in u["subs"]}
    r = post_json(f"{SITE}/api/alerts/sent", {"sent": [], "ok": [e for e, v in res.items() if v == "ok"], "failed": [e for e, v in res.items() if v == "failed"], "dead": [e for e, v in res.items() if v == "dead"]}, token)
    print(f"알림 시험: 기기 {len(res)}대 → {list(res.values())} (기록 {r})")
    return 0 if "ok" in res.values() else 1


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force-time", action="store_true", help="시험용: 보내는 시간대 검사를 건너뛴다 (실제 발송에는 쓰지 않는다)")
    ap.add_argument("--test-user", type=int, help="이 사람 기기에만 알림 시험을 보낸다")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    now = dt.datetime.now(KST)
    if not args.force_time and not (SEND_START <= now.time() <= SEND_END):
        print(f"지금은 {now:%H:%M}(한국) — 밤 9시~아침 8시에는 보내지 않아 끝냅니다.")
        return 0
    token = os.environ.get("MNBAP_ADMIN_TOKEN")
    if not token:
        print("::error::MNBAP_ADMIN_TOKEN 이 없습니다.")
        return 1

    index = get_json(f"{SITE}/price-index.json")
    users = get_json(f"{SITE}/api/alerts/queue", token)["users"]
    print(f"가격 요약 {len(index)}개, 알림 받을 사람 {len(users)}명 (알림 {sum(len(u['alerts']) for u in users)}개, 기기 {sum(len(u['subs']) for u in users)}대)")

    if args.test_user:
        return send_test(users, args.test_user, token)

    plan = []  # (user, alert, product, text)
    skipped = {"없는 상품": 0, "오래된 가격": 0}
    for u in users:
        cands = []
        for a in u["alerts"]:
            p = index.get(a["productId"])
            if not p:
                skipped["없는 상품"] += 1
                continue
            if not fresh(p, now):
                skipped["오래된 가격"] += 1
                continue
            r = pick(a, p, dt.datetime.now(dt.timezone.utc))
            if r:
                cands.append((r[1], a, p, r[0]))
        cands.sort(key=lambda x: -x[0])
        for _, a, p, text in cands[:PER_USER]:
            plan.append((u, a, p, text))
    plan = plan[:MAX_PER_RUN]
    print(f"보낼 알림 {len(plan)}개 (건너뜀: {skipped})")

    if args.dry_run:
        for u, a, p, text in plan[:30]:
            print(f"  [{u['userId']}] {short(p['name'])} {won(int(p['current']))} — {text} (기기 {len(u['subs'])}대)")
        return 0
    if not plan:
        return 0

    if not os.environ.get("VAPID_PRIVATE_KEY"):
        print("::error::VAPID_PRIVATE_KEY 가 없습니다.")
        return 1
    ok, failed, dead, sent = set(), set(), set(), []
    for u, a, p, text in plan:
        payload = json.dumps({
            "title": f"{AD_PREFIX}멍냥밥 · {short(p['name'], 24)}",
            "body": f"{text} · 지금 {won(int(p['current']))}\n알림 끄기: 멍냥밥 › 가격 알림",
            "url": f"/p/{a['productId']}/?from=alert",
            "tag": f"alert-{a['productId']}",
            "image": p.get("image") or None,
        }, ensure_ascii=False)
        delivered = False
        for s in u["subs"]:
            if s["endpoint"] in dead:
                continue
            res = push(s, payload)
            {"ok": ok, "dead": dead, "failed": failed}[res].add(s["endpoint"])
            delivered = delivered or res == "ok"
        if delivered:
            sent.append({"userId": u["userId"], "productId": a["productId"], "price": int(p["current"])})
    ok -= dead
    failed -= ok | dead
    r = post_json(f"{SITE}/api/alerts/sent", {"sent": sent, "ok": sorted(ok), "failed": sorted(failed), "dead": sorted(dead)}, token)
    print(f"보냄 {len(sent)}개 (기기 정상 {len(ok)}, 실패 {len(failed)}, 끊김 {len(dead)}) → 기록 {r}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
