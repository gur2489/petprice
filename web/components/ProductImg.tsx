"use client";

import { useState } from "react";
import { sizedImage } from "@/lib/image";

/**
 * 상품 사진 한 장. 사진을 그리는 곳은 모두 이 컴포넌트를 쓴다.
 * - 이미지 서버에 우리 사이트 주소를 보내지 않는다 (referrerPolicy: no-referrer)
 * - 이미지가 깨지면(출처에서 막거나 지워지면) 빈 칸 대신 발자국 그림을 보여 준다
 * 쿠팡 API 승인 후에는 데이터의 image 가 쿠팡 이미지로 바뀌므로 이 컴포넌트는 그대로 쓴다.
 */
export function ProductImg({
  src,
  size,
  className = "",
  eager = false,
}: {
  src: string | null | undefined;
  size: "xs" | "sm" | "md" | "lg";
  className?: string;
  eager?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <span aria-hidden className={`flex items-center justify-center bg-surface-2 text-muted/50 ${className}`}>
        <svg viewBox="0 0 32 32" className="h-1/3 w-1/3" fill="currentColor">
          <ellipse cx="16" cy="20" rx="5.2" ry="4.3" />
          <circle cx="9.6" cy="13.2" r="2.4" />
          <circle cx="13.8" cy="9.4" r="2.4" />
          <circle cx="18.2" cy="9.4" r="2.4" />
          <circle cx="22.4" cy="13.2" r="2.4" />
        </svg>
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 정적 사이트라 원본 썸네일을 그대로 쓴다
    <img
      src={sizedImage(src, size)}
      alt=""
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className={`object-contain ${className}`}
    />
  );
}
