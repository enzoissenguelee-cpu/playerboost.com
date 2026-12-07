import {
  int,
  index,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
 openId: varchar("openId", { length: 64 }).unique(),
name: text("name"),
email: varchar("email", { length: 320 }).unique(),
passwordHash: varchar("passwordHash", { length: 255 }),
loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const userSessions = mysqlTable(
  "userSessions",
  {
    id: int("id").autoincrement().primaryKey(),

    userId: int("userId").notNull(),

    tokenHash: varchar("tokenHash", {
      length: 64,
    }).notNull().unique(),

    expiresAt: timestamp("expiresAt").notNull(),

    createdAt: timestamp("createdAt")
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("userSessions_userId_idx").on(table.userId),
  ]
);

export type UserSession =
  typeof userSessions.$inferSelect;

export const playerProfiles = mysqlTable("playerProfiles", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  displayName: varchar("displayName", { length: 120 }).notNull().default(""),
  position: varchar("position", { length: 24 }).notNull().default("medio"),
  xp: int("xp").notNull().default(0),
  sessions: text("sessions").notNull(),
  completed: text("completed").notNull(),
  records: text("records").notNull(),
  achievements: text("achievements").notNull(),
  achievementHistory: text("achievementHistory"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const socialFriendships = mysqlTable("socialFriendships", {
  id: int("id").autoincrement().primaryKey(),
  requesterId: int("requesterId").notNull(),
  recipientId: int("recipientId").notNull(),
  status: mysqlEnum("status", ["pending", "accepted", "declined"]).default("pending").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const socialMessages = mysqlTable("socialMessages", {
  id: int("id").autoincrement().primaryKey(),
  senderId: int("senderId").notNull(),
  recipientId: int("recipientId").notNull(),
  body: varchar("body", { length: 500 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  readAt: timestamp("readAt"),
});

export const socialGroups = mysqlTable("socialGroups", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 80 }).notNull(),
  avatar: varchar("avatar", { length: 3 }).notNull().default("GR"),
  ownerId: int("ownerId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const socialGroupMembers = mysqlTable("socialGroupMembers", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull(),
  userId: int("userId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const socialGroupMessages = mysqlTable("socialGroupMessages", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull(),
  senderId: int("senderId").notNull(),
  body: varchar("body", { length: 500 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const socialChallenges = mysqlTable("socialChallenges", {
  id: int("id").autoincrement().primaryKey(),
  creatorId: int("creatorId").notNull(),
  title: varchar("title", { length: 120 }).notNull(),
  skill: varchar("skill", { length: 16 }).notNull().default("drible"),
  executionLevel: mysqlEnum("executionLevel", ["Básico", "Intermédio", "Avançado"]).default("Básico").notNull(),
  visibility: mysqlEnum("visibility", ["public", "private"]).default("private").notNull(),
  target: int("target").notNull().default(1),
  unit: varchar("unit", { length: 24 }).notNull().default("sessões"),
  startsAt: timestamp("startsAt").notNull(),
  endsAt: timestamp("endsAt").notNull(),
  status: mysqlEnum("status", ["active", "completed", "cancelled"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const socialChallengeParticipants = mysqlTable("socialChallengeParticipants", {
  id: int("id").autoincrement().primaryKey(),
  challengeId: int("challengeId").notNull(),
  userId: int("userId").notNull(),
  status: mysqlEnum("status", ["invited", "accepted", "declined", "completed"]).default("invited").notNull(),
  progress: int("progress").notNull().default(0),
  invitedAt: timestamp("invitedAt").defaultNow().notNull(),
  respondedAt: timestamp("respondedAt"),
  completedAt: timestamp("completedAt"),
});

export const trainingExercises = mysqlTable("trainingExercises", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 120 }).notNull(),
  skill: varchar("skill", { length: 16 }).notNull(),
  executionLevel: mysqlEnum("executionLevel", ["Básico", "Intermédio", "Avançado"]).notNull(),
  positions: text("positions").notNull(),
  minutes: int("minutes").notNull().default(10),
  detail: text("detail").notNull(),
  goal: text("goal").notNull(),
  equipment: varchar("equipment", { length: 160 }).notNull(),
  rest: varchar("rest", { length: 80 }).notNull(),
  coaching: text("coaching").notNull(),
  steps: text("steps").notNull(),
  videoUrl: varchar("videoUrl", { length: 500 }),
  maxXp: int("maxXp").notNull().default(25),
  active: int("active").notNull().default(1),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const trainingResults = mysqlTable("trainingResults", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  exerciseId: varchar("exerciseId", { length: 100 }).notNull(),
  exerciseTitle: varchar("exerciseTitle", { length: 120 }).notNull(),
  skill: varchar("skill", { length: 16 }).notNull(),
  executionLevel: mysqlEnum("executionLevel", ["Básico", "Intermédio", "Avançado"]).notNull(),
  position: varchar("position", { length: 24 }).notNull(),
  durationSeconds: int("durationSeconds").notNull(),
  sets: int("sets").notNull(),
  reps: int("reps").notNull(),
  rating: int("rating").notNull(),
  performanceScore: int("performanceScore"),
  xpEarned: int("xpEarned").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const playerBoostSettings = mysqlTable("playerBoostSettings", {
  id: int("id").autoincrement().primaryKey(),
  intermediateXp: int("intermediateXp").notNull().default(100),
  advancedXp: int("advancedXp").notNull().default(250),
  basicMaxXp: int("basicMaxXp").notNull().default(25),
  intermediateMaxXp: int("intermediateMaxXp").notNull().default(40),
  advancedMaxXp: int("advancedMaxXp").notNull().default(55),
  bonus90Xp: int("bonus90Xp").notNull().default(4),
  bonus95Xp: int("bonus95Xp").notNull().default(10),
  updatedBy: int("updatedBy"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PlayerProfile = typeof playerProfiles.$inferSelect;
export type InsertPlayerProfile = typeof playerProfiles.$inferInsert;
export type SocialFriendship = typeof socialFriendships.$inferSelect;
export type InsertSocialFriendship = typeof socialFriendships.$inferInsert;
export type SocialMessage = typeof socialMessages.$inferSelect;
export type InsertSocialMessage = typeof socialMessages.$inferInsert;
export type SocialGroup = typeof socialGroups.$inferSelect;
export type SocialGroupMember = typeof socialGroupMembers.$inferSelect;
export type SocialGroupMessage = typeof socialGroupMessages.$inferSelect;
export type SocialChallenge = typeof socialChallenges.$inferSelect;
export type SocialChallengeParticipant = typeof socialChallengeParticipants.$inferSelect;
export type TrainingExercise = typeof trainingExercises.$inferSelect;
export type TrainingResult = typeof trainingResults.$inferSelect;
export type PlayerBoostSettings = typeof playerBoostSettings.$inferSelect;
