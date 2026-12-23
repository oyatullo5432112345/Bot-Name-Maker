// Jamoaviy o'yinlar (doska, charxpalak) uchun umumiy bo'laklar
import { Link } from "wouter";

export interface Team { name: string; score: number }

export function winnerText(teams: Team[]): string {
  const best = Math.max(...teams.map((t) => t.score));
  const winners = teams.filter((t) => t.score === best);
  return winners.length === 1 ? `🎉 ${winners[0]!.name} g'olib bo'ldi!` : `🤝 Durang: ${winners.map((t) => t.name).join(", ")}`;
}

export function GameMissing({ message, back }: { message: string; back: string }) {
  return (
    <div className="py-16 text-center space-y-3">
      <p className="text-sm text-muted-foreground">{message}</p>
      <Link href={back} className="text-sm text-primary underline">Ro'yxatga qaytish</Link>
    </div>
  );
}
