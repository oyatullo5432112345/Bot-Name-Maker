/** Sana ISO ko'rinishida: Safari Postgres yozuvini o'qiy olmaydi */
export const isoUtc = (column: string) => `to_char(${column} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`;
