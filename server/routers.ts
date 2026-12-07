import { z } from "zod";

import * as argon2 from "argon2";

import { TRPCError } from "@trpc/server";

import { createLocalUser, getUserByEmail } from "./db";

import { checkAuthRateLimit } from "./_core/authRateLimit";

import {

  createLocalSession,

  deleteLocalSession,

} from "./_core/localAuth";

import {

  LOCAL_SESSION_COOKIE,

    getLocalSessionToken,

  getLocalCookieOptions,

} from "./_core/localCookies";

import { systemRouter } from "./_core/systemRouter";

import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";

import { createAdminExercise, createSocialChallenge, createSocialFriendRequest, createSocialGroup, deleteAdminExercise, getAdminStats, getAdminUsers, getPlayerProfile, getProgressionSettings, getSocialChallenges, getSocialFriendships, getSocialGroupMessages, getSocialGroups, getSocialMessages, getTrainingCatalog, getTrainingLeaderboard, getUnreadSocialMessageCount, joinPublicSocialChallenge, markSocialMessagesRead, recordSocialChallengeTraining, removeSocialGroupMember, respondToSocialChallenge, respondToSocialFriendRequest, saveProgressionSettings, saveTrainingResult, searchSocialUsers, sendSocialGroupMessage, sendSocialMessage, setUserRole, updateAdminExercise, updateSocialChallengeProgress, upsertPlayerProfile } from "./db";

const jsonText = z.string().max(2_000_000);

const limitedAuthProcedure = publicProcedure.use(

  ({ ctx, next }) => {

    checkAuthRateLimit(ctx.req);

    return next();

  }

);

