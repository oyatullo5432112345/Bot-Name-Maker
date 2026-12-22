import { createContext, useContext, useEffect, useState } from "react";

type Theme = "dark" | "light";

export const SKINS = [
  { id: "blue", label: "Ko'k" },
  { id: "green", label: "Yashil" },
  { id: "purple", label: "Binafsha" },
  { id: "orange", label: "To'q sariq" },
] as const;

export type Skin = (typeof SKINS)[number]["id"];

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
  skin: Skin;
  cycleSkin: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "dark",
  toggleTheme: () => {},
  skin: "blue",
  cycleSkin: () => {},
});

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(
    () => (readStorage("talim_theme") as Theme) ?? "dark",
  );
  const [skin, setSkin] = useState<Skin>(() => {
    const saved = readStorage("talim_skin");
    return SKINS.some((s) => s.id === saved) ? (saved as Skin) : "blue";
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    writeStorage("talim_theme", theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (skin === "blue") {
      delete root.dataset.skin;
    } else {
      root.dataset.skin = skin;
    }
    writeStorage("talim_skin", skin);
  }, [skin]);

  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  const cycleSkin = () =>
    setSkin((current) => {
      const i = SKINS.findIndex((s) => s.id === current);
      return SKINS[(i + 1) % SKINS.length]!.id;
    });

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, skin, cycleSkin }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
