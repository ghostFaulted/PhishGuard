import { createInsertSchema } from "drizzle-zod";
import {
  boolean,
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { z } from "zod/v4";

export const scenarioLinkSchema = z.object({
  label: z.string().max(300),
  url: z.string().max(2000),
  httpsNote: z.string().max(500),
  isSuspicious: z.boolean(),
  suspiciousDomainPart: z.string().max(300).optional(),
});

export const scenarioAttachmentSchema = z.object({
  displayName: z.string().max(300),
  realName: z.string().max(300),
  size: z.string().max(100),
  explanation: z.string().max(2000),
  isSuspicious: z.boolean(),
});

export const scenarioClueSchema = z.object({
  title: z.string().min(1).max(300),
  explanation: z.string().min(1).max(2000),
});

export const scenarioVerdictSchema = z.enum(["safe", "suspicious"]);
export const scenarioDifficultySchema = z.enum(["beginner", "intermediate", "advanced"]);

export const scenarioContentSchema = z.object({
  senderName: z.string().trim().min(1).max(300),
  senderEmail: z.string().trim().min(3).max(320),
  senderExplanation: z.string().max(2000),
  recipient: z.string().max(320),
  subject: z.string().trim().min(1).max(2000),
  body: z.string().min(1).max(20000),
  receivedAt: z.string().max(100),
  links: z.array(scenarioLinkSchema).max(20),
  attachments: z.array(scenarioAttachmentSchema).max(20),
  verdict: scenarioVerdictSchema,
  clues: z.array(scenarioClueSchema).max(30),
  tips: z.array(z.string().min(1).max(2000)).max(30),
  category: z.string().trim().min(1).max(100),
  difficulty: scenarioDifficultySchema,
  active: z.boolean(),
});

export type ScenarioContent = z.infer<typeof scenarioContentSchema>;
export type ScenarioLink = z.infer<typeof scenarioLinkSchema>;
export type ScenarioAttachment = z.infer<typeof scenarioAttachmentSchema>;
export type ScenarioClue = z.infer<typeof scenarioClueSchema>;

export const simulationScenariosTable = pgTable(
  "simulation_scenarios",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    contentHash: varchar("content_hash", { length: 64 }).notNull(),
    senderName: varchar("sender_name", { length: 300 }).notNull(),
    senderEmail: varchar("sender_email", { length: 320 }).notNull(),
    senderExplanation: text("sender_explanation").notNull().default(""),
    recipient: varchar("recipient", { length: 320 }).notNull().default(""),
    subject: varchar("subject", { length: 2000 }).notNull(),
    body: text("body").notNull(),
    receivedAt: varchar("received_at", { length: 100 }).notNull().default(""),
    links: jsonb("links").$type<ScenarioLink[]>().notNull().default([]),
    attachments: jsonb("attachments").$type<ScenarioAttachment[]>().notNull().default([]),
    verdict: varchar("verdict", { length: 20 }).notNull(),
    clues: jsonb("clues").$type<ScenarioClue[]>().notNull().default([]),
    tips: jsonb("tips").$type<string[]>().notNull().default([]),
    category: varchar("category", { length: 100 }).notNull(),
    difficulty: varchar("difficulty", { length: 20 }).notNull(),
    active: boolean("active").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("simulation_scenarios_content_hash_uidx").on(table.contentHash),
    index("simulation_scenarios_active_updated_idx").on(table.active, table.updatedAt),
    check(
      "simulation_scenarios_verdict_check",
      sql`${table.verdict} in ('safe', 'suspicious')`,
    ),
    check(
      "simulation_scenarios_difficulty_check",
      sql`${table.difficulty} in ('beginner', 'intermediate', 'advanced')`,
    ),
  ],
);

export const insertSimulationScenarioSchema = createInsertSchema(
  simulationScenariosTable,
).omit({ id: true, createdAt: true, updatedAt: true });

export type SimulationScenario = typeof simulationScenariosTable.$inferSelect;
