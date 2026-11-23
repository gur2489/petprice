import type { Metadata } from "next";
import { PostClient } from "./PostClient";

export const metadata: Metadata = { title: "커뮤니티 글", robots: { index: false } };

export default function PostPage() {
  return <PostClient />;
}
