import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  EMPTY_SESSION,
  formatSessionDate,
  defaultProgressionSettings,
  getSkillLevelWithEvidence,
  getSkillProgressStats,
  getRadarSkillScore,
  getTrainingXp,
  getPerformanceScore,
  XP_RULES,
  positionFocus,
  positionQuestions,
  trainingItems,
  type PositionKey,
  type Session,
  type SkillKey,
  type TrainingRecord,
  type TrainingItem,
} from "@/lib/player-data";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";

type TrainingRecords = Record<string, TrainingRecord[]>;
export type AchievementEvent = { id: string; title: string; description: string; target: string };
export type AchievementHistoryItem = AchievementEvent & { unlockedAt: string };

type PlayerContextValue = {
  name: string;
  setName: (value: string) => void;
  loggedIn: boolean;
  accountEmail: string;
  signOut: () => Promise<void>;
  syncPending: boolean;
  lastSyncedAt: Date | null;
  position: PositionKey;
  setPosition: (value: PositionKey) => void;
  xp: number;
  level: number;
  skillXp: Record<SkillKey, number>;
  skillLevels: Record<SkillKey, string>;
  skillProgress: Record<SkillKey, { sessions: number; averagePerformance: number; bestPerformance: number }>;
  sessions: Session[];
  latest: Session;
  hasAssessment: boolean;
  completed: string[];
  completedCount: number;
  currentWeek: number;
  weakestSkill: SkillKey;
  lastResult: Session | null;
  records: TrainingRecords;
  achievement: AchievementEvent | null;
  achievementHistory: AchievementHistoryItem[];
  replayAchievement: (event: AchievementEvent) => void;
  dismissAchievement: () => void;
  toast: string;
  setToast: (value: string) => void;
  completeAssessment: (answers: Record<number, number>) => Session;
  saveTrainingRecord: (id: string, record: Omit<TrainingRecord, "date">, itemOverride?: TrainingItem) => void;
  exportData: () => void;
  clearProgress: () => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);



