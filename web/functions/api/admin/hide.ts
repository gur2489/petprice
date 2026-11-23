// 관리자: 숨기기 / 다시 보이기
import { fail, isAdmin, json, readBody, type Ctx } from "../../../server/core";

const TABLE = { review: "reviews", post: "posts", comment: "comments" } as const;

export async function onRequestPost(ctx: Ctx): Promise<Response> {
  if (!isAdmin(ctx.data.user)) return fail("관리자만 할 수 있어요", 403);
  const b = await readBody<{ type?: keyof typeof TABLE; id?: number; hidden?: boolean }>(ctx.request);
  if (!b?.type || !(b.type in TABLE) || !Number.isInteger(b.id)) return fail("대상을 찾지 못했어요");
  await ctx.env.DB.prepare(`UPDATE ${TABLE[b.type]} SET hidden = ? WHERE id = ?`).bind(b.hidden ? 1 : 0, b.id).run();
  return json({ ok: true });
}
