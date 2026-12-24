// Sinf nomlari tartibi: avval raqam (1, 2, ..., 11), keyin harf.
const grade = (name: string) => Number(/^\s*(\d{1,2})/.exec(name)?.[1] ?? 999);

export const compareClass = (a: string, b: string): number =>
  grade(a) - grade(b) || a.localeCompare(b, "uz", { numeric: true });
