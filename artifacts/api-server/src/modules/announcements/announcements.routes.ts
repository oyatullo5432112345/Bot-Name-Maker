import { Router, type IRouter, type Request } from "express";
import { query, queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { logger } from "../../lib/logger.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { siteUrl } from "../../lib/site-url.js";
import { publishAnnouncement } from "./telegramga.js";
import { isUuid } from "../../lib/uuid.js";
import { getAuthUser, requireAuth, schoolOf } from "../auth/session.js";
import { ANNOUNCEMENT_AUDIENCE as AUDIENCE, ANNOUNCEMENT_MANAGERS as MANAGERS } from "./audience.js";

const router: IRouter = Router();

const AUTHORS = [...MANAGERS, "teacher", "sinf_rahbari", "boshlangich_oqituvchi"];
const EDITORS = ["admin", "director"]; // pinlaydi, birovning e'lonini o'chiradi
const PRIORITIES = ["normal", "important", "urgent"];

function currentUser(req: Request, allowed?: string[]) {
  const u = getAuthUser(req.headers.authorization);
  if (!u) throw new Refusal(401, "Autentifikatsiya talab qilinadi");
  const role = String(u["role"]);
  if (allowed && !allowed.includes(role)) throw new Refusal(403, "Ruxsat yo'q");
  return { role, login: String(u["login"]), name: String(u["full_name"] ?? u["login"]), school: schoolOf(u) };
}

router.get("/announcements", requireAuth, async (req, res): Promise<void> => {
  try {
    const u = currentUser(req);
    const rows = await query<{ author_login: string }>(
      `SELECT id, title, content, author_name, author_login, role_filter, pinned, priority, title_ru, content_ru, ${isoUtc("created_at")} AS created_at
         FROM announcements
        WHERE ($1::int IS NULL OR maktab_id = $1)
          AND ($2 OR author_login = $3 OR role_filter IS NULL OR role_filter = 'all' OR role_filter = ANY($4::text[]))
        ORDER BY pinned DESC, announcements.created_at DESC
        LIMIT 50`,
      [u.school, MANAGERS.includes(u.role), u.login, AUDIENCE[u.role] ?? [u.role]]
    );
    res.json(rows.map(({ author_login, ...a }) => {
      const mine = author_login === u.login;
      return { ...a, mine, can_delete: EDITORS.includes(u.role) || (mine && AUTHORS.includes(u.role)) };
    }));
  } catch (err) {
    replyError(res, err);
  }
});

router.post("/announcements", requireAuth, async (req, res): Promise<void> => {
  try {
    const u = currentUser(req, AUTHORS);
    const body = (req.body ?? {}) as {
      title?: string; content?: string; role_filter?: string; pinned?: boolean; priority?: string; publish_telegram?: boolean; title_ru?: string; content_ru?: string;
    };
    const title = String(body.title ?? "").trim();
    const content = String(body.content ?? "").trim();
    if (!title || !content) throw new Refusal(400, "Sarlavha va matn kiritilishi shart");
    const ru = { title: String(body.title_ru ?? "").trim(), content: String(body.content_ru ?? "").trim() };
    if (!ru.title !== !ru.content) throw new Refusal(400, "Ruscha sarlavha va matnni ikkalasini ham yozing");
    const school = u.school;
    if (school === null) throw new Refusal(400, "Avval yuqoridagi ro'yxatdan maktabni tanlang");
    const roleFilter = body.role_filter && body.role_filter !== "all" ? String(body.role_filter) : null;

    const row = await queryOne<{ id: string; created_at: string }>(
      `INSERT INTO announcements (title, content, author_name, author_login, role_filter, pinned, priority, maktab_id, title_ru, content_ru)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, ${isoUtc("created_at")} AS created_at`,
      [title, content, u.name, u.login, roleFilter, body.pinned === true,
       PRIORITIES.includes(body.priority ?? "") ? body.priority : "normal", school, ru.title || null, ru.content || null]
    );
    res.status(201).json(row);

    // Maktab kanali / ustozlar guruhiga orqa fonda chiqadi, `publish_telegram: false` bo'lsa chiqmaydi
    if (body.publish_telegram !== false && row) {
      void publishAnnouncement({ title, content, ru: ru.title ? ru : null, authorName: u.name, roleFilter, websiteUrl: siteUrl(), maktabId: school })
        .then((n) => (n > 0 ? query("UPDATE announcements SET tg_published = TRUE WHERE id = $1", [row.id]) : null))
        .catch((err) => logger.warn({ err }, "E'lonni Telegramga chiqarishda xato"));
    }
  } catch (err) {
    replyError(res, err);
  }
});

router.delete("/announcements/:id", requireAuth, async (req, res): Promise<void> => {
  try {
    const u = currentUser(req, AUTHORS);
    const { id } = req.params;
    const deleted = isUuid(id) && await queryOne(
      `DELETE FROM announcements
        WHERE id = $1 AND ($2::int IS NULL OR maktab_id = $2) AND ($3 OR author_login = $4) RETURNING id`,
      [id, u.school, EDITORS.includes(u.role), u.login]
    );
    if (!deleted) throw new Refusal(404, "E'lon topilmadi");
    res.json({ success: true });
  } catch (err) {
    replyError(res, err);
  }
});

router.patch("/announcements/:id/pin", requireAuth, async (req, res): Promise<void> => {
  try {
    const u = currentUser(req, EDITORS);
    const { id } = req.params;
    const updated = isUuid(id) && await queryOne(
      "UPDATE announcements SET pinned = $1 WHERE id = $2 AND ($3::int IS NULL OR maktab_id = $3) RETURNING id",
      [req.body?.pinned === true, id, u.school]
    );
    if (!updated) throw new Refusal(404, "E'lon topilmadi");
    res.json({ success: true });
  } catch (err) {
    replyError(res, err);
  }
});

export default router;
