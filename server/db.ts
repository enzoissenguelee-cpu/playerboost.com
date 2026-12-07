import { and, asc, count, desc, eq, inArray, isNull, like, ne, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertPlayerProfile, playerBoostSettings, playerProfiles, socialChallengeParticipants, socialChallenges, socialFriendships, socialGroupMembers, socialGroups, socialGroupMessages, socialMessages, trainingExercises, trainingResults, users } from "../drizzle/schema";
import * as argon2 from "argon2";
let _db: ReturnType<typeof drizzle> | null = null;


// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}


export async function getUserByEmail(email: string) {
  const db = await getDb();


  if (!db) {
    throw new Error("Database unavailable");
  }


  const normalizedEmail = email.trim().toLowerCase();


  const result = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);


  return result[0] ?? null;
}


export async function createLocalUser(
  name: string,
  email: string,
  password: string
) {
  const db = await getDb();


  if (!db) {
    throw new Error("Database unavailable");
  }


  const normalizedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();


  if (
    normalizedName.length < 1 ||
    normalizedName.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
    normalizedEmail.length > 320 ||
    password.length < 12 ||
    password.length > 128
  ) {
    throw new Error("Invalid registration data");
  }


  const existingUser = await getUserByEmail(normalizedEmail);


  if (existingUser) {
    throw new Error("Email already registered");
  }


  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
  });


  try {
    const result = await db.insert(users).values({
      name: normalizedName,
      email: normalizedEmail,
      passwordHash,
      openId: null,
      loginMethod: "local",
      role: "user",
      lastSignedIn: new Date(),
    });


    return {
      id: result[0].insertId,
      email: normalizedEmail,
      name: normalizedName,
    };
  } catch (error) {
    const databaseError = error as {
      code?: string;
      cause?: { code?: string };
    };


    if (
      databaseError.code === "ER_DUP_ENTRY" ||
      databaseError.cause?.code === "ER_DUP_ENTRY"
    ) {
      throw new Error("Email already registered");
    }


    throw error;
  }
}


export async function getPlayerProfile(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.select().from(playerProfiles).where(eq(playerProfiles.userId, userId)).limit(1);
  return result[0];
}


export async function upsertPlayerProfile(profile: InsertPlayerProfile) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const { userId, displayName, position, xp, sessions, completed, records, achievements, achievementHistory } = profile;
  if (!Number.isSafeInteger(userId) || userId <= 0) throw new Error("Invalid user ID");
  const fields = { displayName, position, xp, sessions, completed, records, achievements, achievementHistory };
  await db.insert(playerProfiles).values({ userId, ...fields }).onDuplicateKeyUpdate({ set: { ...fields, updatedAt: new Date() } });
  return getPlayerProfile(userId);
}


export async function getTrainingCatalog() {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select().from(trainingExercises).where(eq(trainingExercises.active, 1)).orderBy(asc(trainingExercises.createdAt));
  return rows.map((exercise) => ({ ...exercise, positions: JSON.parse(exercise.positions), steps: JSON.parse(exercise.steps) }));
}


