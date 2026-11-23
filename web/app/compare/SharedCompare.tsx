"use client";

import { useEffect, useState } from "react";
import { COMPARE_MAX, setCompare } from "@/components/CompareButton";

/** 공유받은 비교 링크(/compare/?ids=a,b,c)를 열면 그 상품들을 비교함에 담는다 */
export function SharedCompare() {
  const [shared, setShared] = useState(false);
  useEffect(() => {
    const ids = new URLSearchParams(location.search).get("ids");
    if (!ids) return;
    const list = ids.split(",").filter((x) => /^\w+$/.test(x)).slice(0, COMPARE_MAX);
    if (!list.length) return;
    setCompare(list);
    // 새로 고쳐도 다시 덮어쓰지 않게 주소에서 지운다
    history.replaceState(null, "", "/compare/");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 주소의 공유 정보를 처음 한 번만 반영
    setShared(true);
  }, []);
  return shared ? (
    <p className="rounded-2xl bg-mint-soft px-4 py-3 text-sm font-semibold text-mint">공유받은 비교예요. 비교함에 담아 두었어요.</p>
  ) : null;
}
