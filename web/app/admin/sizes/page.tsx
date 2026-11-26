import type { Metadata } from "next";
import { SizesClient } from "./SizesClient";

export const metadata: Metadata = {
  title: "용량 확인 (관리자)",
  robots: { index: false, follow: false },
};

export default function SizesPage() {
  return <SizesClient />;
}