export function PlayerProvider({ children }: { children: ReactNode }) {
const [name, setName] = useState("");
const [position, setPosition] = useState<PositionKey>("medio");
const [xp, setXp] = useState(0);
const [sessions, setSessions] = useState<Session[]>([]);
const [completed, setCompleted] = useState<string[]>([]);
const [records, setRecords] = useState<TrainingRecords>({});
const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>([]);
const [achievementHistory, setAchievementHistory] = useState<AchievementHistoryItem[]>([]);
  const [achievement, setAchievement] = useState<AchievementEvent | null>(null);
  const [lastResult, setLastResult] = useState<Session | null>(null);
  const [toast, setToast] = useState("");
  const { user, isAuthenticated, loading: authLoading, logout } = useAuth();
  const profileQuery = trpc.profile.get.useQuery(undefined, { enabled: isAuthenticated, retry: false });
  const profileSave = trpc.profile.save.useMutation();
  const recordChallengeTraining = trpc.social.recordChallengeTraining.useMutation();
  const progressionQuery = trpc.training.progression.useQuery(undefined, { enabled: isAuthenticated, retry: false });
  const saveRemoteTrainingResult = trpc.training.saveResult.useMutation();
  const [remoteLoaded, setRemoteLoaded] = useState(false);
  
  const [loadedUserId, setLoadedUserId] = useState<number | null>(null);
  const currentUserIdRef = useRef<number | null>(null);
  currentUserIdRef.current = user?.id ?? null;
  const lastSavedSnapshotRef = useRef<string | null>(null);

  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const progression = progressionQuery.data || defaultProgressionSettings;
  const skillXp = useMemo(() => {
    const totals: Record<SkillKey, number> = { drible: 0, passe: 0, remate: 0, fisico: 0 };
    Object.entries(records).forEach(([id, list]) => {
      const item = trainingItems.find((training) => training.id === id);
      if (!item) return;
      totals[item.skill] += list.reduce((sum, record) => sum + (record.xpEarned ?? getTrainingXp(item.level, record.rating, item.maxXp, progression)), 0);
    });
    return totals;
  }, [progression, records]);
  const skillProgress = useMemo(() => Object.fromEntries((Object.keys(skillXp) as SkillKey[]).map((skill) => [skill, getSkillProgressStats(skill, records)])) as Record<SkillKey, ReturnType<typeof getSkillProgressStats>>, [records]);
  const skillLevels = useMemo(() => Object.fromEntries((Object.keys(skillXp) as SkillKey[]).map((skill) => [skill, getSkillLevelWithEvidence(skillXp[skill], skillProgress[skill], progression)])) as Record<SkillKey, string>, [progression, skillProgress, skillXp]);
  const latest = useMemo(() => {
    const assessment = sessions[0];
    if (!assessment) return EMPTY_SESSION;
    const skills = { ...assessment.skills };
    (Object.keys(skillLevels) as SkillKey[]).forEach((skill) => {
      skills[skill] = getRadarSkillScore(assessment.skills[skill], skillProgress[skill], skillLevels[skill] as "Básico" | "Intermédio" | "Avançado");
    });
    return { ...assessment, score: Math.round(Object.values(skills).reduce((sum, value) => sum + value, 0) / 4), skills };
  }, [sessions, skillLevels, skillProgress]);
  const weakestSkill = useMemo(() => {
    const preferred = positionFocus[position].skills;
    return [...preferred, ...Object.keys(latest.skills) as SkillKey[]].sort((a, b) => latest.skills[a] - latest.skills[b])[0];
  }, [latest, position]);

  const unlockAchievement = (event: AchievementEvent) => {
    if (unlockedAchievements.includes(event.id)) return;
    setUnlockedAchievements((current) => [...current, event.id]);
    setAchievementHistory((current) => [...current, { ...event, unlockedAt: new Date().toISOString() }]);
    setAchievement(event);
  };


  // Carregar sempre o perfil da conta atual a partir do servidor.
  // Não reutilizar o resultado em cache da conta anterior.
  useEffect(() => {
    const userId = user?.id ?? null;
    setRemoteLoaded(false);
    setLoadedUserId(null);
    lastSavedSnapshotRef.current = null;
    setName("");
    setPosition("medio");
    setXp(0);
    setSessions([]);
    setCompleted([]);
    setRecords({});
    setUnlockedAchievements([]);
    setAchievementHistory([]);
    setAchievement(null);
    setLastResult(null);
    setLastSyncedAt(null);

    if (userId === null) return;
    let cancelled = false;

    void profileQuery.refetch().then((result) => {
      if (cancelled || currentUserIdRef.current !== userId || !result.isSuccess) return;
      const remote = result.data;
      const nextName = remote?.displayName ?? "";
      const nextPosition = (remote?.position as PositionKey) ?? "medio";
      const nextXp = remote?.xp ?? 0;
      const nextSessions = (remote?.sessions as Session[]) ?? [];
      const nextCompleted = (remote?.completed as string[]) ?? [];
      const nextRecords = (remote?.records as TrainingRecords) ?? {};
      const nextAchievements = (remote?.achievements as string[]) ?? [];
      const nextHistory = (remote?.achievementHistory as AchievementHistoryItem[]) ?? [];

      lastSavedSnapshotRef.current = JSON.stringify({
        displayName: nextName || "Jogador",
        position: nextPosition,
        xp: nextXp,
        sessions: JSON.stringify(nextSessions),
        completed: JSON.stringify(nextCompleted),
        records: JSON.stringify(nextRecords),
        achievements: JSON.stringify(nextAchievements),
        achievementHistory: JSON.stringify(nextHistory),
      });
      setName(nextName);
      setPosition(nextPosition);
      setXp(nextXp);
      setSessions(nextSessions);
      setCompleted(nextCompleted);
      setRecords(nextRecords);
      setUnlockedAchievements(nextAchievements);
      setAchievementHistory(nextHistory);
      setLastSyncedAt(remote?.updatedAt ? new Date(remote.updatedAt) : null);
      setLoadedUserId(userId);
      setRemoteLoaded(true);
      if (remote) setToast("Perfil sincronizado");
    }).catch(() => {
      // Se o servidor falhar, manter a sincronização bloqueada.
    });

    return () => { cancelled = true; };
    // Executar apenas quando muda a identidade autenticada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    const userId = user?.id;
    if (!isAuthenticated || userId == null || !remoteLoaded || loadedUserId !== userId || profileSave.isPending) return;

    const payload = {
      displayName: name || "Jogador",
      position,
      xp,
      sessions: JSON.stringify(sessions),
      completed: JSON.stringify(completed),
      records: JSON.stringify(records),
      achievements: JSON.stringify(unlockedAchievements),
      achievementHistory: JSON.stringify(achievementHistory),
    };
    const snapshot = JSON.stringify(payload);
    if (snapshot === lastSavedSnapshotRef.current) return;

    const timer = window.setTimeout(() => {
      if (currentUserIdRef.current !== userId) return;
      void profileSave.mutateAsync({ ...payload, expectedUserId: userId }).then((saved) => {
        if (currentUserIdRef.current !== userId) return;
        lastSavedSnapshotRef.current = snapshot;
        setLastSyncedAt(saved?.syncedAt ? new Date(saved.syncedAt) : new Date());
      }).catch(() => {
        if (currentUserIdRef.current === userId) setToast("Não foi possível sincronizar agora");
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [isAuthenticated, user?.id, loadedUserId, remoteLoaded, profileSave.isPending, name, position, xp, sessions, completed, records, unlockedAchievements, achievementHistory]);

  const completeAssessment = (answers: Record<number, number>) => {
    if (!isAuthenticated || loadedUserId !== user?.id || !remoteLoaded) {
      throw new Error("Aguarda pelo carregamento do teu perfil.");
    }
    const questions = positionQuestions[position];
    const grouped: Record<SkillKey, number[]> = { drible: [], passe: [], remate: [], fisico: [] };
    questions.forEach((item, index) => grouped[item.skill].push(answers[index] || 2));
    const skills = Object.fromEntries(Object.entries(grouped).map(([key, values]) => [key, Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 25)])) as Record<SkillKey, number>;
    const session: Session = { date: formatSessionDate(), score: Math.round(Object.values(skills).reduce((sum, value) => sum + value, 0) / 4), skills };
    setSessions((current) => [session, ...current]);
    setLastResult(session);
    if (xp < XP_RULES.levelStep && xp + XP_RULES.assessment >= XP_RULES.levelStep) unlockAchievement({ id: "level-2", title: "Nível 2", description: "Chegaste ao segundo nível de desenvolvimento.", target: `${XP_RULES.levelStep} XP` });
    const recordCount = Object.values(records).reduce((sum, list) => sum + list.length, 0);
    if (completed.length >= trainingItems.length && recordCount >= 10 && xp + 100 >= 300) unlockAchievement({ id: "platinum-prize", title: "Prémio Platina", description: "Concluíste todas as conquistas do teu percurso.", target: "Todas as conquistas anteriores" });
    setXp((current) => current + XP_RULES.assessment);
    setToast(`Avaliação de ${position} concluída · +${XP_RULES.assessment} XP`);
    return session;
  };

  const saveTrainingRecord = (id: string, record: Omit<TrainingRecord, "date">, itemOverride?: TrainingItem) => {
    if (!isAuthenticated || loadedUserId !== user?.id || !remoteLoaded) {
      setToast("Aguarda pelo carregamento do teu perfil.");
      return;
    }
    const previousRecordCount = Object.values(records).reduce((sum, list) => sum + list.length, 0);
    const isNewExercise = !completed.includes(id);
    const nextCompletedCount = completed.length + (isNewExercise ? 1 : 0);
    const nextRecordCount = previousRecordCount + 1;
    const training = itemOverride || trainingItems.find((item) => item.id === id);
    const xpEarned = isNewExercise && training ? getTrainingXp(training.level, record.rating, training.maxXp, progression, record) : 0;
    if (isNewExercise && completed.length === 0) unlockAchievement({ id: "first-training", title: "Em campo", description: "Concluíste o teu primeiro treino registado.", target: "1 treino" });
    if (isNewExercise && completed.length === 2) unlockAchievement({ id: "training-streak", title: "Ritmo criado", description: "Completaste três treinos e criaste consistência.", target: "3 treinos" });
    const numericAchievements = [
      { threshold: 2, id: "two-records", title: "Dois registos", description: "Começaste a transformar cada sessão em dados úteis." },
      { threshold: 4, id: "four-records", title: "Quatro registos", description: "Mantém o compromisso e acumula quatro registos." },
      { threshold: 6, id: "six-records", title: "Seis registos", description: "A consistência começa a fazer parte do teu método." },
      { threshold: 8, id: "eight-records", title: "Oito registos", description: "Aproxima-te do domínio através da repetição consciente." },
      { threshold: 10, id: "ten-records", title: "Dez registos", description: "Atinge dez registos detalhados e prova a tua consistência." },
    ];
    numericAchievements.forEach(({ threshold, id, title, description }) => {
      if (previousRecordCount < threshold && nextRecordCount >= threshold) unlockAchievement({ id, title, description, target: `${threshold} registos` });
    });
    if (isNewExercise && completed.length === 5) unlockAchievement({ id: "complete-plan", title: "Plano completo", description: "Experimentaste todos os exercícios do teu plano.", target: "6 exercícios" });
    if (xp < XP_RULES.levelStep && xp + xpEarned >= XP_RULES.levelStep) unlockAchievement({ id: "level-2", title: "Nível 2", description: "Chegaste ao segundo nível de desenvolvimento.", target: `${XP_RULES.levelStep} XP` });
    if (nextCompletedCount >= trainingItems.length && nextRecordCount >= 10 && xp + xpEarned >= XP_RULES.levelStep) unlockAchievement({ id: "platinum-prize", title: "Prémio Platina", description: "Concluíste todas as conquistas do teu percurso.", target: "Todas as conquistas anteriores" });
    const fullRecord: TrainingRecord = { ...record, performanceScore: getPerformanceScore(record.rating, record), xpEarned, createdAt: Date.now(), date: new Date().toLocaleString("pt-PT", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).toUpperCase() };
    setRecords((current) => ({ ...current, [id]: [fullRecord, ...(current[id] || [])] }));
    setCompleted((current) => current.includes(id) ? current : [...current, id]);
    setXp((current) => current + xpEarned);
    setToast(isNewExercise ? `Registo guardado · +${xpEarned} XP` : "Repetição guardada · XP já atribuído neste exercício");
    if (isAuthenticated && training) {
      recordChallengeTraining.mutate({ skill: training.skill, executionLevel: training.level });
      saveRemoteTrainingResult.mutate({ exerciseId: training.id, exerciseTitle: training.title, skill: training.skill, executionLevel: training.level, position, durationSeconds: fullRecord.durationSeconds, sets: fullRecord.sets, reps: fullRecord.reps, rating: fullRecord.rating, performanceScore: fullRecord.performanceScore ?? 0, xpEarned });
    }
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ name, position, xp, sessions, completed, records }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `playerboost-${name.toLowerCase() || "jogador"}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setToast("Dados exportados");
  };

  const clearProgress = () => {
    ["playerboost-name", "playerboost-position", "playerboost-xp", "playerboost-sessions", "playerboost-completed", "playerboost-training-records"].forEach((key) => localStorage.removeItem(key));
    setName("");
    setPosition("medio");
    setSessions([]);
    setXp(0);
    setCompleted([]);
    setRecords({});
    setUnlockedAchievements([]);
    setAchievementHistory([]);
    setAchievement(null);
    setLastResult(null);
    setToast("Progresso limpo");
    void logout();
  };

  const value: PlayerContextValue = {
    name, setName, loggedIn: isAuthenticated, accountEmail: user?.email || "", signOut: logout, syncPending: authLoading || !remoteLoaded || profileQuery.isFetching || profileSave.isPending, lastSyncedAt, position, setPosition, xp, level: Math.floor(xp / 300) + 1, skillXp, skillLevels, skillProgress, sessions, latest,
    hasAssessment: sessions.length > 0, completed, completedCount: completed.length,
    currentWeek: Math.min(completed.length, 3) * 25, weakestSkill, lastResult, records, achievement, achievementHistory, toast, setToast,
    dismissAchievement: () => setAchievement(null), replayAchievement: setAchievement, completeAssessment, saveTrainingRecord, exportData, clearProgress,
  };

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer() {
  const value = useContext(PlayerContext);
  if (!value) throw new Error("usePlayer deve ser usado dentro de PlayerProvider");
  return value;
}
