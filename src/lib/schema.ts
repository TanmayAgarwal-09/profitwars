import { pgTable, serial, text, integer, boolean, numeric, date, timestamp, jsonb } from "drizzle-orm/pg-core";

const ts = (n: string) => timestamp(n, { withTimezone: true });

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull(),
  displayName: text("display_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  theme: text("theme").$type<"iron" | "thor" | "cap" | "spider" | "verse">().notNull(),
  role: text("role").$type<"admin" | "member">().notNull().default("member"),
  active: boolean("active").notNull().default(true),
  mustChangePassword: boolean("must_change_password").notNull().default(true),
  weeklyGoal: numeric("weekly_goal", { precision: 14, scale: 2 }),
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: ts("locked_until"),
  createdAt: ts("created_at").notNull().defaultNow(),
});
export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});
export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  ownerId: integer("owner_id"),
});
export const entries = pgTable("profit_entries", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  categoryId: integer("category_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  activityDate: date("activity_date").notNull(),
  revenue: numeric("revenue", { precision: 14, scale: 2 }).notNull(),
  expenses: numeric("expenses", { precision: 14, scale: 2 }).notNull(),
  netProfit: numeric("net_profit", { precision: 14, scale: 2 }).generatedAlwaysAs("revenue - expenses"),
  notes: text("notes").notNull().default(""),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});
export const weeks = pgTable("competition_weeks", {
  id: serial("id").primaryKey(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  archived: boolean("archived").notNull().default(false),
  finalizedAt: ts("finalized_at").notNull().defaultNow(),
});
export const results = pgTable("weekly_results", {
  id: serial("id").primaryKey(),
  weekId: integer("week_id").notNull(),
  userId: integer("user_id").notNull(),
  rank: integer("rank").notNull(),
  netProfit: numeric("net_profit", { precision: 14, scale: 2 }).notNull(),
  taskCount: integer("task_count").notNull(),
});
export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  startDay: integer("start_day").notNull().default(1),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  competitionStart: date("competition_start").notNull(),
  graceHours: integer("grace_hours").notNull().default(12),
  publicAmounts: boolean("public_amounts").notNull().default(true),
});
export const audit = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  actorId: integer("actor_id").notNull(),
  ownerId: integer("owner_id"),
  entryId: integer("entry_id"),
  action: text("action").notNull(),
  before: jsonb("before"),
  after: jsonb("after"),
  flags: text("flags").array().notNull().default([]),
  reviewedAt: ts("reviewed_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});
