import type { Metadata } from "next";
import { CompareBoard } from "@/components/CompareBoard";
import { SharedCompare } from "./SharedCompare";

export const metadata: Metadata = { title: "성분 비교", robots: { index: false } };

export default function ComparePage() {
  return (
    <div className="min-h-full space-y-4 px-5 py-6">
      <h1 className="text-[26px] font-black tracking-tight">성분 비교</h1>
      <SharedCompare />
      <CompareBoard variant="page" />
    </div>
  );
}
