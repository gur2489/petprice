import fs from "node:fs";
import path from "node:path";

export const dynamic = "force-static";

// 관리자 상품 추가 목록 (data/add-todo.json, tools/make_add_todo.py 가 만든다):
// - catalog: 성분표가 있는 어바웃펫 목록 제품 중 아직 쿠팡에서 찾지 않은 것 (추가하면 성분이 자동으로 채워질 가능성이 높다)
// - query: 쿠팡 기준으로 찾으려던 검색어 (브랜드별·분류별)
// 링크는 쿠팡 검색 화면이다. 관리자가 맞는 상품을 열고 확장 프로그램에서 [멍냥밥에 추가]를 누른다.
export function GET() {
  const file = path.join(process.cwd(), "..", "data", "add-todo.json");
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf-8")) : { catalog: [], queries: [] };
  return Response.json(data);
}
