export type SkillKey = "drible" | "passe" | "remate" | "fisico";
export type PositionKey = "guarda-redes" | "defesa" | "medio" | "avancado";
export type ExecutionLevel = "Básico" | "Intermédio" | "Avançado";

export type Session = {
  date: string;
  score: number;
  skills: Record<SkillKey, number>;
};

export type TrainingItem = {
  id: string;
  title: string;
  skill: SkillKey;
  level: ExecutionLevel;
  positions: PositionKey[];
  maxXp: number;
  minutes: number;
  detail: string;
  goal: string;
  equipment: string;
  rest: string;
  coaching: string;
  steps: string[];
  videoUrl?: string;
};

export type TrainingRecord = {
  date: string;
  createdAt?: number;
  durationSeconds: number;
  sets: number;
  reps: number;
  rating: number;
  note: string;
  goalReached?: "sim" | "parcial" | "nao";
  difficulty?: "facil" | "adequado" | "dificil";
  discomfort?: "nao" | "sim";
  performanceScore?: number;
  xpEarned?: number;
};

export type AssessmentQuestion = { skill: SkillKey; text: string };

export const skillLabels: Record<SkillKey, string> = {
  drible: "Drible",
  passe: "Passe",
  remate: "Remate",
  fisico: "Físico",
};

export const positionLabels: Record<PositionKey, string> = {
  "guarda-redes": "Guarda-redes",
  defesa: "Defesa",
  medio: "Médio",
  avancado: "Avançado",
};

export const positionFocus: Record<PositionKey, { intro: string; skills: SkillKey[]; emphasis: string }> = {
  "guarda-redes": { intro: "reação, posicionamento e saída de bola", skills: ["fisico", "passe", "drible"], emphasis: "Reação e jogo de pés" },
  defesa: { intro: "duelos, antecipação e construção desde trás", skills: ["fisico", "passe", "drible"], emphasis: "Duelos e antecipação" },
  medio: { intro: "visão, circulação e chegada à zona de finalização", skills: ["passe", "fisico", "remate"], emphasis: "Visão e circulação" },
  avancado: { intro: "desmarcação, finalização e decisão no último terço", skills: ["remate", "drible", "fisico"], emphasis: "Finalização e decisão" },
};

export const positionMetrics: Record<PositionKey, { label: string; skill: SkillKey }[]> = {
  "guarda-redes": [{ label: "Reflexos", skill: "fisico" }, { label: "Distribuição", skill: "passe" }, { label: "Jogo de pés", skill: "drible" }, { label: "Decisão", skill: "remate" }],
  defesa: [{ label: "Duelos", skill: "fisico" }, { label: "Construção", skill: "passe" }, { label: "Antecipação", skill: "drible" }, { label: "Finalização", skill: "remate" }],
  medio: [{ label: "Visão", skill: "passe" }, { label: "Ritmo", skill: "fisico" }, { label: "Condução", skill: "drible" }, { label: "Chegada", skill: "remate" }],
  avancado: [{ label: "Finalização", skill: "remate" }, { label: "1x1", skill: "drible" }, { label: "Explosão", skill: "fisico" }, { label: "Combinação", skill: "passe" }],
};

export const executionLevels: ExecutionLevel[] = ["Básico", "Intermédio", "Avançado"];

export function getExecutionLevel(skillXp: number): ExecutionLevel {
  if (skillXp >= 250) return "Avançado";
  if (skillXp >= 100) return "Intermédio";
  return "Básico";
}

export type ProgressionSettings = { intermediateXp: number; advancedXp: number; basicMaxXp: number; intermediateMaxXp: number; advancedMaxXp: number; bonus90Xp: number; bonus95Xp: number };
export const defaultProgressionSettings: ProgressionSettings = { intermediateXp: 100, advancedXp: 250, basicMaxXp: 25, intermediateMaxXp: 40, advancedMaxXp: 55, bonus90Xp: 4, bonus95Xp: 10 };

export const XP_RULES = {
  assessment: 100,
  levelStep: 300,
  promotionMinimumSessions: 3,
  promotionMinimumPerformance: 70,
  baseByLevel: { Básico: 20, Intermédio: 35, Avançado: 50 } as Record<ExecutionLevel, number>,
  maxByLevel: { Básico: 25, Intermédio: 40, Avançado: 55 } as Record<ExecutionLevel, number>,
  performanceScoreByIntensity: { 1: 50, 2: 60, 3: 70, 4: 85, 5: 95 } as Record<number, number>,
  bonusByPerformance: [{ min: 95, value: 10 }, { min: 90, value: 4 }] as { min: number; value: number }[],
} as const;

