// 브라우저(localStorage)에 상품 ID 목록을 저장하는 작은 저장소. 비교함·찜·최근 본 상품이 같이 쓴다.
// 저장이 막힌 브라우저(사생활 보호 모드 등)에서는 이번 화면에서만 유지된다.

export type ListStore = {
  max: number;
  get: () => string[];
  set: (ids: string[]) => void;
  subscribe: (l: () => void) => () => void;
  serverSnapshot: () => string[];
};

const EMPTY: string[] = [];

export function createListStore(key: string, max: number): ListStore {
  const listeners = new Set<() => void>();
  let snapshot: string[] | null = null;

  const read = (): string[] => {
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? "[]");
      return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, max) : [];
    } catch {
      return [];
    }
  };

  return {
    max,
    get: () => (snapshot ??= read()),
    set(ids) {
      const next = [...new Set(ids)].slice(0, max);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // 저장 실패 시 메모리에만 둔다
      }
      snapshot = next;
      listeners.forEach((l) => l());
    },
    subscribe(l) {
      listeners.add(l);
      // 다른 탭에서 바꾼 내용도 반영한다
      const onStorage = (e: StorageEvent) => {
        if (e.key === key) {
          snapshot = read();
          l();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(l);
        window.removeEventListener("storage", onStorage);
      };
    },
    serverSnapshot: () => EMPTY,
  };
}
