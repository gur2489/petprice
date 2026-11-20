import type { Metadata } from "next";
import { CompareClient } from "./CompareClient";

export const metadata: Metadata = { title: "성분 비교", robots: { index: false } };

export default function ComparePage() {
  return (
    <div className="min-h-full space-y-4 bg-surface px-4 py-5">
      <h1 className="text-xl font-extrabold">성분 비교</h1>
      <CompareClient />
    </div>
  );
}
