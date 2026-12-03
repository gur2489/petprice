"""가격 수집 작업이 끝나면 결과를 메일로 보낸다 (쿠팡 API를 부르지 않음, 저장소 파일만 읽음).

필요한 GitHub secrets (없으면 보내지 않고 화면에만 출력):
  REPORT_GMAIL_USER      보내는 Gmail 주소
  REPORT_GMAIL_PASSWORD  그 계정의 앱 비밀번호 (Google 계정 → 보안 → 2단계 인증 → 앱 비밀번호)
  REPORT_TO              받는 주소
작업 결과는 환경 변수 COLLECT_RESULT, DEPLOY_RESULT, RUN_URL 로 받는다.
"""
from __future__ import annotations

import json
import os
import re
import smtplib
import subprocess
import sys
from email.mime.text import MIMEText
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import collect_prices  # noqa: E402
import coupang_api  # noqa: E402
import image_nutrition  # noqa: E402

# 성분이 이미지로만 있는 새 사료가 이만큼 쌓이면 메일 제목에 알린다 (2026-12-03: 자동 API 읽기는 비용 때문에 끄고,
# 사용자가 Claude Code 세션에 "이미지 성분 읽어줘"라고 요청하면 세션에서 직접 읽기로 함)
IMAGE_ASK_AT = 10

DATA = Path(__file__).resolve().parent.parent / "data"
RESULT_KO = {"success": "성공", "failure": "실패", "cancelled": "취소됨", "skipped": "건너뜀", "": "알 수 없음"}


