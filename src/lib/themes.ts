export const THEMES = {
  iron:   { title: "Stark Industries", role: "Iron Man", motto: "Power levels rise with every rupee. Keep building.", c: "#e5233b" },
  thor:   { title: "Asgard", role: "God of Thunder", motto: "Worthiness is earned one task at a time. Bring the storm.", c: "#3b82f6" },
  cap:    { title: "Avenger Command", role: "Super Soldier", motto: "Stay disciplined. You can do this all week.", c: "#94a3b8" },
  spider: { title: "Friendly Neighborhood", role: "Spider-Man", motto: "Small jobs add up. Swing into the next one.", c: "#f97316" },
  verse:  { title: "Spider Verse", role: "Spider-Man", motto: "Every universe has a hustle. Make this one yours.", c: "#e879f9" },
} as const;
export type Theme = keyof typeof THEMES;
export const niceDate = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
