// 관리자: 신고된 글 목록
import { fail, isAdmin, json, type Ctx } from "../../../server/core";

const SQL = `
SELECT r.target_type AS type, r.target_id AS id, COUNT(*) AS reports, GROUP_CONCAT(DISTINCT r.reason) AS reasons, MAX(r.created_at) AS last,
  CASE r.target_type
    WHEN 'review' THEN (SELECT body FROM reviews WHERE id = r.target_id)
    WHEN 'post' THEN (SELECT title || ' / ' || substr(body, 1, 80) FROM posts WHERE id = r.target_id)
    ELSE (SELECT substr(body, 1, 120) FROM comments WHERE id = r.target_id) END AS text,
  CASE r.target_type
    WHEN 'review' THEN (SELECT hidden FROM reviews WHERE id = r.target_id)
    WHEN 'post' THEN (SELECT hidden FROM posts WHERE id = r.target_id)
    ELSE (SELECT hidden FROM comments WHERE id = r.target_id) END AS hidden,
  CASE r.target_type
    WHEN 'review' THEN (SELECT product_id FROM reviews WHERE id = r.target_id)
    WHEN 'comment' THEN (SELECT post_id FROM comments WHERE id = r.target_id)
    ELSE r.target_id END AS link
FROM reports r GROUP BY r.target_type, r.target_id ORDER BY last DESC LIMIT 100`;

export async function onRequestGet({ env, data }: Ctx): Promise<Response> {
  if (!isAdmin(data.user)) return fail("관리자만 볼 수 있어요", 403);
  const { results } = await env.DB.prepare(SQL).all();
  return json({ items: results });
}
