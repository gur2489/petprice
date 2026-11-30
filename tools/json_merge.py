"""git pull --rebase 중 data/*.json 충돌을 항목 단위로 합친다 (작업들이 같은 파일을 동시에 고칠 때).

예: 성분 채우기 작업이 상품 A 에 ingredientTriedAt 을 넣고, 같은 때 가격 수집이 상품 A 를 숨김(inactive) 처리하면
줄 단위로는 충돌하지만, 항목(키) 단위로 보면 둘 다 살릴 수 있다 (2026-11-30 수집 작업이 충돌 표시째로 올린 일의 재발 방지).

규칙 (3방향 합치기, 기준 = 공통 조상):
- 한쪽만 바꾼 항목은 바꾼 쪽 값
- 양쪽이 같은 항목을 다르게 바꿨으면 지금 올리려는 쪽(이 작업) 값
- products.json 의 상품 목록은 id 로 맞춰 상품마다 합친다 (한쪽에서 새로 생긴 상품은 넣고, 한쪽에서 지웠고 다른 쪽이 안 바꿨으면 지운다)

사용: rebase 가 충돌로 멈춘 상태에서 python tools/json_merge.py → 충돌을 모두 합치고 rebase 를 끝까지 이어 간다.
합칠 수 없는 충돌(JSON 이 아닌 파일 등)이 있으면 1을 돌려준다 (부른 쪽이 rebase --abort).
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
MISSING = object()


def git(*args: str, check: bool = True) -> str:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", check=check).stdout


def stage(n: int, path: str):
    r = subprocess.run(["git", "show", f":{n}:{path}"], cwd=ROOT, capture_output=True)
    return json.loads(r.stdout.decode("utf-8")) if r.returncode == 0 else MISSING


def merge(base, up, mine):
    """up = 이미 main 에 올라간 쪽, mine = 지금 올리려는 이 작업의 변경"""
    if up == mine:
        return up
    if base == up:
        return mine
    if base == mine:
        return up
    if isinstance(up, dict) and isinstance(mine, dict):
        b = base if isinstance(base, dict) else {}
        out = {}
        for k in list(up) + [k for k in mine if k not in up]:
            v = merge(b.get(k, MISSING), up.get(k, MISSING), mine.get(k, MISSING))
            if v is not MISSING:
                out[k] = v
        return out
    if isinstance(up, list) and isinstance(mine, list) and all(isinstance(x, dict) and "id" in x for x in up + mine):
        b = {x["id"]: x for x in (base if isinstance(base, list) else [])}
        u = {x["id"]: x for x in up}
        m = {x["id"]: x for x in mine}
        out = []
        for pid in list(u) + [pid for pid in m if pid not in u]:
            v = merge(b.get(pid, MISSING), u.get(pid, MISSING), m.get(pid, MISSING))
            if v is not MISSING:
                out.append(v)
        return out
    return mine  # 양쪽이 같은 값을 다르게 바꿈: 이 작업 값


def write(path: str, doc) -> None:
    if path == "data/prices.json":
        import collect_prices as cp

        cp.PRICES = ROOT / path
        cp.save_prices(doc)
        return
    indent = 2 if path == "data/products.json" else 1
    (ROOT / path).write_text(json.dumps(doc, ensure_ascii=False, indent=indent) + "\n", encoding="utf-8", newline="\n")


def resolve_once() -> bool:
    conflicted = [p for p in git("diff", "--name-only", "--diff-filter=U").split("\n") if p]
    for path in conflicted:
        if not (path.startswith("data/") and path.endswith(".json")):
            print(f"::error::합칠 수 없는 충돌: {path}")
            return False
        base, up, mine = stage(1, path), stage(2, path), stage(3, path)
        if up is MISSING or mine is MISSING:
            print(f"::error::한쪽에서 지운 파일이라 합치지 않음: {path}")
            return False
        doc = merge(None if base is MISSING else base, up, mine)
        write(path, doc)
        json.loads((ROOT / path).read_text(encoding="utf-8"))
        git("add", path)
        print(f"합침: {path}")
    return True


def rebasing() -> bool:
    gd = Path(git("rev-parse", "--git-dir").strip())
    gd = gd if gd.is_absolute() else ROOT / gd
    return (gd / "rebase-merge").exists() or (gd / "rebase-apply").exists()


def main() -> int:
    for _ in range(50):
        if not rebasing():
            return 0
        if not resolve_once():
            return 1
        r = subprocess.run(["git", "-c", "core.editor=true", "rebase", "--continue"], cwd=ROOT, capture_output=True, text=True,
                           encoding="utf-8", errors="replace", env={**os.environ, "GIT_EDITOR": "true"})
        if r.returncode != 0 and not git("diff", "--name-only", "--diff-filter=U").strip():
            print(r.stdout + r.stderr)
            return 1
    return 1


if __name__ == "__main__":
    sys.exit(main())
