import { requireRole } from "../auth/session.js";

/** Olimpiadani faqat admin va mudir boshqaradi */
export const requireOlympiadAdmin = requireRole("admin", "mudir");
