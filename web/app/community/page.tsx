import type { Metadata } from "next";
import { CommunityClient } from "./CommunityClient";

export const metadata: Metadata = {
  title: "커뮤니티",
  description: "강아지·고양이 사료 고민, 질문, 우리 아이 자랑을 나누는 반려인 커뮤니티예요.",
  alternates: { canonical: "/community/" },
};

export default function CommunityPage() {
  return <CommunityClient />;
}
