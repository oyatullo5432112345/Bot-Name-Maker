import { Router } from "express";

/** Bot server ochilgandan keyin ulanadi. Joyi app.ts da oldindan band qilinadi: aks holda "Bunday manzil yo'q" uni to'sib qo'yadi */
export const BOT_YOLI = "/api/telegram/webhook";
export const botYoli: Router = Router();
