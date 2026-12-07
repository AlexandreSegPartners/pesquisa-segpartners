import { sqliteTable, text } from "drizzle-orm/sqlite-core";

export const submissions = sqliteTable("submissions", {
  id: text("id").primaryKey(),
  submittedAt: text("submitted_at").notNull(),
  answers: text("answers").notNull(),
});
