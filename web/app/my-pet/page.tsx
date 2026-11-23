import type { Metadata } from "next";
import { MyPetClient } from "./MyPetClient";

export const metadata: Metadata = {
  title: "마이펫 맞춤 사료",
  description: "우리 아이의 나이·몸무게·알레르기·건강 고민을 등록하면 성분표로 맞는 사료를 골라 드려요.",
  robots: { index: false },
};

export default function MyPetPage() {
  return <MyPetClient />;
}