export type PerformanceInput = Partial<Pick<TrainingRecord, "goalReached" | "difficulty" | "sets" | "reps">>;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function getExecutionLevelWithSettings(skillXp: number, settings: Pick<ProgressionSettings, "intermediateXp" | "advancedXp"> = defaultProgressionSettings): ExecutionLevel {
  if (skillXp >= settings.advancedXp) return "Avançado";
  if (skillXp >= settings.intermediateXp) return "Intermédio";
  return "Básico";
}

export type SkillProgressStats = { sessions: number; averagePerformance: number; bestPerformance: number };

export function getSkillProgressStats(skill: SkillKey, records: Record<string, TrainingRecord[]> = {}, catalog: TrainingItem[] = trainingItems): SkillProgressStats {
  const bestRecords = Object.entries(records).flatMap(([id, list]) => {
    const item = catalog.find((candidate) => candidate.id === id);
    return item?.skill === skill && list.length ? [getBestTrainingRecord(list)] : [];
  }).filter((record): record is TrainingRecord => Boolean(record));
  const performanceValues = bestRecords.map((record) => record.performanceScore ?? getPerformanceScore(record.rating, record));
  return {
    sessions: bestRecords.length,
    averagePerformance: performanceValues.length ? Math.round(performanceValues.reduce((sum, value) => sum + value, 0) / performanceValues.length) : 0,
    bestPerformance: performanceValues.length ? Math.max(...performanceValues) : 0,
  };
}

export function isSkillPromotionReady(skillXp: number, stats: SkillProgressStats, threshold: number) {
  return skillXp >= threshold && stats.sessions >= XP_RULES.promotionMinimumSessions && stats.averagePerformance >= XP_RULES.promotionMinimumPerformance;
}

export function getSkillLevelWithEvidence(skillXp: number, stats: SkillProgressStats, settings: Pick<ProgressionSettings, "intermediateXp" | "advancedXp"> = defaultProgressionSettings): ExecutionLevel {
  if (isSkillPromotionReady(skillXp, stats, settings.advancedXp)) return "Avançado";
  if (isSkillPromotionReady(skillXp, stats, settings.intermediateXp)) return "Intermédio";
  return "Básico";
}

export function getRadarSkillScore(assessmentScore: number, stats: SkillProgressStats, level: ExecutionLevel) {
  const evidenceAdjustment = clamp(Math.round((stats.averagePerformance - 70) * 0.12) + Math.min(stats.sessions, 6), -8, 10);
  const levelAdjustment = level === "Avançado" ? 3 : level === "Intermédio" ? 1 : 0;
  return clamp(assessmentScore + evidenceAdjustment + levelAdjustment, 0, 100);
}

export function getTrainingXp(level: ExecutionLevel, rating: number, maxXp?: number, settings: Pick<ProgressionSettings, "bonus90Xp" | "bonus95Xp"> = defaultProgressionSettings, input: PerformanceInput = {}) {
  const intensity = Math.max(1, Math.min(5, Math.round(rating)));
  const baseXp = XP_RULES.baseByLevel[level];
  const configuredMax = maxXp ?? XP_RULES.maxByLevel[level];
  const performanceScore = getPerformanceScore(intensity, input);
  const rangeXp = Math.round((performanceScore / 100) * (configuredMax - baseXp));
  const bonus = performanceScore >= 95 ? settings.bonus95Xp : performanceScore >= 90 ? settings.bonus90Xp : 0;
  return Math.min(configuredMax, baseXp + rangeXp) + bonus;
}

export function getPerformanceScore(rating: number, input: PerformanceInput = {}) {
  const intensity = Math.max(1, Math.min(5, Math.round(rating)));
  const intensityScore = XP_RULES.performanceScoreByIntensity[intensity];
  const goalAdjustment = input.goalReached === "sim" ? 5 : input.goalReached === "nao" ? -10 : 0;
  const difficultyAdjustment = input.difficulty === "dificil" ? 3 : input.difficulty === "facil" ? -3 : 0;
  const volumeAdjustment = clamp(Math.round(((input.sets ?? 3) - 3) * 2 + ((input.reps ?? 10) - 10) / 2), -4, 4);
  return clamp(intensityScore + goalAdjustment + difficultyAdjustment + volumeAdjustment, 0, 100);
}