export async function saveTrainingResult(result: { userId: number; exerciseId: string; exerciseTitle: string; skill: string; executionLevel: "Básico" | "Intermédio" | "Avançado"; position: string; durationSeconds: number; sets: number; reps: number; rating: number; performanceScore: number; xpEarned: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.insert(trainingResults).values(result);
  return { success: true };
}


export async function getTrainingLeaderboard(exerciseId: string, userId: number) {
  const db = await getDb();
  if (!db || !exerciseId) return { entries: [], myRank: null };
  const rows = await db.select({ id: trainingResults.id, userId: trainingResults.userId, rating: trainingResults.rating, performanceScore: trainingResults.performanceScore, durationSeconds: trainingResults.durationSeconds, sets: trainingResults.sets, reps: trainingResults.reps, xpEarned: trainingResults.xpEarned, createdAt: trainingResults.createdAt, displayName: playerProfiles.displayName, userName: users.name })
    .from(trainingResults)
    .leftJoin(playerProfiles, eq(playerProfiles.userId, trainingResults.userId))
    .leftJoin(users, eq(users.id, trainingResults.userId))
    .where(eq(trainingResults.exerciseId, exerciseId))
    .orderBy(desc(trainingResults.performanceScore), asc(trainingResults.durationSeconds), desc(trainingResults.createdAt));
  const bestByUser = new Map<number, typeof rows[number]>();
  rows.forEach((row) => {
    const previous = bestByUser.get(row.userId);
    if (!previous || (row.performanceScore ?? 0) > (previous.performanceScore ?? 0) || (row.performanceScore === previous.performanceScore && row.durationSeconds < previous.durationSeconds)) bestByUser.set(row.userId, row);
  });
  const entries = Array.from(bestByUser.values()).sort((a, b) => (b.performanceScore ?? 0) - (a.performanceScore ?? 0) || a.durationSeconds - b.durationSeconds).map((row, index) => ({ rank: index + 1, ...row, displayName: row.displayName || row.userName || "Jogador", isMe: row.userId === userId }));
  return { entries, myRank: entries.find((entry) => entry.isMe)?.rank || null };
}


export async function getProgressionSettings() {
  const db = await getDb();
  const defaults = { id: 1, intermediateXp: 100, advancedXp: 250, basicMaxXp: 25, intermediateMaxXp: 40, advancedMaxXp: 55, bonus90Xp: 4, bonus95Xp: 10 };
  if (!db) return defaults;
  const row = await db.select().from(playerBoostSettings).where(eq(playerBoostSettings.id, 1)).limit(1);
  return row[0] || defaults;
}


export async function saveProgressionSettings(updatedBy: number, values: { intermediateXp: number; advancedXp: number; basicMaxXp: number; intermediateMaxXp: number; advancedMaxXp: number; bonus90Xp: number; bonus95Xp: number }) {
  const db = await getDb();
  if (!db) return null;
  const current = await db.select().from(playerBoostSettings).where(eq(playerBoostSettings.id, 1)).limit(1);
  if (current[0]) await db.update(playerBoostSettings).set({ ...values, updatedBy, updatedAt: new Date() }).where(eq(playerBoostSettings.id, 1));
  else await db.insert(playerBoostSettings).values({ id: 1, ...values, updatedBy });
  return getProgressionSettings();
}


export async function getAdminUsers() {
  const db = await getDb();
  if (!db) return [];
  return db.select({ id: users.id, name: users.name, email: users.email, role: users.role, lastSignedIn: users.lastSignedIn, createdAt: users.createdAt, xp: playerProfiles.xp, position: playerProfiles.position }).from(users).leftJoin(playerProfiles, eq(playerProfiles.userId, users.id)).orderBy(desc(users.lastSignedIn)).limit(100);
}


export async function setUserRole(userId: number, role: "admin" | "user") {
  const db = await getDb();
  if (!db) return null;
  await db.update(users).set({ role }).where(eq(users.id, userId));
  return getAdminUsers();
}


export async function getAdminStats() {
  const db = await getDb();
  if (!db) return { users: 0, results: 0, challenges: 0 };
  const [usersCount, resultsCount, challengesCount] = await Promise.all([
    db.select({ value: count() }).from(users),
    db.select({ value: count() }).from(trainingResults),
    db.select({ value: count() }).from(socialChallenges),
  ]);
  return { users: Number(usersCount[0]?.value || 0), results: Number(resultsCount[0]?.value || 0), challenges: Number(challengesCount[0]?.value || 0) };
}


export async function createAdminExercise(input: { title: string; skill: string; executionLevel: "Básico" | "Intermédio" | "Avançado"; positions: string[]; minutes: number; detail: string; goal: string; equipment: string; rest: string; coaching: string; steps: string[]; videoUrl?: string; maxXp: number; createdBy: number }) {
  const db = await getDb();
  if (!db) return null;
  await db.insert(trainingExercises).values({ ...input, videoUrl: input.videoUrl || null, positions: JSON.stringify(input.positions), steps: JSON.stringify(input.steps), active: 1 });
  return getTrainingCatalog();
}


export async function updateAdminExercise(id: number, input: Omit<Parameters<typeof createAdminExercise>[0], "createdBy">) {
  const db = await getDb();
  if (!db) return null;
  await db.update(trainingExercises).set({ ...input, videoUrl: input.videoUrl || null, positions: JSON.stringify(input.positions), steps: JSON.stringify(input.steps), updatedAt: new Date() }).where(eq(trainingExercises.id, id));
  return getTrainingCatalog();
}


export async function deleteAdminExercise(id: number) {
  const db = await getDb();
  if (!db) return null;
  await db.update(trainingExercises).set({ active: 0, updatedAt: new Date() }).where(eq(trainingExercises.id, id));
  return getTrainingCatalog();
}


export async function searchSocialUsers(query: string, currentUserId: number) {
  const db = await getDb();
  if (!db || !query.trim()) return [];
  const rows = await db.select({ userId: users.id, name: users.name, displayName: playerProfiles.displayName, position: playerProfiles.position, xp: playerProfiles.xp })
    .from(users)
    .leftJoin(playerProfiles, eq(playerProfiles.userId, users.id))
    .where(and(ne(users.id, currentUserId), or(like(playerProfiles.displayName, `%${query.trim()}%`), like(users.name, `%${query.trim()}%`))))
    .limit(20);
  return rows.map((row) => ({ userId: row.userId, displayName: row.displayName || row.name || "Jogador", position: row.position || "medio", xp: row.xp || 0 }));
}


export async function getSocialFriendships(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const friendships = await db.select().from(socialFriendships)
    .where(or(eq(socialFriendships.requesterId, userId), eq(socialFriendships.recipientId, userId)))
    .orderBy(desc(socialFriendships.updatedAt));
  const otherIds = friendships.map((friendship) => friendship.requesterId === userId ? friendship.recipientId : friendship.requesterId);
  if (!otherIds.length) return [];
  const profiles = await db.select({ userId: users.id, name: users.name, displayName: playerProfiles.displayName, position: playerProfiles.position, xp: playerProfiles.xp, lastSignedIn: users.lastSignedIn })
    .from(users)
    .leftJoin(playerProfiles, eq(playerProfiles.userId, users.id))
    .where(inArray(users.id, otherIds));
  const byUserId = new Map(profiles.map((profile) => [profile.userId, profile]));
  return friendships.map((friendship) => {
    const otherId = friendship.requesterId === userId ? friendship.recipientId : friendship.requesterId;
    const profile = byUserId.get(otherId);
    return { id: friendship.id, status: friendship.status, requesterId: friendship.requesterId, recipientId: friendship.recipientId, isIncoming: friendship.recipientId === userId, createdAt: friendship.createdAt, updatedAt: friendship.updatedAt, userId: otherId, displayName: profile?.displayName || profile?.name || "Jogador", position: profile?.position || "medio", xp: profile?.xp || 0, lastActiveAt: profile?.lastSignedIn || null };
  });
}


export async function createSocialFriendRequest(requesterId: number, recipientId: number) {
  const db = await getDb();
  if (!db || requesterId === recipientId) return null;
  const existing = await db.select().from(socialFriendships)
    .where(or(and(eq(socialFriendships.requesterId, requesterId), eq(socialFriendships.recipientId, recipientId)), and(eq(socialFriendships.requesterId, recipientId), eq(socialFriendships.recipientId, requesterId))))
    .limit(1);
  if (existing[0]) return existing[0];
  await db.insert(socialFriendships).values({ requesterId, recipientId, status: "pending" });
  const created = await db.select().from(socialFriendships).where(and(eq(socialFriendships.requesterId, requesterId), eq(socialFriendships.recipientId, recipientId))).limit(1);
  return created[0] || null;
}


export async function respondToSocialFriendRequest(userId: number, friendshipId: number, status: "accepted" | "declined") {
  const db = await getDb();
  if (!db) return null;
  const existing = await db.select().from(socialFriendships).where(and(eq(socialFriendships.id, friendshipId), eq(socialFriendships.recipientId, userId), eq(socialFriendships.status, "pending"))).limit(1);
  if (!existing[0]) return null;
  await db.update(socialFriendships).set({ status, updatedAt: new Date() }).where(eq(socialFriendships.id, friendshipId));
  const updated = await db.select().from(socialFriendships).where(eq(socialFriendships.id, friendshipId)).limit(1);
  return updated[0] || null;
}


async function areSocialFriends(userId: number, friendId: number) {
  const db = await getDb();
  if (!db) return false;
  const result = await db.select().from(socialFriendships).where(and(or(and(eq(socialFriendships.requesterId, userId), eq(socialFriendships.recipientId, friendId)), and(eq(socialFriendships.requesterId, friendId), eq(socialFriendships.recipientId, userId))), eq(socialFriendships.status, "accepted"))).limit(1);
  return Boolean(result[0]);
}


export async function getSocialMessages(userId: number, friendId: number) {
  const db = await getDb();
  if (!db || !(await areSocialFriends(userId, friendId))) return [];
  const messages = await db.select().from(socialMessages).where(or(and(eq(socialMessages.senderId, userId), eq(socialMessages.recipientId, friendId)), and(eq(socialMessages.senderId, friendId), eq(socialMessages.recipientId, userId))));
  return messages.map((message) => ({ ...message, fromMe: message.senderId === userId }));
}


export async function sendSocialMessage(senderId: number, recipientId: number, body: string) {
  const db = await getDb();
  const cleanBody = body.trim();
  if (!db || !cleanBody || cleanBody.length > 500 || !(await areSocialFriends(senderId, recipientId))) return null;
  await db.insert(socialMessages).values({ senderId, recipientId, body: cleanBody });
  const created = await db.select().from(socialMessages).where(and(eq(socialMessages.senderId, senderId), eq(socialMessages.recipientId, recipientId), eq(socialMessages.body, cleanBody))).orderBy(desc(socialMessages.createdAt)).limit(1);
  return created[0] ? { ...created[0], fromMe: true } : null;
}


export async function getUnreadSocialMessageCount(userId: number) {
  const db = await getDb();
  if (!db) return 0;
  const result = await db.select({ value: count() }).from(socialMessages).where(and(eq(socialMessages.recipientId, userId), isNull(socialMessages.readAt)));
  return Number(result[0]?.value || 0);
}


export async function markSocialMessagesRead(userId: number, friendId: number) {
  const db = await getDb();
  if (!db || !(await areSocialFriends(userId, friendId))) return { success: false };
  await db.update(socialMessages).set({ readAt: new Date() }).where(and(eq(socialMessages.senderId, friendId), eq(socialMessages.recipientId, userId), isNull(socialMessages.readAt)));
  return { success: true };
}


async function canGroupUserAddMember(ownerId: number, memberId: number) {
  return ownerId === memberId || await areSocialFriends(ownerId, memberId);
}


export async function getSocialGroups(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const memberships = await db.select().from(socialGroupMembers).where(eq(socialGroupMembers.userId, userId));
  if (!memberships.length) return [];
  const groups = await db.select().from(socialGroups).where(inArray(socialGroups.id, memberships.map((member) => member.groupId))).orderBy(desc(socialGroups.createdAt));
  const allMembers = await db.select().from(socialGroupMembers).where(inArray(socialGroupMembers.groupId, groups.map((group) => group.id)));
  const memberIds = allMembers.map((member) => member.userId);
  const profiles = memberIds.length ? await db.select({ userId: users.id, displayName: playerProfiles.displayName, name: users.name }).from(users).leftJoin(playerProfiles, eq(playerProfiles.userId, users.id)).where(inArray(users.id, memberIds)) : [];
  const profileMap = new Map(profiles.map((profile) => [profile.userId, profile.displayName || profile.name || "Jogador"]));
  return groups.map((group) => ({ ...group, memberIds: allMembers.filter((member) => member.groupId === group.id).map((member) => member.userId), members: allMembers.filter((member) => member.groupId === group.id).map((member) => ({ userId: member.userId, displayName: profileMap.get(member.userId) || "Jogador" })) }));
}


export async function createSocialGroup(ownerId: number, name: string, avatar: string, memberIds: number[]) {
  const db = await getDb();
  const cleanName = name.trim();
  const uniqueMembers = Array.from(new Set(memberIds.filter((id) => Number.isInteger(id) && id !== ownerId)));
  if (!db || !cleanName || cleanName.length > 80 || uniqueMembers.length > 3) return null;
  const allowed = await Promise.all(uniqueMembers.map((memberId) => canGroupUserAddMember(ownerId, memberId)));
  if (allowed.some((value) => !value)) return null;
  await db.insert(socialGroups).values({ ownerId, name: cleanName, avatar: avatar.trim().slice(0, 3).toUpperCase() || "GR" });
  const created = await db.select().from(socialGroups).where(and(eq(socialGroups.ownerId, ownerId), eq(socialGroups.name, cleanName))).orderBy(desc(socialGroups.createdAt)).limit(1);
  const group = created[0];
  if (!group) return null;
  await db.insert(socialGroupMembers).values([ownerId, ...uniqueMembers].map((userId) => ({ groupId: group.id, userId })));
  return { ...group, memberIds: [ownerId, ...uniqueMembers] };
}


export async function removeSocialGroupMember(ownerId: number, groupId: number, memberId: number) {
  const db = await getDb();
  if (!db) return { success: false };
  const group = await db.select().from(socialGroups).where(and(eq(socialGroups.id, groupId), eq(socialGroups.ownerId, ownerId))).limit(1);
  if (!group[0] || memberId === ownerId) return { success: false };
  await db.delete(socialGroupMembers).where(and(eq(socialGroupMembers.groupId, groupId), eq(socialGroupMembers.userId, memberId)));
  return { success: true };
}


async function isSocialGroupMember(userId: number, groupId: number) {
  const db = await getDb();
  if (!db) return false;
  const result = await db.select().from(socialGroupMembers).where(and(eq(socialGroupMembers.groupId, groupId), eq(socialGroupMembers.userId, userId))).limit(1);
  return Boolean(result[0]);
}


export async function getSocialGroupMessages(userId: number, groupId: number) {
  const db = await getDb();
  if (!db || !(await isSocialGroupMember(userId, groupId))) return [];
  const messages = await db.select().from(socialGroupMessages).where(eq(socialGroupMessages.groupId, groupId)).orderBy(socialGroupMessages.createdAt);
  return messages.map((message) => ({ ...message, fromMe: message.senderId === userId }));
}


export async function sendSocialGroupMessage(senderId: number, groupId: number, body: string) {
  const db = await getDb();
  const cleanBody = body.trim();
  if (!db || !cleanBody || cleanBody.length > 500 || !(await isSocialGroupMember(senderId, groupId))) return null;
  await db.insert(socialGroupMessages).values({ groupId, senderId, body: cleanBody });
  const created = await db.select().from(socialGroupMessages).where(and(eq(socialGroupMessages.groupId, groupId), eq(socialGroupMessages.senderId, senderId), eq(socialGroupMessages.body, cleanBody))).orderBy(desc(socialGroupMessages.createdAt)).limit(1);
  return created[0] ? { ...created[0], fromMe: true } : null;
}


async function getChallengeProfiles(userIds: number[]) {
  const db = await getDb();
  if (!db || !userIds.length) return new Map<number, string>();
  const rows = await db.select({ userId: users.id, displayName: playerProfiles.displayName, name: users.name })
    .from(users)
    .leftJoin(playerProfiles, eq(playerProfiles.userId, users.id))
    .where(inArray(users.id, userIds));
  return new Map(rows.map((row) => [row.userId, row.displayName || row.name || "Jogador"]));
}


export async function createSocialChallenge(creatorId: number, title: string, skill: string, executionLevel: "Básico" | "Intermédio" | "Avançado", visibility: "public" | "private", target: number, unit: string, friendIds: number[]) {
  const db = await getDb();
  const cleanTitle = title.trim();
  const cleanUnit = unit.trim().slice(0, 24) || "sessões";
  const uniqueFriendIds = Array.from(new Set(friendIds.filter((id) => Number.isInteger(id) && id !== creatorId)));
  if (!db || !cleanTitle || cleanTitle.length > 120 || target < 1 || target > 1000 || (visibility === "private" && !uniqueFriendIds.length) || uniqueFriendIds.length > 10) return null;
  const allowed = await Promise.all(uniqueFriendIds.map((friendId) => areSocialFriends(creatorId, friendId)));
  if (allowed.some((value) => !value)) return null;
  const startsAt = new Date();
  const endsAt = new Date(startsAt.getTime() + 7 * 24 * 60 * 60 * 1000);
  await db.insert(socialChallenges).values({ creatorId, title: cleanTitle, skill, executionLevel, visibility, target, unit: cleanUnit, startsAt, endsAt });
  const created = await db.select().from(socialChallenges).where(and(eq(socialChallenges.creatorId, creatorId), eq(socialChallenges.title, cleanTitle))).orderBy(desc(socialChallenges.createdAt)).limit(1);
  const challenge = created[0];
  if (!challenge) return null;
  await db.insert(socialChallengeParticipants).values([{ challengeId: challenge.id, userId: creatorId, status: "accepted" }, ...uniqueFriendIds.map((userId) => ({ challengeId: challenge.id, userId, status: "invited" as const }))]);
  return getSocialChallenges(creatorId);
}


export async function getSocialChallenges(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const memberships = await db.select().from(socialChallengeParticipants).where(eq(socialChallengeParticipants.userId, userId));
  const memberChallengeIds = memberships.map((membership) => membership.challengeId);
  const challenges = await db.select().from(socialChallenges).where(memberChallengeIds.length ? or(inArray(socialChallenges.id, memberChallengeIds), eq(socialChallenges.visibility, "public")) : eq(socialChallenges.visibility, "public")).orderBy(desc(socialChallenges.createdAt));
  if (!challenges.length) return [];
  const challengeIds = challenges.map((challenge) => challenge.id);
  const allParticipants = await db.select().from(socialChallengeParticipants).where(inArray(socialChallengeParticipants.challengeId, challengeIds));
  const profileMap = await getChallengeProfiles(Array.from(new Set([...(challenges.map((challenge) => challenge.creatorId)), ...allParticipants.map((participant) => participant.userId)])));
  return challenges.map((challenge) => ({
    ...challenge,
    creatorName: profileMap.get(challenge.creatorId) || "Jogador",
    participants: allParticipants.filter((participant) => participant.challengeId === challenge.id).map((participant) => ({ ...participant, displayName: profileMap.get(participant.userId) || "Jogador", isMe: participant.userId === userId })),
  }));
}


export async function joinPublicSocialChallenge(userId: number, challengeId: number) {
  const db = await getDb();
  if (!db) return null;
  const challenge = await db.select().from(socialChallenges).where(and(eq(socialChallenges.id, challengeId), eq(socialChallenges.visibility, "public"))).limit(1);
  if (!challenge[0] || challenge[0].endsAt.getTime() < Date.now()) return null;
  const existing = await db.select().from(socialChallengeParticipants).where(and(eq(socialChallengeParticipants.challengeId, challengeId), eq(socialChallengeParticipants.userId, userId))).limit(1);
  if (existing[0]) return { success: true };
  await db.insert(socialChallengeParticipants).values({ challengeId, userId, status: "accepted" });
  return { success: true };
}


export async function respondToSocialChallenge(userId: number, participantId: number, status: "accepted" | "declined") {
  const db = await getDb();
  if (!db) return null;
  const existing = await db.select().from(socialChallengeParticipants).where(and(eq(socialChallengeParticipants.id, participantId), eq(socialChallengeParticipants.userId, userId), eq(socialChallengeParticipants.status, "invited"))).limit(1);
  if (!existing[0]) return null;
  await db.update(socialChallengeParticipants).set({ status, respondedAt: new Date() }).where(eq(socialChallengeParticipants.id, participantId));
  return { success: true };
}


export async function updateSocialChallengeProgress(userId: number, participantId: number, progress: number) {
  const db = await getDb();
  if (!db || progress < 0 || progress > 1000) return null;
  const existing = await db.select({ participant: socialChallengeParticipants, challenge: socialChallenges })
    .from(socialChallengeParticipants)
    .innerJoin(socialChallenges, eq(socialChallenges.id, socialChallengeParticipants.challengeId))
    .where(and(eq(socialChallengeParticipants.id, participantId), eq(socialChallengeParticipants.userId, userId), or(eq(socialChallengeParticipants.status, "accepted"), eq(socialChallengeParticipants.status, "completed"))))
    .limit(1);
  if (!existing[0]) return null;
  const completed = progress >= existing[0].challenge.target;
  await db.update(socialChallengeParticipants).set({ progress, status: completed ? "completed" : "accepted", completedAt: completed ? new Date() : null }).where(eq(socialChallengeParticipants.id, participantId));
  return { success: true, completed };
}


export async function recordSocialChallengeTraining(userId: number, skill: string, executionLevel: "Básico" | "Intermédio" | "Avançado") {
  const db = await getDb();
  if (!db) return { updated: 0 };
  const matches = await db.select({ participantId: socialChallengeParticipants.id, progress: socialChallengeParticipants.progress, target: socialChallenges.target })
    .from(socialChallengeParticipants)
    .innerJoin(socialChallenges, eq(socialChallenges.id, socialChallengeParticipants.challengeId))
    .where(and(eq(socialChallengeParticipants.userId, userId), eq(socialChallengeParticipants.status, "accepted"), eq(socialChallenges.skill, skill), eq(socialChallenges.executionLevel, executionLevel), eq(socialChallenges.status, "active")));
  for (const match of matches) {
    const progress = Math.min(match.target, match.progress + 1);
    await db.update(socialChallengeParticipants).set({ progress, status: progress >= match.target ? "completed" : "accepted", completedAt: progress >= match.target ? new Date() : null }).where(eq(socialChallengeParticipants.id, match.participantId));
  }
  return { updated: matches.length };
}