// 상품 후기: 목록·요약(GET ?productId=), 쓰기·고치기(POST)
import { ID_RE, checkText, fail, isAdmin, json, needUser, overLimit, readBody, type Ctx } from "../../../server/core";

type Row = {
  id: number;
  user_id: number;
  nickname: string;
  liking: string;
  stool: string;
  allergy: number;
  body: string;
  pet_species: string | null;
  pet_months: number | null;
  pet_size: string | null;
  hidden: number;
  updated_at: string;
};

export async function onRequestGet({ request, env, data }: Ctx): Promise<Response> {
  const productId = new URL(request.url).searchParams.get("productId") ?? "";
  if (!ID_RE.test(productId)) return fail("상품 정보가 올바르지 않아요");
  const me = data.user;
  const { results } = await env.DB.prepare(
    `SELECT r.id, r.user_id, u.nickname, r.liking, r.stool, r.allergy, r.body, r.pet_species, r.pet_months, r.pet_size, r.hidden, r.updated_at
     FROM reviews r JOIN users u ON u.id = r.user_id
     WHERE r.product_id = ? AND (r.hidden = 0 OR r.user_id = ? OR ?)
     ORDER BY r.updated_at DESC LIMIT 100`,
  )
    .bind(productId, me?.id ?? 0, isAdmin(me) ? 1 : 0)
    .all<Row>();

  const visible = results.filter((r) => !r.hidden);
  const count = (k: "liking" | "stool", v: string) => visible.filter((r) => r[k] === v).length;
  const summary = {
    n: visible.length,
    liking: { good: count("liking", "good"), ok: count("liking", "ok"), bad: count("liking", "bad") },
    stool: { good: count("stool", "good"), soft: count("stool", "soft"), bad: count("stool", "bad") },
    allergy: visible.filter((r) => r.allergy).length,
  };
  const reviews = results.map(({ user_id, ...r }) => ({ ...r, mine: user_id === me?.id }));
  return json({ summary, reviews });
}

type Body = {
  productId?: string;
  liking?: string;
  stool?: string;
  allergy?: boolean;
  body?: string;
  pet?: { species?: string; months?: number; size?: string } | null;
};

export async function onRequestPost(ctx: Ctx): Promise<Response> {
  const u = needUser(ctx);
  if (u instanceof Response) return u;
  const b = await readBody<Body>(ctx.request);
  if (!b || !ID_RE.test(b.productId ?? "")) return fail("상품 정보가 올바르지 않아요");
  if (!["good", "ok", "bad"].includes(b.liking ?? "")) return fail("잘 먹는지 골라 주세요");
  if (!["good", "soft", "bad"].includes(b.stool ?? "")) return fail("변 상태를 골라 주세요");
  const text = (b.body ?? "").trim();
  if (text) {
    const err = checkText(text, "후기", 2, 300);
    if (err) return fail(err);
  }
  if (await overLimit(ctx.env, "reviews", u.id, 20)) return fail("오늘은 후기를 더 쓸 수 없어요. 내일 다시 써 주세요", 429);

  const pet = b.pet ?? null;
  const species = pet && ["dog", "cat"].includes(pet.species ?? "") ? pet.species : null;
  const months = pet && Number.isInteger(pet.months) && pet.months! >= 0 && pet.months! < 360 ? pet.months : null;
  const size = pet && ["small", "medium", "large"].includes(pet.size ?? "") ? pet.size : null;

  await ctx.env.DB.prepare(
    `INSERT INTO reviews (product_id, user_id, liking, stool, allergy, body, pet_species, pet_months, pet_size)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (product_id, user_id) DO UPDATE SET
       liking = excluded.liking, stool = excluded.stool, allergy = excluded.allergy, body = excluded.body,
       pet_species = excluded.pet_species, pet_months = excluded.pet_months, pet_size = excluded.pet_size,
       updated_at = datetime('now')`,
  )
    .bind(b.productId, u.id, b.liking, b.stool, b.allergy ? 1 : 0, text, species, months, size)
    .run();
  return json({ ok: true });
}
