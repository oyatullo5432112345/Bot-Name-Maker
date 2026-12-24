// O'yin dvigateli: savol berish, javob qabul qilish, natija va yakun.
import { InlineKeyboard, InputFile } from "grammy";
import { query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { esc, isRealTelegramId } from "../../lib/tg-shared.js";
import { MEDALS } from "../rating.js";
import { studentsOfClass, type Classmate } from "../who.js";
import { leagueOf, podiumSVG, questionSVG, renderCard, standingsSVG } from "./cards.js";
import { games, pollToChat, ranked, ROUND_NAME, ROUND_SHORT, shortTop, type Game, type Phase, type Player } from "./game.js";
import { awardTanga, updateRatings } from "./rewards.js";

function clearTimer(g: Game): void {
  if (g.timer) clearTimeout(g.timer);
  g.timer = null;
}

/** Rasm-kartochka yuborish; rasm chizilmasa — oddiy matn */
export async function sendCard(g: Game, png: Buffer | null, caption: string, extra: Record<string, unknown> = {}): Promise<number | null> {
  if (png) {
    try {
      const m = await g.api.sendPhoto(g.chatId, new InputFile(png, "bilimlar-jangi.png"), { caption, parse_mode: "HTML", ...extra });
      return m.message_id;
    } catch (err) {
      logger.warn({ err, chat: g.chatId }, "Kartochka yuborilmadi — matnga o'tamiz");
    }
  }
  try {
    const m = await g.api.sendMessage(g.chatId, caption, { parse_mode: "HTML", ...extra });
    return m.message_id;
  } catch {
    return null;
  }
}

export function prepareQuestionCard(g: Game, i: number): Promise<Buffer | null> | null {
  const q = g.questions[i];
  if (!q) return null;
  const round = g.rounds[i] ?? 1;
  return renderCard(
    questionSVG({
      index: i + 1,
      total: g.questions.length,
      roundName: ROUND_NAME[round]!,
      multiplier: round,
      category: g.title,
      text: q.q,
      seconds: g.seconds,
    })
  );
}

export async function updatePanel(g: Game): Promise<void> {
  if (!g.panelMsgId) return;
  const status: Record<Phase, string> = {
    lobby: "boshlanishiga oz qoldi",
    question: "savol ketmoqda",
    reveal: g.pauseRequested ? "shu savoldan keyin pauza" : "natija ko'rsatilmoqda",
    paused: "pauza — davom etish uchun ▶️ ni bosing",
    finished: "tugadi",
  };
  const round = g.rounds[Math.max(0, g.idx)] ?? 1;
  const text =
    `🎮 <b>Bilimlar jangi</b> — ${esc(g.className)}\n` +
    `${esc(g.title)} · ${g.seconds} s\n\n` +
    `Savol: <b>${Math.max(0, g.idx + 1)} / ${g.questions.length}</b> · ${ROUND_SHORT[round]} (×${round})\n` +
    `Qatnashchilar: <b>${g.players.size}</b>\n` +
    `Holat: ${status[g.phase]}\n` +
    `Yetakchilar: ${shortTop(g)}`;
  const kb = new InlineKeyboard();
  if (g.phase !== "finished") {
    kb.text("⏭ Keyingi savol", `q:nx:${g.chatId}`)
      .text(g.phase === "paused" ? "▶️ Davom etish" : g.pauseRequested ? "↩️ Pauzani bekor qilish" : "⏸ Pauza", `q:ps:${g.chatId}`)
      .row()
      .text("⏹ O'yinni tugatish", `q:st:${g.chatId}`);
  }
  await g.api
    .editMessageText(g.teacherId, g.panelMsgId, text, { parse_mode: "HTML", reply_markup: kb })
    .catch(() => {});
}

export async function askNext(g: Game): Promise<void> {
  clearTimer(g);
  if (g.phase === "finished") return;
  g.idx++;
  if (g.idx >= g.questions.length) {
    await finish(g);
    return;
  }
  const q = g.questions[g.idx]!;
  const round = g.rounds[g.idx] ?? 1;

  // 1) Savol kartochkasi (oldindan chizib qo'yilgan bo'ladi)
  const png = await (g.nextCard ?? prepareQuestionCard(g, g.idx) ?? Promise.resolve(null));
  g.nextCard = null;
  g.cardMsgId = null;
  if (png) {
    g.cardMsgId = await sendCard(g, png, `<b>Savol ${g.idx + 1}/${g.questions.length}</b> · ${ROUND_NAME[round]} · ×${round} ball`);
  }

  // 2) Javob variantlari — Telegram quiz
  const question = `${g.idx + 1}/${g.questions.length}. ${q.q.replace(/^[^\p{L}\p{N}(√−-]+/u, "")}`.slice(0, 300);
  try {
    const msg = await g.api.sendPoll(
      g.chatId,
      question,
      q.options.map((text) => ({ text: text.slice(0, 100) })),
      {
        type: "quiz",
        is_anonymous: false,
        correct_option_ids: [q.correct],
        open_period: g.seconds,
        explanation: q.explain?.slice(0, 200),
      }
    );
    g.pollId = msg.poll?.id ?? null;
    g.pollMsgId = msg.message_id;
    if (g.pollId) pollToChat.set(g.pollId, g.chatId);
  } catch (err) {
    logger.warn({ err, chat: g.chatId }, "Savol yuborilmadi");
    await g.api.sendMessage(g.teacherId, "❌ Bot guruhga savol yubora olmadi. Guruhda botga so'rovnoma (poll) yuborishga ruxsat borligini tekshiring.").catch(() => {});
    await finish(g, true);
    return;
  }
  g.phase = "question";
  g.qStart = Date.now();
  g.qAnswers = new Map();
  g.timer = setTimeout(() => void reveal(g), g.seconds * 1000 + 1500);
  void updatePanel(g);
}

export async function reveal(g: Game): Promise<void> {
  clearTimer(g);
  if (g.phase !== "question") return;
  g.phase = "reveal";
  if (g.pollId) pollToChat.delete(g.pollId);

  // Javob bermaganlarning seriyasi uziladi
  for (const p of g.players.values()) {
    if (!g.qAnswers.has(p.id)) p.streak = 0;
  }

  const answers = [...g.qAnswers.entries()];
  const right = answers.filter(([, a]) => a.correct).sort((a, b) => a[1].ms - b[1].ms);
  const q = g.questions[g.idx]!;
  const last = g.idx + 1 >= g.questions.length;
  const roundEnds = !last && g.rounds[g.idx] !== g.rounds[g.idx + 1];

  // Keyingi kartochkani tanaffus paytida chizib qo'yamiz (savol paytida emas — javoblar kechikmasin)
  if (!last) g.nextCard = prepareQuestionCard(g, g.idx + 1);

  let line = `✅ <b>${g.idx + 1}/${g.questions.length}</b> · To'g'ri javob: <b>${esc(q.options[q.correct])}</b>\n`;
  line += answers.length ? `Topdi: <b>${right.length}</b> / ${answers.length}` : "Hech kim javob bermadi";
  if (right[0]) {
    const p = g.players.get(right[0][0]);
    if (p) line += ` · Eng tez: ${esc(p.name)} (${(right[0][1].ms / 1000).toFixed(1)} s)`;
  }
  const hot = right
    .map(([id]) => g.players.get(id))
    .filter((p): p is Player => !!p && p.streak >= 3)
    .sort((a, b) => b.streak - a.streak)
    .slice(0, 2);
  if (hot.length) line += `\nSeriya: ${hot.map((p) => `${esc(p.name)} ×${p.streak}`).join(", ")}`;

  if (g.cardMsgId) {
    await g.api.editMessageCaption(g.chatId, g.cardMsgId, { caption: line, parse_mode: "HTML" }).catch(async () => {
      await g.api.sendMessage(g.chatId, line, { parse_mode: "HTML" }).catch(() => {});
    });
  } else {
    await g.api.sendMessage(g.chatId, line, { parse_mode: "HTML" }).catch(() => {});
  }

  // Raund yakuni jadvali
  if (roundEnds) {
    const r = g.rounds[g.idx]!;
    const next = g.rounds[g.idx + 1]!;
    const list = ranked(g);
    const png = await renderCard(
      standingsSVG(
        `${ROUND_SHORT[r]} YAKUNI`,
        `${g.idx + 1} / ${g.questions.length} savol`,
        list.map((p) => ({ name: p.name, score: p.score, correct: p.correct, delta: p.score - p.roundStart })),
        g.className
      )
    );
    const cap =
      `<b>${ROUND_SHORT[r]} yakunlandi.</b> Keyingisi — <b>${ROUND_NAME[next]}</b>, har bir to'g'ri javob ×${next} ball.` +
      (png ? "" : `\n\n${list.slice(0, 5).map((p, i) => `${i + 1}. ${esc(p.name)} — ${p.score}`).join("\n")}`);
    await sendCard(g, png, cap);
    for (const p of g.players.values()) p.roundStart = p.score;
  }

  if (last) {
    g.timer = setTimeout(() => void finish(g), 2500);
  } else if (g.pauseRequested) {
    g.phase = "paused";
    g.pauseRequested = false;
    await g.api.sendMessage(g.chatId, "⏸ Qisqa tanaffus. O'yin boshlovchisi davom ettiradi.").catch(() => {});
  } else {
    g.timer = setTimeout(() => void askNext(g), roundEnds ? 7000 : 4000);
  }
  void updatePanel(g);
}

export async function onAnswer(pollId: string, user: { id: number; first_name: string; last_name?: string }, optionIds: number[]): Promise<void> {
  const chatId = pollToChat.get(pollId);
  if (chatId === undefined) return;
  const g = games.get(chatId);
  if (!g || g.phase !== "question" || g.pollId !== pollId) return;
  if (g.qAnswers.has(user.id) || optionIds.length === 0) return;

  const ms = Date.now() - g.qStart;
  const q = g.questions[g.idx]!;
  const correct = optionIds[0] === q.correct;
  g.qAnswers.set(user.id, { correct, ms });

  let p = g.players.get(user.id);
  if (!p) {
    p = {
      id: user.id,
      name: [user.first_name, user.last_name].filter(Boolean).join(" ").slice(0, 40) || "O'yinchi",
      login: null,
      className: null,
      maktabId: null,
      score: 0, roundStart: 0, correct: 0, answered: 0, streak: 0, best: 0, fastMs: null,
    };
    g.players.set(user.id, p);
    // Platformadagi o'quvchi bo'lsa — haqiqiy ismi, logini va sinfi
    const st = await queryOne<{ login: string; full_name: string; class_name: string; maktab_id: number | null }>(
      "SELECT login, full_name, class_name, maktab_id FROM users WHERE telegram_id = $1 LIMIT 1",
      [user.id]
    ).catch(() => null);
    if (st) {
      p.login = st.login;
      p.className = st.class_name || null;
      p.maktabId = st.maktab_id;
      p.name = st.full_name.split(" ").slice(0, 2).join(" ");
    }
  }

  p.answered++;
  if (correct) {
    const mult = g.rounds[g.idx] ?? 1;
    const speed = Math.max(0, 1 - ms / (g.seconds * 1000));
    p.correct++;
    p.streak++;
    p.best = Math.max(p.best, p.streak);
    p.score += (10 + Math.round(speed * 5)) * mult + (p.streak % 3 === 0 ? 3 : 0);
    if (p.fastMs === null || ms < p.fastMs) p.fastMs = ms;
  } else {
    p.streak = 0;
  }
}

export async function finish(g: Game, silent = false): Promise<void> {
  if (g.phase === "finished") return;
  clearTimer(g);
  if (g.phase === "question" && g.pollMsgId) {
    await g.api.stopPoll(g.chatId, g.pollMsgId).catch(() => {});
  }
  if (g.pollId) pollToChat.delete(g.pollId);
  g.phase = "finished";
  g.nextCard = null;
  games.delete(g.chatId);

  const list = ranked(g);
  const asked = Math.max(0, Math.min(g.idx + 1, g.questions.length));

  if (list.length === 0) {
    if (!silent) await g.api.sendMessage(g.chatId, "O'yin tugadi — bu safar hech kim qatnashmadi.").catch(() => {});
    void updatePanel(g);
    return;
  }

  const prizes = await awardTanga(g, list);
  const ratings = await updateRatings(g, list, asked);
  const totalAnswers = list.reduce((a, p) => a + p.answered, 0);
  const totalRight = list.reduce((a, p) => a + p.correct, 0);
  const pct = totalAnswers ? Math.round((totalRight / totalAnswers) * 100) : 0;
  const fastest = list.filter((p) => p.fastMs !== null).sort((a, b) => a.fastMs! - b.fastMs!)[0];
  const longest = [...list].sort((a, b) => b.best - a.best)[0];

  const leagueInfo = (p: Player) => {
    const r = ratings.get(p.id) ?? { before: 0, after: 0 };
    const before = leagueOf(r.before);
    const after = leagueOf(r.after);
    return { league: after, promoted: after.id !== before.id && r.after > r.before, delta: r.after - r.before };
  };

  const png = await renderCard(
    podiumSVG({
      className: g.className,
      source: g.title,
      top: list
        .filter((p) => p.score > 0)
        .slice(0, 3)
        .map((p) => {
          const li = leagueInfo(p);
          return { name: p.name, score: p.score, correct: p.correct, league: li.league, promoted: li.promoted };
        }),
      players: list.length,
      accuracy: pct,
      fastest: fastest?.fastMs != null ? { name: fastest.name, sec: fastest.fastMs / 1000 } : undefined,
      streak: longest ? { name: longest.name, n: longest.best } : undefined,
    })
  );

  let cap = `<b>Bilimlar jangi yakunlandi</b> · ${asked} savol · ${list.length} qatnashchi\n\n`;
  cap += list
    .slice(0, 10)
    .map((p, i) => {
      const prize = prizes.get(p.id);
      const li = leagueInfo(p);
      const place = p.score > 0 ? MEDALS[i] ?? `${i + 1}.` : `${i + 1}.`;
      return `${place} ${esc(p.name)} — <b>${p.score}</b>${li.delta ? ` · +${li.delta} reyting` : ""}${prize ? ` · +${prize} tanga` : ""}`;
    })
    .join("\n");
  const promoted = list.filter((p) => leagueInfo(p).promoted);
  if (promoted.length) {
    cap += `\n\n⬆️ Yangi liga: ${promoted.slice(0, 5).map((p) => `${esc(p.name)} → ${leagueInfo(p).league.name}`).join(", ")}`;
  }
  if (!png) {
    if (fastest?.fastMs != null) cap += `\nEng tez javob: ${esc(fastest.name)} — ${(fastest.fastMs / 1000).toFixed(1)} s`;
    cap += `\nAniqlik: ${pct}%`;
  }
  if (!g.awards) cap += `\n\n<i>Tanga maktab o'qituvchisi boshlagan o'yinlarda beriladi.</i>`;
  else if (list.some((p) => !p.login)) cap += `\n\n<i>Tanga botga ulangan o'quvchilarga beriladi.</i>`;
  cap += `\n\nProfil va liga: /profil · Sinf ligasi: /liga`;
  if (cap.length > 1000) cap = cap.slice(0, 1000) + "…"; // rasm izohi chegarasi — 1024

  const me = await g.api.getMe().catch(() => null);
  await sendCard(g, png, cap, {
    reply_markup: list.some((p) => !p.login) && me
      ? new InlineKeyboard().url("🤖 Botga ulanish (tanga uchun)", `https://t.me/${me.username}?start=oyin`)
      : undefined,
  });

  // Boshlovchiga batafsil hisobot
  let report =
    `📊 <b>O'yin hisoboti — ${esc(g.className)}</b>\n${esc(g.title)} · ${asked} savol · aniqlik ${pct}%\n\n` +
    list.map((p, i) => `${i + 1}. ${esc(p.name)} — ${p.score} ball · ${p.correct}/${asked} to'g'ri${p.login ? "" : " <i>(botga ulanmagan)</i>"}`).join("\n");
  if (g.classId) {
    const cls = await studentsOfClass(g.classId).catch((): Classmate[] => []);
    const played = new Set(list.map((p) => p.id));
    const missing = cls.filter((s) => !!s.telegram_id && isRealTelegramId(s.telegram_id) && !played.has(Number(s.telegram_id)));
    if (missing.length) {
      report += `\n\n<b>Qatnashmadi</b> (botga ulanganlar): ` + missing.slice(0, 40).map((s) => esc(s.full_name)).join(", ");
    }
  }
  if (report.length > 3900) report = report.slice(0, 3900) + "…";
  await g.api.sendMessage(g.teacherId, report, { parse_mode: "HTML" }).catch(() => {});
  void updatePanel(g);

  await query(
    `INSERT INTO tg_games (chat_id, class_name, teacher_login, title, question_count, player_count, results)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      g.chatId, g.className, g.teacherLogin, g.title, asked, list.length,
      JSON.stringify(list.map((p) => ({ name: p.name, login: p.login, score: p.score, correct: p.correct, prize: prizes.get(p.id) ?? 0 }))),
    ]
  ).catch((err) => logger.warn({ err }, "O'yin tarixi saqlanmadi"));
}