export function getPerformanceBonus(rating: number, settings: Pick<ProgressionSettings, "bonus90Xp" | "bonus95Xp"> = defaultProgressionSettings, input: PerformanceInput = {}) {
  const score = getPerformanceScore(rating, input);
  return score >= 95 ? settings.bonus95Xp : score >= 90 ? settings.bonus90Xp : 0;
}

export function getBestTrainingRecord(records: TrainingRecord[] = []) {
  return records.reduce<TrainingRecord | null>((best, record) => {
    if (!best) return record;
    const recordScore = record.performanceScore ?? getPerformanceScore(record.rating, record);
    const bestScore = best.performanceScore ?? getPerformanceScore(best.rating, best);
    if (recordScore !== bestScore) return recordScore > bestScore ? record : best;
    return record.durationSeconds < best.durationSeconds ? record : best;
  }, null);
}

export type TrainingHistoryEntry = TrainingRecord & {
  itemId: string;
  title: string;
  skill: SkillKey;
  level: ExecutionLevel;
};

export function getTrainingHistory(records: Record<string, TrainingRecord[]> = {}, catalog: TrainingItem[] = trainingItems): TrainingHistoryEntry[] {
  return Object.entries(records)
    .flatMap(([itemId, itemRecords]) => {
      const item = catalog.find((candidate) => candidate.id === itemId);
      if (!item) return [];
      return itemRecords.map((record) => ({ ...record, itemId, title: item.title, skill: item.skill, level: item.level }));
    })
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export const positionQuestions: Record<PositionKey, AssessmentQuestion[]> = {
  "guarda-redes": [
    { skill: "fisico", text: "Reages rapidamente a remates próximos, mesmo quando a bola muda de direção?" }, { skill: "fisico", text: "Consegues manter a posição e atacar a bola em cruzamentos?" }, { skill: "passe", text: "Encontras o colega livre depois de defenderes e inicias o ataque com segurança?" }, { skill: "passe", text: "Consegues variar a distribuição entre passe curto e passe longo?" }, { skill: "drible", text: "Controlas a bola com os pés quando és pressionado pelo avançado?" }, { skill: "drible", text: "Orientas o primeiro toque para o espaço antes de jogar?" }, { skill: "remate", text: "Decides rapidamente entre sair da baliza, ficar ou atacar a bola?" }, { skill: "remate", text: "Comunicas a decisão certa à defesa antes da jogada acontecer?" },
  ],
  defesa: [
    { skill: "fisico", text: "Ganhas a maioria dos duelos sem fazer falta?" }, { skill: "fisico", text: "Consegues acompanhar um avançado rápido até ao fim da jogada?" }, { skill: "passe", text: "Consegues sair a jogar com qualidade quando a primeira opção está fechada?" }, { skill: "passe", text: "Escolhes entre passe vertical, lateral ou contenção sem arriscar sem necessidade?" }, { skill: "drible", text: "Antecipas o passe sem perder a posição atrás da linha da bola?" }, { skill: "drible", text: "Usas o corpo e a distância certa para orientar o adversário para fora?" }, { skill: "remate", text: "Apareces com critério nas bolas paradas ofensivas?" }, { skill: "remate", text: "Manténs calma e precisão quando tens uma oportunidade na área?" },
  ],
  medio: [
    { skill: "passe", text: "Levantas a cabeça antes de receber para saberes onde está o espaço?" }, { skill: "passe", text: "Consegues acelerar ou pausar o jogo com a escolha do passe?" }, { skill: "fisico", text: "Manténs intensidade para apoiar a defesa e aparecer no ataque?" }, { skill: "fisico", text: "Recuperas a posição depois de perderes a bola?" }, { skill: "drible", text: "Conduzes a bola para atrair pressão e libertar um colega?" }, { skill: "drible", text: "Proteges a bola e giras sob pressão sem perder o equilíbrio?" }, { skill: "remate", text: "Chegas à entrada da área no momento certo para finalizar?" }, { skill: "remate", text: "Escolhes rapidamente entre rematar, passar ou manter a posse?" },
  ],
  avancado: [
    { skill: "remate", text: "Consegues finalizar de primeira quando a oportunidade aparece?" }, { skill: "remate", text: "Escolhes o canto e a força do remate de acordo com a posição do guarda-redes?" }, { skill: "drible", text: "Ganhas o primeiro passo no 1x1 sem perder o controlo da bola?" }, { skill: "drible", text: "Usas mudanças de ritmo para criar espaço no último terço?" }, { skill: "fisico", text: "Repete desmarcações e sprints sem perder qualidade na decisão?" }, { skill: "fisico", text: "Proteges a bola e manténs o equilíbrio no contacto físico?" }, { skill: "passe", text: "Combinas rapidamente com um colega de costas para a baliza?" }, { skill: "passe", text: "Fazes o passe de apoio no momento certo quando não podes finalizar?" },
  ],
};

const catalogTitles: Record<SkillKey, string[]> = {
  drible: ["Slalom com cabeça levantada", "Condução com dois toques", "Mudança de direção em L", "Proteção em círculo", "Finta de corpo", "Condução com pé fraco", "Receção e saída", "Drible entre linhas", "Ataque ao espaço", "Duelos em corredor"],
  passe: ["Passe e primeiro toque", "Parede a dois toques", "Passe de primeira", "Passe vertical", "Receção orientada", "Mudança de corredor", "Passe sob pressão", "Terceiro homem", "Passe em profundidade", "Decisão em três alvos"],
  remate: ["Finalização por zonas", "Remate após condução", "Finalização de primeira", "Remate com pé fraco", "Ataque ao primeiro poste", "Remate de média distância", "Bola parada direta", "Finalização sob pressão", "Rutura e remate", "Escolha do canto"],
  fisico: ["Sprints 10–20–10", "Aceleração curta", "Travagem e reação", "Resistência com bola", "Saltos e estabilidade", "Mudanças de direção", "Força unilateral", "Intervalos de alta intensidade", "Recuperação ativa", "Circuito completo"],
};

const legacyExerciseIds: Partial<Record<SkillKey, Partial<Record<ExecutionLevel, { id: string; index: number }>>>> = {
  drible: { Básico: { id: "slalom", index: 0 }, Avançado: { id: "one-v-one", index: 9 } },
  passe: { Básico: { id: "first-touch", index: 0 }, Avançado: { id: "scan", index: 9 } },
  remate: { Intermédio: { id: "target", index: 0 } },
  fisico: { Intermédio: { id: "sprint", index: 0 } },
};

const levelMinutes: Record<ExecutionLevel, number> = { Básico: 8, Intermédio: 12, Avançado: 16 };
const skillVideoUrls: Record<SkillKey, string> = {
  drible: "https://www.youtube.com/watch?v=vnngDOCy9C8",
  passe: "https://www.youtube.com/watch?v=-F6OecCUHLA",
  remate: "https://www.youtube.com/watch?v=0u8kPwXXsLA",
  fisico: "https://www.youtube.com/watch?v=hLoTrh2s46E",
};
function createTrainingCatalog() {
  const items: TrainingItem[] = [];
  (Object.keys(catalogTitles) as SkillKey[]).forEach((skill) => executionLevels.forEach((level) => catalogTitles[skill].forEach((title, index) => {
    const legacy = legacyExerciseIds[skill]?.[level];
    const legacyId = legacy?.index === index ? legacy.id : undefined;
    const slug = `${skill}-${level.toLowerCase().replace("é", "e")}-${index + 1}`;
    const minutes = levelMinutes[level] + (index % 3);
    items.push({
      id: legacyId || slug,
      title,
      skill,
      level,
      minutes,
      detail: `${title}. Completa quatro blocos com controlo, qualidade técnica e decisão adequada ao nível ${level.toLowerCase()}.`,
      goal: `Desenvolver ${skillLabels[skill].toLowerCase()} com consistência em contexto ${level.toLowerCase()}.`,
      equipment: skill === "fisico" ? "Cones + cronómetro" : "Bola + cones",
      rest: level === "Avançado" ? "30 s entre blocos" : "45 s entre blocos",
      coaching: "Prioriza a qualidade da execução antes de aumentar a velocidade.",
      steps: ["Prepara o espaço e define a meta do exercício.", "Executa a primeira série com controlo técnico.", "Repete com a exigência do nível e regista os acertos.", "Descansa, compara o resultado e guarda a sessão."],
      positions: skill === "remate" ? ["defesa", "medio", "avancado"] : ["guarda-redes", "defesa", "medio", "avancado"],
      videoUrl: skillVideoUrls[skill],
      maxXp: level === "Básico" ? 25 : level === "Intermédio" ? 40 : 55,
    });
  })));
  return items;
}

export const trainingItems: TrainingItem[] = createTrainingCatalog();

export const EMPTY_SESSION: Session = { date: "—", score: 0, skills: { drible: 0, passe: 0, remate: 0, fisico: 0 } };

export function getInitials(name: string) { return name.trim().slice(0, 2).toUpperCase() || "PB"; }
export function formatSessionDate() { return new Date().toLocaleDateString("pt-PT", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase(); }
