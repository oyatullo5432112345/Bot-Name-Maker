// O'yin profili va sinf ligasi.
import { InputFile, type Context } from "grammy";
import { query, queryOne } from "../../lib/db.js";
import { esc } from "../../lib/tg-shared.js";
import { whoIs } from "../who.js";
import { leagueOf, nextLeague, profileSVG, renderCard, standingsSVG } from "./cards.js";

interface StatRow {
  tg_id: number;
  name: string;
  class_name: string;
  rating: number;
  games: number;
  wins: number;
  podiums: number;
  correct: number;
  answered: number;
  best_streak: number;
}

// Sinf ligasi: $1 — sinf nomi, $2 — maktab. Botga ulanmagan o'yinchining maktabi noma'lum, u nomi bo'yicha qoladi.
const LEAGUE = `FROM tg_player_stats s LEFT JOIN users u ON u.login = s.login
  WHERE s.class_name = $1 AND ($2::int IS NULL OR u.login IS NULL OR u.maktab_id = $2)`;

export async function sendProfile(ctx: Context, tgId: number): Promise<void> {
  const st = await queryOne<StatRow>("SELECT * FROM tg_player_stats WHERE tg_id = $1", [tgId]).catch(() => null);
  if (!st) {
    await ctx.reply(`Siz hali "Bilimlar jangi"da qatnashmagansiz. Sinf guruhida o'yin boshlanganda javob bering — profilingiz shu yerda paydo bo'ladi.`);
    return;
  }
  const rating = Number(st.rating);
  const school = (await whoIs(tgId))?.maktab_id ?? null;
  const [rank, size] = await Promise.all([
    queryOne<{ n: number }>(`SELECT COUNT(*)::int + 1 AS n ${LEAGUE} AND s.rating > $3`, [st.class_name, school, rating]).catch(() => null),
    queryOne<{ n: number }>(`SELECT COUNT(*)::int AS n ${LEAGUE}`, [st.class_name, school]).catch(() => null),
  ]);
  const accuracy = st.answered ? Math.round((Number(st.correct) / Number(st.answered)) * 100) : 0;
  const png = await renderCard(
    profileSVG({
      name: st.name,
      className: st.class_name ? `${st.class_name}` : "—",
      rating,
      games: Number(st.games),
      wins: Number(st.wins),
      podiums: Number(st.podiums),
      accuracy,
      bestStreak: Number(st.best_streak),
      rankInClass: st.class_name ? rank?.n : undefined,
      classSize: st.class_name ? size?.n : undefined,
    })
  );
  const lg = leagueOf(rating);
  const nx = nextLeague(rating);
  const cap =
    `<b>${esc(st.name)}</b> · ${esc(lg.name)} ligasi · ${rating} reyting\n` +
    `O'yinlar: ${st.games} · G'alabalar: ${st.wins} · Podium: ${st.podiums} · Aniqlik: ${accuracy}%` +
    (nx ? `\n${nx.name} ligasigacha: ${nx.min - rating} reyting` : "");
  if (png) {
    await ctx.replyWithPhoto(new InputFile(png, "profil.png"), { caption: cap, parse_mode: "HTML" }).catch(async () => {
      await ctx.reply(cap, { parse_mode: "HTML" });
    });
  } else {
    await ctx.reply(cap, { parse_mode: "HTML" });
  }
}

export async function sendClassLeague(ctx: Context, className: string, maktabId: number | null): Promise<void> {
  const rows = await query<StatRow>(
    `SELECT s.* ${LEAGUE} ORDER BY s.rating DESC, s.wins DESC LIMIT 10`,
    [className, maktabId]
  ).catch(() => [] as StatRow[]);
  if (rows.length === 0) {
    await ctx.reply(`Bu sinfda hali reyting yo'q. Birinchi "Bilimlar jangi"dan keyin paydo bo'ladi: /oyin`);
    return;
  }
  const png = await renderCard(
    standingsSVG(
      "SINF LIGASI",
      "reyting",
      rows.map((r) => ({ name: r.name, score: Number(r.rating), correct: Number(r.correct) })),
      className
    )
  );
  const cap =
    `<b>${esc(className)} — o'yin ligasi</b>\n\n` +
    rows.map((r, i) => `${i + 1}. ${esc(r.name)} — ${r.rating} · ${leagueOf(Number(r.rating)).name}`).join("\n") +
    `\n\nShaxsiy profil: /profil`;
  if (png) {
    await ctx.replyWithPhoto(new InputFile(png, "liga.png"), { caption: cap, parse_mode: "HTML" }).catch(async () => {
      await ctx.reply(cap, { parse_mode: "HTML" });
    });
  } else {
    await ctx.reply(cap, { parse_mode: "HTML" });
  }
}