def load(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def old_products() -> list[dict]:
    """24시간 전 커밋의 상품 목록 (비교용)."""
    try:
        rev = subprocess.run(["git", "rev-list", "-1", "--before=24 hours ago", "HEAD"], capture_output=True, text=True, check=True).stdout.strip()
        if not rev:
            return []
        raw = subprocess.run(["git", "show", f"{rev}:data/products.json"], capture_output=True, check=True).stdout
        return json.loads(raw.decode("utf-8")).get("products", [])
    except (subprocess.CalledProcessError, ValueError):
        return []


def build() -> tuple[str, str]:
    today = collect_prices.today_kst()
    collect = os.environ.get("COLLECT_RESULT", "")
    deploy = os.environ.get("DEPLOY_RESULT", "")
    products = load(DATA / "products.json").get("products", [])
    prices = load(DATA / "prices.json").get("products", {})
    state = collect_prices.load_state(today)
    until = coupang_api.blocked_until()
    block = load(DATA / "coupang-api-block.json")

    active = [p for p in products if not p.get("inactive")]
    seen_today = [pid for pid, x in prices.items() if x.get("seen") == today]
    api_today = [pid for pid in seen_today if prices[pid].get("via") == "api"]
    changed = [pid for pid in seen_today if prices[pid].get("h") and prices[pid]["h"][-1][0] == today and len(prices[pid]["h"]) > 1]

    old = {p["id"]: p for p in old_products()}
    now = {p["id"]: p for p in products}
    added = [p for pid, p in now.items() if old and pid not in old]
    removed = [p for pid, p in old.items() if pid not in now]
    newly_hidden = [p for pid, p in now.items() if p.get("inactive") and old.get(pid) and not old[pid].get("inactive")]
    revived = [p for pid, p in now.items() if not p.get("inactive") and old.get(pid, {}).get("inactive")]

    ok = collect == "success" and not until
    lines = [
        f"멍냥밥 수집 결과 ({today})",
        "",
        f"■ 작업: 수집 {RESULT_KO.get(collect, collect)} · 배포 {RESULT_KO.get(deploy, deploy)}",
    ]
    if until:
        lines.append(f"■ 쿠팡 API: 막힘 ({until:%m-%d %H:%M}까지) — 그때까지 쿠팡 API를 부르지 않습니다")
        strikes = re.search(r"현재\s*(\d+)회\s*초과", block.get("message", ""))
        if strikes:
            lines.append(f"   쿠팡 경고 누적: {strikes.group(1)}회 / 3회")
    else:
        lines.append("■ 쿠팡 API: 정상 (차단 기록 없음)")
    lines += [
        f"■ 오늘 가격 확인: 판매 중 {len(active)}개 중 {sum(1 for p in active if p['id'] in set(state.get('done', [])))}개 {'(전체 완료)' if state.get('complete') else '(아직 진행 중)'}",
        f"   API로 확인 {len(api_today)}개 · 가격이 바뀐 상품 {len(changed)}개",
        f"■ 상품 수: 전체 {len(products)}개 (보이는 상품 {len(active)}개, 숨김 {len(products) - len(active)}개)",
        "   " + " · ".join(f"{label} {sum(1 for p in active if p['category'].endswith(k))}개"
                          for k, label in (("food", "사료"), ("supplement", "영양제"), ("treat", "간식"), ("goods", "용품"))),
    ]
    if old:
        lines.append(f"■ 지난 24시간: 새로 등록 {len(added)}개 · 숨김 {len(newly_hidden)}개 · 다시 보임 {len(revived)}개 · 삭제 {len(removed)}개")
        for title, group in (("새로 등록", added), ("숨김", newly_hidden)):
            if group:
                lines.append(f"   [{title}] " + ", ".join(p["name"] for p in group[:15]) + (f" 외 {len(group) - 15}개" if len(group) > 15 else ""))
    started = os.environ.get("COLLECT_STARTED", "")
    if started.isdigit():
        import datetime as _dt
        t0 = _dt.datetime.fromtimestamp(int(started), _dt.timezone(_dt.timedelta(hours=9)))
        mins = (_dt.datetime.now(_dt.timezone.utc) - t0).total_seconds() / 60
        lines.append(f"■ 이 실행: {t0:%m-%d %H:%M} 시작 · 메일까지 {mins:.0f}분 (가격 다시 확인은 매시간 따로 돌고 메일은 하루 한 번)")
    mk = state.get("missKinds") or {}
    if mk:
        lines.append(f"■ 오늘 쿠팡 검색에서 못 찾은 상품: 같은 상품이 다른 옵션(용량·맛)으로만 나옴 {len(mk.get('otherOption', []))}개 · 검색에 아예 없음 {len(mk.get('notFound', []))}개")
    if state.get("revived"):
        lines.append(f"■ 검색에서 못 찾아 숨겼다가 다시 찾아 되살린 상품: {state['revived']}개")
    if state.get("linkChecked"):
        lines.append(f"■ 링크 점검: 가격을 읽는 쿠팡 옵션과 링크가 맞지 않거나 확인 기록이 없던 {state['linkChecked']}개의 링크를 다시 만듦")
    if state.get("refreshed"):
        lines.append(f"   오늘 전체 확인 뒤 다시 확인한 가격: {state['refreshed']}건")
    img_wait = None
    try:
        img_wait = len(image_nutrition.targets(*image_nutrition.products_doc()[:1], image_nutrition.load_record()))
    except Exception as e:  # 메일은 이것 때문에 실패하지 않게
        lines.append(f"■ 이미지 성분 대기 수를 세지 못함: {e}")
    if img_wait is not None:
        tip = " → Claude Code 에 \"이미지 성분 읽어줘\"라고 요청할 때예요" if img_wait >= IMAGE_ASK_AT else f" ({IMAGE_ASK_AT}개 쌓이면 제목에 알려 드려요)"
        lines.append(f"■ 성분이 상세 이미지에만 있는 새 사료: {img_wait}개{tip}")
    lines += ["", f"작업 기록: {os.environ.get('RUN_URL', '')}", "사이트: https://mnbap.com"]

    head = "시험 메일" if collect == "시험 발송" else "정상" if ok and state.get("complete") else ("쿠팡 API 막힘" if until else ("진행 중" if collect == "success" else "확인 필요"))
    subject = f"[멍냥밥] {today} 수집 {head} · 가격 {sum(1 for p in active if p['id'] in set(state.get('done', [])))}/{len(active)}"
    return subject, "\n".join(lines)


def main() -> int:
    subject, body = build()
    print(subject)
    print(body)
    user, password, to = (os.environ.get(k, "").strip() for k in ("REPORT_GMAIL_USER", "REPORT_GMAIL_PASSWORD", "REPORT_TO"))
    if not (user and password and to):
        missing = [k for k, v in (("REPORT_GMAIL_USER", user), ("REPORT_GMAIL_PASSWORD", password), ("REPORT_TO", to)) if not v]
        print(f"\n메일 설정(secrets)이 없어 보내지 않았습니다: {', '.join(missing)}")
        return 1 if os.environ.get("REPORT_REQUIRE") == "1" else 0
    msg = MIMEText(body, "plain", "utf-8")
    msg["Subject"] = subject
    msg["From"] = user
    msg["To"] = to
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=30) as s:
        s.login(user, password.replace(" ", ""))
        s.send_message(msg)
    print("\n메일을 보냈습니다.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