export const appRouter = router({

  system: systemRouter,

  auth: router({

register: limitedAuthProcedure

  .input(

    z.object({

      name: z.string().trim().min(1).max(120),

      email: z.email().max(320),

      password: z.string().min(12).max(128),

    })

  )

  .mutation(async ({ ctx, input }) => {

    let user;

    try {

      user = await createLocalUser(

        input.name,

        input.email,

        input.password

      );

    } catch (error) {

      if (

        error instanceof Error &&

        error.message === "Email already registered"

      ) {

        throw new TRPCError({

          code: "CONFLICT",

          message: "Não foi possível criar a conta com este email.",

        });

      }

      if (

        error instanceof Error &&

        error.message === "Invalid registration data"

      ) {

        throw new TRPCError({

          code: "BAD_REQUEST",

          message: "Verifica os dados do registo.",

        });

      }

      throw new TRPCError({

        code: "INTERNAL_SERVER_ERROR",

        message: "Não foi possível criar a conta.",

      });

    }

    try {

      const token = await createLocalSession(user.id);

      ctx.res.cookie(

        LOCAL_SESSION_COOKIE,

        token,

        getLocalCookieOptions(ctx.req)

      );

    } catch {

      throw new TRPCError({

        code: "INTERNAL_SERVER_ERROR",

        message: "Conta criada, mas não foi possível iniciar a sessão.",

      });

    }

    return {

      success: true,

      user: {

        id: user.id,

        name: user.name,

        email: user.email,

      },

    };

  }),

login: limitedAuthProcedure

  .input(

    z.object({

      email: z.string().trim().email().max(320),

      password: z.string().min(1).max(128),

    })

  )

  .mutation(async ({ ctx, input }) => {

    const email = input.email.trim().toLowerCase();

    const invalidCredentials = () =>

      new TRPCError({

        code: "UNAUTHORIZED",

        message: "Email ou palavra-passe incorretos.",

      });

    let user;

    try {

      user = await getUserByEmail(email);

    } catch {

      throw new TRPCError({

        code: "INTERNAL_SERVER_ERROR",

        message: "Não foi possível iniciar sessão.",

      });

    }

    // Só as contas locais podem utilizar palavra-passe.

    if (

      !user ||

      user.loginMethod !== "local" ||

      !user.passwordHash

    ) {

      throw invalidCredentials();

    }

    let passwordValid = false;

    try {

      passwordValid = await argon2.verify(

        user.passwordHash,

        input.password

      );

    } catch {

      throw new TRPCError({

        code: "INTERNAL_SERVER_ERROR",

        message: "Não foi possível verificar a palavra-passe.",

      });

    }

    if (!passwordValid) {

      throw invalidCredentials();

    }

    try {

      const token = await createLocalSession(user.id);

      ctx.res.cookie(

        LOCAL_SESSION_COOKIE,

        token,

        getLocalCookieOptions(ctx.req)

      );

    } catch {

      throw new TRPCError({

        code: "INTERNAL_SERVER_ERROR",

        message: "Não foi possível criar a sessão.",

      });

    }

    return {

      success: true,

      user: {

        id: user.id,

        name: user.name,

        email: user.email,

        role: user.role,

      },

    };

  }),

me: publicProcedure.query(({ ctx }) => {

  if (!ctx.user) {

    return null;

  }

  const {

    passwordHash,

    ...safeUser

  } = ctx.user;

  return safeUser;

}),

logout: publicProcedure.mutation(async ({ ctx }) => {

  const token = getLocalSessionToken(ctx.req);

  // 1. Invalidar a sessão local no MySQL.

  if (token) {

    try {

      await deleteLocalSession(token);

    } catch (error) {

      console.error(

        "[PlayerBoost] Failed to delete session:",

        error

      );

      throw new TRPCError({

        code: "INTERNAL_SERVER_ERROR",

        message: "Não foi possível terminar a sessão.",

      });

    }

  }

  // 2. Remover o cookie local do navegador.

  const localCookieOptions = getLocalCookieOptions(ctx.req);

  ctx.res.clearCookie(LOCAL_SESSION_COOKIE, {

    httpOnly: localCookieOptions.httpOnly,

    secure: localCookieOptions.secure,

    sameSite: localCookieOptions.sameSite,

    path: localCookieOptions.path,

  });

  return { success: true } as const;

}),

  }),

  profile: router({

    get: protectedProcedure.query(async ({ ctx }) => {

      const profile = await getPlayerProfile(ctx.user.id);

      return profile ? {

        ...profile,

        sessions: JSON.parse(profile.sessions),

        completed: JSON.parse(profile.completed),

        records: JSON.parse(profile.records),

        achievements: JSON.parse(profile.achievements),

        achievementHistory: JSON.parse(profile.achievementHistory || "[]"),

      } : null;

    }),

    save: protectedProcedure.input(z.object({

      expectedUserId: z.number().int().positive(),

      displayName: z.string().trim().min(1).max(120),

      position: z.string().min(1).max(24),

      xp: z.number().int().min(0).max(10_000_000),

      sessions: jsonText,

      completed: jsonText,

      records: jsonText,

      achievements: jsonText,

      achievementHistory: jsonText,

    })).mutation(async ({ ctx, input }) => {

      const { expectedUserId, ...profile } = input;

      if (expectedUserId !== ctx.user.id) {

        throw new TRPCError({ code: "FORBIDDEN", message: "A conta mudou. Volta a carregar o perfil." });

      }

      const saved = await upsertPlayerProfile({ ...profile, userId: ctx.user.id });

      return saved ? { ...saved, syncedAt: saved.updatedAt } : null;

    }),

  }),

  training: router({

    catalog: protectedProcedure.query(() => getTrainingCatalog()),

    progression: protectedProcedure.query(() => getProgressionSettings()),

    saveResult: protectedProcedure.input(z.object({ exerciseId: z.string().min(1).max(100), exerciseTitle: z.string().min(1).max(120), skill: z.enum(["drible", "passe", "remate", "fisico"]), executionLevel: z.enum(["Básico", "Intermédio", "Avançado"]), position: z.enum(["guarda-redes", "defesa", "medio", "avancado"]), durationSeconds: z.number().int().min(0).max(86_400), sets: z.number().int().min(1).max(20), reps: z.number().int().min(1).max(200), rating: z.number().int().min(1).max(5), performanceScore: z.number().int().min(0).max(100), xpEarned: z.number().int().min(0).max(100) })).mutation(({ ctx, input }) => saveTrainingResult({ userId: ctx.user.id, ...input })),

    leaderboard: protectedProcedure.input(z.object({ exerciseId: z.string().min(1).max(100) })).query(({ ctx, input }) => getTrainingLeaderboard(input.exerciseId, ctx.user.id)),

  }),

  admin: router({

    stats: adminProcedure.query(() => getAdminStats()),

    users: adminProcedure.query(() => getAdminUsers()),

    exercises: adminProcedure.query(() => getTrainingCatalog()),

    settings: adminProcedure.query(() => getProgressionSettings()),

    setRole: adminProcedure.input(z.object({ userId: z.number().int().positive(), role: z.enum(["admin", "user"]) })).mutation(({ input }) => setUserRole(input.userId, input.role)),

    saveSettings: adminProcedure.input(z.object({ intermediateXp: z.number().int().min(1).max(10_000), advancedXp: z.number().int().min(2).max(20_000), basicMaxXp: z.number().int().min(1).max(100), intermediateMaxXp: z.number().int().min(1).max(150), advancedMaxXp: z.number().int().min(1).max(200), bonus90Xp: z.number().int().min(0).max(50), bonus95Xp: z.number().int().min(0).max(50) })).mutation(({ ctx, input }) => saveProgressionSettings(ctx.user.id, input)),

    createExercise: adminProcedure.input(z.object({ title: z.string().trim().min(3).max(120), skill: z.enum(["drible", "passe", "remate", "fisico"]), executionLevel: z.enum(["Básico", "Intermédio", "Avançado"]), positions: z.array(z.enum(["guarda-redes", "defesa", "medio", "avancado"])).min(1).max(4), minutes: z.number().int().min(1).max(180), detail: z.string().trim().min(5).max(500), goal: z.string().trim().min(5).max(300), equipment: z.string().trim().min(1).max(160), rest: z.string().trim().min(1).max(80), coaching: z.string().trim().min(1).max(300), steps: z.array(z.string().trim().min(1).max(200)).min(1).max(8), videoUrl: z.string().trim().max(500).refine((value) => !value || /^https?:\/\//i.test(value), "O vídeo deve começar por http:// ou https://").default(""), maxXp: z.number().int().min(1).max(200) })).mutation(({ ctx, input }) => createAdminExercise({ ...input, createdBy: ctx.user.id })),

    updateExercise: adminProcedure.input(z.object({ id: z.number().int().positive(), title: z.string().trim().min(3).max(120), skill: z.enum(["drible", "passe", "remate", "fisico"]), executionLevel: z.enum(["Básico", "Intermédio", "Avançado"]), positions: z.array(z.enum(["guarda-redes", "defesa", "medio", "avancado"])).min(1).max(4), minutes: z.number().int().min(1).max(180), detail: z.string().trim().min(5).max(500), goal: z.string().trim().min(5).max(300), equipment: z.string().trim().min(1).max(160), rest: z.string().trim().min(1).max(80), coaching: z.string().trim().min(1).max(300), steps: z.array(z.string().trim().min(1).max(200)).min(1).max(8), videoUrl: z.string().trim().max(500).refine((value) => !value || /^https?:\/\//i.test(value), "O vídeo deve começar por http:// ou https://").default(""), maxXp: z.number().int().min(1).max(200) })).mutation(({ input }) => { const { id, ...exercise } = input; return updateAdminExercise(id, exercise); }),

    deleteExercise: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ input }) => deleteAdminExercise(input.id)),

  }),

  social: router({

    searchUsers: protectedProcedure.input(z.object({ query: z.string().trim().min(1).max(80) })).query(({ ctx, input }) => searchSocialUsers(input.query, ctx.user.id)),

    friendships: protectedProcedure.query(({ ctx }) => getSocialFriendships(ctx.user.id)),

    sendFriendRequest: protectedProcedure.input(z.object({ recipientId: z.number().int().positive() })).mutation(({ ctx, input }) => createSocialFriendRequest(ctx.user.id, input.recipientId)),

    respondFriendRequest: protectedProcedure.input(z.object({ friendshipId: z.number().int().positive(), status: z.enum(["accepted", "declined"]) })).mutation(({ ctx, input }) => respondToSocialFriendRequest(ctx.user.id, input.friendshipId, input.status)),

    messages: protectedProcedure.input(z.object({ friendId: z.number().int().positive() })).query(({ ctx, input }) => getSocialMessages(ctx.user.id, input.friendId)),

    sendMessage: protectedProcedure.input(z.object({ recipientId: z.number().int().positive(), body: z.string().trim().min(1).max(500) })).mutation(({ ctx, input }) => sendSocialMessage(ctx.user.id, input.recipientId, input.body)),

    unreadCount: protectedProcedure.query(({ ctx }) => getUnreadSocialMessageCount(ctx.user.id)),

    markMessagesRead: protectedProcedure.input(z.object({ friendId: z.number().int().positive() })).mutation(({ ctx, input }) => markSocialMessagesRead(ctx.user.id, input.friendId)),

    groups: protectedProcedure.query(({ ctx }) => getSocialGroups(ctx.user.id)),

    createGroup: protectedProcedure.input(z.object({ name: z.string().trim().min(1).max(80), avatar: z.string().trim().max(3).default("GR"), memberIds: z.array(z.number().int().positive()).max(3) })).mutation(({ ctx, input }) => createSocialGroup(ctx.user.id, input.name, input.avatar, input.memberIds)),

    removeGroupMember: protectedProcedure.input(z.object({ groupId: z.number().int().positive(), memberId: z.number().int().positive() })).mutation(({ ctx, input }) => removeSocialGroupMember(ctx.user.id, input.groupId, input.memberId)),

    groupMessages: protectedProcedure.input(z.object({ groupId: z.number().int().positive() })).query(({ ctx, input }) => getSocialGroupMessages(ctx.user.id, input.groupId)),

    sendGroupMessage: protectedProcedure.input(z.object({ groupId: z.number().int().positive(), body: z.string().trim().min(1).max(500) })).mutation(({ ctx, input }) => sendSocialGroupMessage(ctx.user.id, input.groupId, input.body)),

    challenges: protectedProcedure.query(({ ctx }) => getSocialChallenges(ctx.user.id)),

    joinChallenge: protectedProcedure.input(z.object({ challengeId: z.number().int().positive() })).mutation(({ ctx, input }) => joinPublicSocialChallenge(ctx.user.id, input.challengeId)),

    recordChallengeTraining: protectedProcedure.input(z.object({ skill: z.enum(["drible", "passe", "remate", "fisico"]), executionLevel: z.enum(["Básico", "Intermédio", "Avançado"]) })).mutation(({ ctx, input }) => recordSocialChallengeTraining(ctx.user.id, input.skill, input.executionLevel)),

    createChallenge: protectedProcedure.input(z.object({ title: z.string().trim().min(3).max(120), skill: z.enum(["drible", "passe", "remate", "fisico"]), executionLevel: z.enum(["Básico", "Intermédio", "Avançado"]), visibility: z.enum(["public", "private"]), target: z.number().int().min(1).max(1000), unit: z.string().trim().min(1).max(24), friendIds: z.array(z.number().int().positive()).max(10) })).mutation(({ ctx, input }) => createSocialChallenge(ctx.user.id, input.title, input.skill, input.executionLevel, input.visibility, input.target, input.unit, input.friendIds)),

    respondChallenge: protectedProcedure.input(z.object({ participantId: z.number().int().positive(), status: z.enum(["accepted", "declined"]) })).mutation(({ ctx, input }) => respondToSocialChallenge(ctx.user.id, input.participantId, input.status)),

    updateChallengeProgress: protectedProcedure.input(z.object({ participantId: z.number().int().positive(), progress: z.number().int().min(0).max(1000) })).mutation(({ ctx, input }) => updateSocialChallengeProgress(ctx.user.id, input.participantId, input.progress)),

  }),

});

export type AppRouter = typeof appRouter;
