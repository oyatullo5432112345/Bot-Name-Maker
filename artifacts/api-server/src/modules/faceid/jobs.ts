// Bot jadvali chaqiradigan ishlar. Pauzada va tatil kunida xabar yuborilmaydi.
import { uzDateStr } from "../../lib/tg-shared.js";
import { isHoliday } from "../../lib/tatil.js";
import { sendDailyReport } from "./daily-report.js";
import { markTruants, sendDepartureSummary } from "./departure-messages.js";
import { notifyHourLimits } from "./hour-limits.js";
import { sendArrivedCount, sendChronic, sendGroupSummary, sendUnexcused } from "./morning-messages.js";
import { isMsgPaused } from "./settings.js";
import { WHOLE_SCHOOL, type ShiftRun } from "../timetable/shifts.js";

const silentToday = async (mid: number) => (await isMsgPaused(mid)) || (await isHoliday(mid));

/** Xabarlar yopiq bo'lsa ish bajarilmaydi va `idle` qaytadi */
const unlessSilent = <T>(idle: T, job: (mid: number, run: ShiftRun) => Promise<T>) =>
  async (mid: number, run: ShiftRun = WHOLE_SCHOOL): Promise<T> => ((await silentToday(mid)) ? idle : job(mid, run));

export const faceidArrivedCount = unlessSilent({ sent: 0, arrived: 0, total: 0 }, sendArrivedCount); // smena boshi
export const faceidGroupSummary = unlessSilent({ classes: 0, sent: 0 }, sendGroupSummary); // +2 soat
export const faceidUnexcusedNotify = unlessSilent({ classes: 0, recipients: 0 }, sendUnexcused); // +2 soat
export const faceidChronicNotify = unlessSilent({ classes: 0, sent: 0 }, sendChronic); // +2 soat
export const checkHourLimits = unlessSilent({ newly: 0 }, (mid) => notifyHourLimits(mid)); // kun yakunidan 10 daqiqa keyin

/** Smena yakunida — chiqishi belgilanmaganlar pauzada ham belgilanadi (hisobot uchun), xabar esa yuborilmaydi */
export async function faceidDepartureSummary(mid: number, run: ShiftRun = WHOLE_SCHOOL): Promise<{ classes: number; sent: number; truants: number }> {
  if (await isHoliday(mid)) return { classes: 0, sent: 0, truants: 0 };
  const truants = await markTruants(mid, run);
  const result = (await isMsgPaused(mid)) ? { classes: 0, sent: 0 } : await sendDepartureSummary(mid, truants, run);
  return { ...result, truants: truants.length };
}

/** Oxirgi smena yakunida — kunlik hisobot hujjati */
export async function faceidArchiveToTelegram(mid: number, date = uzDateStr()): Promise<{ sent: number }> {
  return (await silentToday(mid)) ? { sent: 0 } : sendDailyReport(mid, date);
}
