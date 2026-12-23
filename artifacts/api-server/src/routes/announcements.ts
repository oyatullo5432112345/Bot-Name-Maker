import { Router, type IRouter } from "express";
import { query, queryOne } from "../lib/db.js";
import { requireAuth, getAuthUser, schoolOf } from "../modules/auth/session.js";
import { publishAnnouncement, getWebsiteUrl } from "../lib/tg-shared.js";
import { logger } from "../lib/logger.js";

const router: IRouter = Router();

// GET /api/announcements — barcha e'lonlar
router.get("/announcements", requireAuth, async (req, res): Promise<void> => {
  try {
    const user = getAuthUser(req.headers.authorization);
    if (!user) { res.status(401).json({ error: "Autentifikatsiya talab qilinadi" }); return; }

    const mid = schoolOf(user);
    const rows = mid !== null
      ? await query<{
          id: string; title: string; content: string;
          author_name: string; role_filter: string | null;
          pinned: boolean; created_at: string;
        }>(
          `SELECT id, title, content, author_name, role_filter, pinned, priority, created_at
           FROM announcements
           WHERE (role_filter IS NULL OR role_filter = $1 OR role_filter = 'all') AND maktab_id = $2
           ORDER BY pinned DESC, created_at DESC
           LIMIT 50`,
          [user.role, mid]
        )
      : await query<{
          id: string; title: string; content: string;
          author_name: string; role_filter: string | null;
          pinned: boolean; created_at: string;
        }>(
          `SELECT id, title, content, author_name, role_filter, pinned, priority, created_at
           FROM announcements
           WHERE role_filter IS NULL OR role_filter = $1 OR role_filter = 'all'
           ORDER BY pinned DESC, created_at DESC
           LIMIT 50`,
          [user.role]
        );

    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST /api/announcements — yangi e'lon (admin/director/teacher/zavuch)
router.post("/announcements", requireAuth, async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization);
  if (!user) { res.status(401).json({ error: "Autentifikatsiya talab qilinadi" }); return; }

  const allowed = ["admin", "director", "zam_direktor", "zavuch", "teacher", "sinf_rahbari"];
  if (!allowed.includes(String(user.role))) {
    res.status(403).json({ error: "E'lon qo'shish uchun ruxsat yo'q" });
    return;
  }

  const { title, content, role_filter, pinned, priority, publish_telegram } = req.body as {
    title?: string; content?: string; role_filter?: string; pinned?: boolean; priority?: string; publish_telegram?: boolean;
  };

  if (!title?.trim() || !content?.trim()) {
    res.status(400).json({ error: "Sarlavha va matn kiritilishi shart" });
    return;
  }

  const mid = schoolOf(user);

  try {
    const row = await queryOne<{ id: string; created_at: string }>(
      `INSERT INTO announcements (title, content, author_name, author_login, role_filter, pinned, priority, maktab_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, created_at`,
      [
        title.trim(),
        content.trim(),
        user.full_name ?? user.login,
        user.login,
        role_filter ?? null,
        pinned ?? false,
        ["normal", "important", "urgent"].includes(priority ?? "") ? priority : "normal",
        mid ?? 3,
      ]
    );
    res.status(201).json(row);

    // Maktab kanali / ustozlar guruhiga ham chiqaramiz (orqa fonda).
    // Frontend `publish_telegram: false` yuborsa — chiqarilmaydi.
    if (publish_telegram !== false && row) {
      void publishAnnouncement({
        title: title.trim(),
        content: content.trim(),
        authorName: String(user.full_name ?? user.login),
        roleFilter: role_filter ?? null,
        websiteUrl: getWebsiteUrl(),
      })
        .then((n) => (n > 0 ? query("UPDATE announcements SET tg_published = TRUE WHERE id = $1", [row.id]) : null))
        .catch((err) => logger.warn({ err }, "E'lonni Telegramga chiqarishda xato"));
    }
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// DELETE /api/announcements/:id — e'lonni o'chirish
router.delete("/announcements/:id", requireAuth, async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization);
  if (!user) { res.status(401).json({ error: "Autentifikatsiya talab qilinadi" }); return; }

  const canDelete = ["admin", "director"].includes(String(user.role));
  const canDeleteOwn = ["zam_direktor", "zavuch", "teacher", "sinf_rahbari"].includes(String(user.role));

  if (!canDelete && !canDeleteOwn) {
    res.status(403).json({ error: "Ruxsat yo'q" }); return;
  }

  const { id } = req.params;
  const mid = schoolOf(user);

  try {
    if (canDelete) {
      if (mid !== null) await query("DELETE FROM announcements WHERE id = $1 AND maktab_id = $2", [id, mid]);
      else await query("DELETE FROM announcements WHERE id = $1", [id]);
    } else {
      await query("DELETE FROM announcements WHERE id = $1 AND author_login = $2", [id, user.login]);
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// PATCH /api/announcements/:id/pin — pinlash
router.patch("/announcements/:id/pin", requireAuth, async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization);
  if (!user || !["admin", "director"].includes(String(user.role))) {
    res.status(403).json({ error: "Ruxsat yo'q" }); return;
  }

  const { pinned } = req.body as { pinned?: boolean };
  const mid = schoolOf(user);
  try {
    if (mid !== null) await query("UPDATE announcements SET pinned = $1 WHERE id = $2 AND maktab_id = $3", [pinned ?? false, req.params.id, mid]);
    else await query("UPDATE announcements SET pinned = $1 WHERE id = $2", [pinned ?? false, req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
