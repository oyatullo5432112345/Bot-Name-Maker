import { createHash, randomBytes } from "node:crypto";

export const yangiToken = () => randomBytes(24).toString("base64url");
/** Bazada faqat shu iz saqlanadi */
export const tokenHash = (t: string) => createHash("sha256").update(t).digest("hex");
