"use client";

import { useRef } from "react";

/**
 * 가로로 넘기는 줄. 터치는 브라우저가 알아서 스크롤하고, 마우스는 끌어서 넘길 수 있게 한다.
 * 끌다가 놓았을 때 상품 링크가 눌리지 않도록 막는다.
 */
export function DragRail({
  className = "",
  children,
  railRef,
}: {
  className?: string;
  children: React.ReactNode;
  /** 바깥에서 스크롤 위치를 읽거나 움직여야 할 때 (예: 자동으로 넘어가는 배너) */
  railRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const ownRef = useRef<HTMLDivElement>(null);
  const ref = railRef ?? ownRef;
  const drag = useRef({ active: false, startX: 0, startLeft: 0, moved: false });

  return (
    <div
      ref={ref}
      className={`rail cursor-grab active:cursor-grabbing ${className}`}
      onPointerDown={(e) => {
        if (e.pointerType !== "mouse" || !ref.current) return;
        drag.current = { active: true, startX: e.clientX, startLeft: ref.current.scrollLeft, moved: false };
      }}
      onPointerMove={(e) => {
        const el = ref.current;
        const d = drag.current;
        if (!d.active || !el) return;
        const dx = e.clientX - d.startX;
        if (!d.moved && Math.abs(dx) > 5) {
          d.moved = true;
          el.setPointerCapture(e.pointerId);
          el.style.scrollSnapType = "none"; // 끄는 동안은 칸 맞춤을 끈다
        }
        if (d.moved) el.scrollLeft = d.startLeft - dx;
      }}
      onPointerUp={(e) => {
        const el = ref.current;
        if (!el || !drag.current.active) return;
        drag.current.active = false;
        if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
        el.style.scrollSnapType = "";
      }}
      onPointerCancel={() => {
        drag.current.active = false;
        if (ref.current) ref.current.style.scrollSnapType = "";
      }}
      onClickCapture={(e) => {
        // 끌었다 놓은 경우에는 링크 이동을 막는다
        if (drag.current.moved) {
          e.preventDefault();
          e.stopPropagation();
          drag.current.moved = false;
        }
      }}
      onDragStart={(e) => e.preventDefault()}
    >
      {children}
    </div>
  );
}
