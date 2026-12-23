import { Router, type IRouter } from "express";
import { getRoleVideoUrls } from "../../bot/settings.js";

const router: IRouter = Router();

router.get("/settings/role-videos", (_req, res): void => {
  const urls = getRoleVideoUrls();
  res.json({
    student: urls.student ?? "",
    teacher: urls.teacher ?? "",
    sinfRahbari: urls.sinfRahbari ?? "",
  });
});

export default router;
