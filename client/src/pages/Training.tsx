import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { AppShell, PageIntro } from "@/components/AppShell";
import { usePlayer } from "@/contexts/PlayerContext";
import { executionLevels, getBestTrainingRecord, getPerformanceBonus, getPerformanceScore, getTrainingXp, positionFocus, positionLabels, skillLabels, trainingItems, type ExecutionLevel, type SkillKey, type TrainingItem } from "@/lib/player-data";
import { getYoutubeEmbedUrl } from "@/lib/video-data";
import { trpc } from "@/lib/trpc";

type DraftRecord = { sets: number; reps: number; rating: number; note: string; goalReached: "sim" | "parcial" | "nao"; difficulty: "facil" | "adequado" | "dificil"; discomfort: "nao" | "sim" };

const defaultDraft = (item: TrainingItem): DraftRecord => ({ sets: item.id === "sprint" ? 3 : 3, reps: item.id === "sprint" ? 4 : item.id === "target" ? 12 : 10, rating: 4, note: "", goalReached: "sim", difficulty: "adequado", discomfort: "nao" });

function formatTimer(seconds: number) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const rest = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${rest}`;
}

function totalSeconds(records: Record<string, { durationSeconds: number }[]>) {
  return Object.values(records).flat().reduce((sum, record) => sum + record.durationSeconds, 0);
}

export default function Training() {
  const { position, weakestSkill, completed, records, skillLevels, skillProgress, saveTrainingRecord, loggedIn } = usePlayer();
  const focus = positionFocus[position];
  const catalogQuery = trpc.training.catalog.useQuery(undefined, { enabled: loggedIn, retry: false });
  const progressionQuery = trpc.training.progression.useQuery(undefined, { enabled: loggedIn, retry: false });
  const [skillFilter, setSkillFilter] = useState<SkillKey | "">(() => weakestSkill);
  const [levelFilter, setLevelFilter] = useState<ExecutionLevel>(() => skillLevels[weakestSkill] as ExecutionLevel);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const expandedInput = useMemo(() => ({ exerciseId: expandedId || "none" }), [expandedId]);
  const remoteItems = useMemo<TrainingItem[]>(() => (catalogQuery.data || []).map((item) => ({ id: `custom-${item.id}`, title: item.title, skill: item.skill as SkillKey, level: item.executionLevel as ExecutionLevel, positions: item.positions as TrainingItem["positions"], maxXp: item.maxXp, minutes: item.minutes, detail: item.detail, goal: item.goal, equipment: item.equipment, rest: item.rest, coaching: item.coaching, steps: item.steps as string[], videoUrl: item.videoUrl || undefined })), [catalogQuery.data]);
  const allTrainingItems = useMemo(() => {
    const settings = progressionQuery.data;
    const maxByLevel: Record<ExecutionLevel, number> = { Básico: settings?.basicMaxXp ?? 25, Intermédio: settings?.intermediateMaxXp ?? 40, Avançado: settings?.advancedMaxXp ?? 55 };
    return [...trainingItems, ...remoteItems].map((item) => ({ ...item, maxXp: maxByLevel[item.level] }));
  }, [progressionQuery.data, remoteItems]);
  const levelRank: Record<ExecutionLevel, number> = { Básico: 1, Intermédio: 2, Avançado: 3 };
  const sorted = useMemo(() => allTrainingItems.filter((item) => item.positions.includes(position) && (!skillFilter || item.skill === skillFilter) && item.level === levelFilter && levelRank[item.level] <= levelRank[skillLevels[item.skill] as ExecutionLevel]).sort((a, b) => Number(b.skill === weakestSkill) - Number(a.skill === weakestSkill)), [allTrainingItems, levelFilter, position, skillFilter, skillLevels, weakestSkill]);
  const doneCount = completed.filter((id) => allTrainingItems.some((item) => item.id === id)).length;
  const recordCount = Object.values(records).reduce((sum, list) => sum + list.length, 0);
  const practicedMinutes = Math.round(totalSeconds(records) / 60);
  const [timerItemId, setTimerItemId] = useState<string | null>(null);
  const [timerStartedAt, setTimerStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [draft, setDraft] = useState<DraftRecord>({ sets: 3, reps: 10, rating: 4, note: "", goalReached: "sim", difficulty: "adequado", discomfort: "nao" });
  const leaderboardQuery = trpc.training.leaderboard.useQuery(expandedInput, { enabled: loggedIn && Boolean(expandedId), retry: false });

  useEffect(() => {
    if (!timerItemId || !timerStartedAt) return;
    const interval = window.setInterval(() => setElapsed(Math.floor((Date.now() - timerStartedAt) / 1000)), 1000);
    return () => window.clearInterval(interval);
  }, [timerItemId, timerStartedAt]);

  const openDetails = (item: TrainingItem) => {
    setExpandedId((current) => current === item.id ? null : item.id);
    setDraft(defaultDraft(item));
    setElapsed(0);
    setTimerItemId(null);
    setTimerStartedAt(null);
  };

  const startTimer = (itemId: string) => {
    if (timerItemId === itemId) {
      setTimerItemId(null);
      setTimerStartedAt(null);
    } else {
      setTimerItemId(itemId);
      setTimerStartedAt(Date.now() - elapsed * 1000);
    }
  };

  const resetTimer = () => {
    setTimerItemId(null);
    setTimerStartedAt(null);
    setElapsed(0);
  };

  const submitRecord = (item: TrainingItem) => {
    saveTrainingRecord(item.id, { durationSeconds: elapsed || item.minutes * 60, ...draft }, item);
    setExpandedId(null);
    resetTimer();
  };

  return <AppShell title="Treino"><section className="page training-page"><PageIntro index="03" label="PLANO DE TREINO" description="Exercícios detalhados, temporizador integrado e registos que mostram o trabalho real." /><div className="xp-guide" role="note"><strong>Como ganhas XP</strong><span>Básico 20–25 · Intermédio 35–40 · Avançado 50–55</span><small>O desempenho define o XP dentro do intervalo. A intensidade é apenas um indicador de esforço e combina-se com objetivo, dificuldade, séries e repetições. O bónus começa nos 90 pontos; repetições não dão XP novamente.</small></div><div className="section-intro"><div><span className="eyebrow">PLANO PARA {positionLabels[position].toUpperCase()}</span><h2>Treinar com propósito.</h2><p>Escolhe uma habilidade e um nível desbloqueado. Os exercícios respeitam a tua posição em campo.</p></div><div className="target-box"><span>OBJETIVO SEMANAL</span><strong>{Math.min(doneCount, 3)}<small>/3</small></strong><div className="progress-track"><i style={{ width: `${Math.min(doneCount / 3, 1) * 100}%` }} /></div><small className="target-detail">{recordCount} {recordCount === 1 ? "registo" : "registos"} · {practicedMinutes} min acumulados</small></div></div><div className="position-callout"><span className="eyebrow">FILTRO DO PLANO</span><label>Habilidade<select value={skillFilter} onChange={(event) => setSkillFilter(event.target.value as SkillKey | "")}><option value="">Todas as habilidades</option>{(Object.keys(skillLabels) as SkillKey[]).map((skill) => <option value={skill} key={skill}>{skillLabels[skill]} · nível atual {skillLevels[skill]}</option>)}</select></label><label>Nível de execução<select value={levelFilter} onChange={(event) => setLevelFilter(event.target.value as ExecutionLevel)}>{executionLevels.filter((level) => !skillFilter || levelRank[level] <= levelRank[skillLevels[skillFilter] as ExecutionLevel]).map((level) => <option value={level} key={level}>{level}</option>)}</select></label><span>{sorted.length} exercícios desbloqueados para {positionLabels[position].toLowerCase()}. {skillFilter ? `${skillProgress[skillFilter].sessions}/3 sessões · média ${skillProgress[skillFilter].averagePerformance}%` : "Promoção: 3 sessões e média de desempenho ≥70%"}.</span></div><div className="training-grid">{sorted.map((item, index) => { const done = completed.includes(item.id); const itemRecords = records[item.id] || []; const latest = itemRecords[0]; const best = getBestTrainingRecord(itemRecords); const expanded = expandedId === item.id; const videoEmbedUrl = getYoutubeEmbedUrl(item.videoUrl); return <article key={item.id} className={`training-card ${done ? "done" : ""} ${index === 0 ? "recommended" : ""} ${expanded ? "expanded" : ""}`}><div className="training-top"><span className="training-index">{String(index + 1).padStart(2, "0")}</span><span className="mono-tag">{item.minutes} MIN · MAX {item.maxXp} XP</span></div><span className="eyebrow">{skillLabels[item.skill]} · {item.level} · NÍVEL ATUAL {skillLevels[item.skill].toUpperCase()}</span><h3>{item.title}</h3><p>{item.detail}</p><div className="training-goal"><span>OBJETIVO</span><strong>{item.goal}</strong></div>{latest && <div className="latest-record"><span>ÚLTIMO REGISTO · {latest.date}</span><strong>{latest.sets} séries × {latest.reps} reps · {formatTimer(latest.durationSeconds)}</strong><small>Intensidade {latest.rating}/5 · Desempenho {latest.performanceScore ?? getPerformanceScore(latest.rating, latest)}% · Melhor: {best?.performanceScore ?? getPerformanceScore(best?.rating ?? latest.rating, best ?? latest)}%</small></div>}<button className="detail-button" onClick={() => openDetails(item)}>{expanded ? "Fechar detalhe ↑" : "Ver exercício + registar"}</button>{expanded && <div className="exercise-detail"><div className="detail-facts"><div><span>EQUIPAMENTO</span><strong>{item.equipment}</strong></div><div><span>PAUSA</span><strong>{item.rest}</strong></div><div><span>COACHING</span><strong>{item.coaching}</strong></div></div>{item.videoUrl && <div className="exercise-video"><div className="video-heading"><div><span className="eyebrow">DEMONSTRAÇÃO</span><strong>Vê a execução antes de começar.</strong></div><a className="small-action" href={item.videoUrl} target="_blank" rel="noreferrer">Abrir vídeo ↗</a></div>{videoEmbedUrl ? <div className="video-frame"><iframe src={videoEmbedUrl} title={`Demonstração de ${item.title}`} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /></div> : <p className="video-external-note">Este vídeo abre numa nova janela.</p>}</div>}<div className="exercise-steps"><span className="eyebrow">EXECUÇÃO / 04 PASSOS</span><ol>{item.steps.map((step) => <li key={step}>{step}</li>)}</ol></div><div className="training-leaderboard"><div className="panel-heading"><div><span className="eyebrow">RANKING DO TREINO</span><strong>{leaderboardQuery.data?.myRank ? `A tua posição: #${leaderboardQuery.data.myRank}` : "Ainda sem posição"}</strong></div><span className="chart-note">melhor desempenho · menor tempo</span></div>{leaderboardQuery.isFetching ? <small>A carregar resultados…</small> : leaderboardQuery.data?.entries.length ? leaderboardQuery.data.entries.slice(0, 5).map((entry) => <div className={`leaderboard-row ${entry.isMe ? "mine" : ""}`} key={entry.userId}><b>#{entry.rank}</b><span>{entry.displayName}</span><em>{entry.performanceScore ?? entry.rating * 20}% · {entry.rating}/5 · {formatTimer(entry.durationSeconds)}</em></div>) : <small>Ainda não há resultados partilhados neste treino.</small>}</div><div className="timer-box"><div><span className="eyebrow">TEMPORIZADOR DE SESSÃO</span><strong>{formatTimer(timerItemId === item.id ? elapsed : elapsed)}</strong></div><div className="timer-actions"><button className="timer-button" onClick={() => startTimer(item.id)}>{timerItemId === item.id ? "Pausar" : elapsed ? "Continuar" : "Iniciar"}</button><button className="timer-reset" onClick={resetTimer}>Repor</button></div></div><div className="record-form"><div className="record-heading"><div><span className="eyebrow">REGISTO DA SESSÃO</span><strong>Guarda o que aconteceu hoje.</strong></div><span className="record-tip">+{getTrainingXp(item.level, draft.rating, item.maxXp, progressionQuery.data ?? undefined, draft)} XP · desempenho {getPerformanceScore(draft.rating, draft)}%{getPerformanceBonus(draft.rating, progressionQuery.data ?? undefined, draft) ? ` · bónus +${getPerformanceBonus(draft.rating, progressionQuery.data ?? undefined, draft)}` : ""}</span></div><div className="record-fields"><label>Séries<input type="number" min="1" max="20" value={draft.sets} onChange={(event) => setDraft({ ...draft, sets: Number(event.target.value) })} /></label><label>Repetições<input type="number" min="1" max="200" value={draft.reps} onChange={(event) => setDraft({ ...draft, reps: Number(event.target.value) })} /></label><label>Intensidade<select value={draft.rating} onChange={(event) => setDraft({ ...draft, rating: Number(event.target.value) })}><option value="1">1 / 5 · leve</option><option value="2">2 / 5</option><option value="3">3 / 5 · moderada</option><option value="4">4 / 5</option><option value="5">5 / 5 · máxima</option></select></label></div><div className="record-feedback"><label>Objetivo<select value={draft.goalReached} onChange={(event) => setDraft({ ...draft, goalReached: event.target.value as DraftRecord["goalReached"] })}><option value="sim">Alcançado</option><option value="parcial">Parcial</option><option value="nao">Não alcançado</option></select></label><label>Dificuldade<select value={draft.difficulty} onChange={(event) => setDraft({ ...draft, difficulty: event.target.value as DraftRecord["difficulty"] })}><option value="facil">Fácil</option><option value="adequado">Adequado</option><option value="dificil">Difícil</option></select></label><label>Desconforto<select value={draft.discomfort} onChange={(event) => setDraft({ ...draft, discomfort: event.target.value as DraftRecord["discomfort"] })}><option value="nao">Não</option><option value="sim">Sim</option></select></label></div><label className="record-note">Notas da sessão<textarea value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} placeholder="O que correu bem? O que queres repetir?" rows={3} /></label><button className="complete-button" onClick={() => submitRecord(item)}>{done ? "Guardar novo registo" : `Guardar sessão +${getTrainingXp(item.level, draft.rating, item.maxXp, progressionQuery.data ?? undefined, draft)} XP`}</button></div></div>}</article>; })}</div><div className="section-link"><Link className="text-button" href="/history">Ver o impacto no progresso →</Link></div></section></AppShell>;
}
