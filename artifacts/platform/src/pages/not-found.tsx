import { Link } from "wouter";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-background px-6 text-center text-foreground">
      <Compass className="h-14 w-14 text-primary" />
      <h1 className="text-2xl font-bold">Sahifa topilmadi</h1>
      <p className="max-w-sm text-muted-foreground">Havola eskirgan yoki noto‘g‘ri yozilgan bo‘lishi mumkin.</p>
      <Link href="/" className="mt-3 inline-flex h-12 items-center rounded-xl bg-primary px-6 font-semibold text-primary-foreground">Bosh sahifaga qaytish</Link>
    </main>
  );
}
