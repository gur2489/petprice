"use client";

// 찜 목록을 로그인 계정과 맞춘다 (functions/api/saved.ts).
// - 이 기기에서 이 계정으로 처음 맞출 때: 브라우저 찜 + 계정 찜을 합친다 (어느 쪽도 잃지 않게)
// - 그다음부터: 화면을 열 때 계정 찜을 기준으로 가져오고, 바꾸면 1.5초 뒤 계정에 저장한다
//   (매번 합치면 다른 기기에서 뺀 상품이 다시 살아난다)
// 로그인하지 않았으면 지금처럼 브라우저에만 저장한다.
import { useEffect, useRef } from "react";
import { setSaved, useSaved } from "./CompareButton";
import { api, useMe } from "@/lib/community";

const FLAG = "petprice.savedSyncedFor";

export function SavedSync() {
  const { me } = useMe();
  const ids = useSaved();
  const ready = useRef<number | null>(null);
  const last = useRef<string>("");

  useEffect(() => {
    if (!me || ready.current === me.id) return;
    let live = true;
    api<{ ids: string[] }>("/api/saved")
      .then(async ({ ids: server }) => {
        if (!live) return;
        let first = true;
        try {
          first = localStorage.getItem(FLAG) !== String(me.id);
        } catch {
          /* 저장이 막혀 있으면 합친다 */
        }
        const local = ids;
        const next = first ? [...new Set([...local, ...server])] : server;
        last.current = JSON.stringify(next);
        setSaved(next);
        if (first) {
          await api("/api/saved", { method: "PUT", body: { ids: next } });
          try {
            localStorage.setItem(FLAG, String(me.id));
          } catch {
            /* 다음에 다시 합친다 */
          }
        }
        ready.current = me.id;
      })
      .catch(() => {
        /* 다음 화면에서 다시 시도 */
      });
    return () => {
      live = false;
    };
    // ids 는 처음 맞출 때 한 번만 읽는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  useEffect(() => {
    if (!me || ready.current !== me.id) return;
    const key = JSON.stringify(ids);
    if (key === last.current) return;
    const t = setTimeout(() => {
      last.current = key;
      api("/api/saved", { method: "PUT", body: { ids } }).catch(() => {
        last.current = "";
      });
    }, 1500);
    return () => clearTimeout(t);
  }, [ids, me]);

  return null;
}
