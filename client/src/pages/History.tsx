import { useMemo, useState } from "react";
import { Link } from "wouter";
import { AppShell, PageIntro } from "@/components/AppShell";
import { usePlayer } from "@/contexts/PlayerContext";
import { getBestTrainingRecord, getPerformanceScore, getTrainingHistory, skillLabels, trainingItems, type ExecutionLevel, type SkillKey, type TrainingItem } from "@/lib/player-data";
import { trpc } from "@/lib/trpc";

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const rest = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${rest}`;
}

function formatTrainingDate(date: string, createdAt?: number) {
  if (createdAt) return new Date(createdAt).toLocaleDateString("pt-PT", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase();
  return date;
}

export default function History() {
  const { sessions, records, skillLevels, skillXp, loggedIn } = usePlayer();
  const catalogQuery = trpc.training.catalog.useQuery(undefined, { enabled: loggedIn, retry: false });
  const [filter, setFilter] = useState("all");
  const filtered = filter === "all" ? sessions : sessions.filter((session) => session.skills[filter as SkillKey] !== undefined);
  const remoteItems = useMemo<TrainingItem[]>(() => (catalogQuery.data || []).map((item) => ({ id: `custom-${item.id}`, title: item.title, skill: item.skill as SkillKey, level: item.executionLevel as ExecutionLevel, positions: item.positions as TrainingItem["positions"], maxXp: item.maxXp, minutes: item.minutes, detail: item.detail, goal: item.goal, equipment: item.equipment, rest: item.rest, coaching: item.coaching, steps: item.steps as string[] })), [catalogQuery.data]);
  const trainingHistory = useMemo(() => getTrainingHistory(records, [...trainingItems, ...remoteItems]), [records, remoteItems]);
  const filteredTraining = filter === "all" ? trainingHistory : trainingHistory.filter((entry) => entry.skill === filter);
  const improvement = sessions.length > 1 ? Math.max(0, sessions[0].score - sessions[sessions.length - 1].score) : 0;
  const totalTrainingMinutes = Math.round(trainingHistory.reduce((sum, entry) => sum + entry.durationSeconds, 0) / 60);
  const trainingXp = trainingHistory.reduce((sum, entry) => sum + (entry.xpEarned ?? 0), 0);
  const skillProgress = useMemo(() => (Object.keys(skillLabels) as SkillKey[]).map((skill) => ({ skill, entries: trainingHistory.filter((entry) => entry.skill === skill).slice(0, 8).reverse() })), [trainingHistory]);

  return <AppShell title="Progresso">
    <section className="page history-page">
      <PageIntro index="04" label="PROGRESSO" description="Compara avaliações, consulta cada sessão e decide o próximo foco com base no trabalho real." />
      <div className="section-intro history-intro">
        <div><span className="eyebrow">DADOS DE EVOLUÇÃO</span><h2>Vê o trabalho a acumular.</h2><p>Cada avaliação é uma fotografia. Cada sessão registada mostra o caminho até ao próximo nível.</p></div>
        <select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filtrar progresso">
          <option value="all">Todas as áreas</option>
          {(Object.keys(skillLabels) as SkillKey[]).map((key) => <option value={key} key={key}>Apenas {skillLabels[key]}</option>)}
        </select>
      </div>

      <div className="history-summary-grid">
        <div className="history-summary panel"><span className="eyebrow">SESSÕES DE TREINO</span><strong>{trainingHistory.length}</strong><small>registos detalhados</small></div>
        <div className="history-summary panel"><span className="eyebrow">TEMPO INVESTIDO</span><strong>{totalTrainingMinutes}<small> min</small></strong><small>temporizador acumulado</small></div>
        <div className="history-summary panel"><span className="eyebrow">XP DE TREINO</span><strong>{trainingXp}<small> XP</small></strong><small>por nível e desempenho</small></div>
      </div>

      <div className="skill-evolution-grid">{skillProgress.map(({ skill, entries }) => <section className="skill-evolution panel" key={skill}><div className="panel-heading"><div><span className="eyebrow">{skillLabels[skill]}</span><h3>{skillLevels[skill]}</h3></div><span className="chart-note">{skillXp[skill]} XP</span></div>{entries.length ? <div className="skill-bars">{entries.map((entry) => <div className="skill-bar-column" key={`${entry.itemId}-${entry.createdAt ?? entry.date}`}><span>{entry.performanceScore ?? getPerformanceScore(entry.rating, entry)}%</span><i style={{ height: `${entry.performanceScore ?? getPerformanceScore(entry.rating, entry)}%` }} /><small>{entry.createdAt ? new Date(entry.createdAt).toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit" }) : "—"}</small></div>)}</div> : <div className="skill-empty">Ainda sem sessões nesta habilidade.</div>}</section>)}</div>

      <div className="history-chart panel">
        <div className="panel-heading"><div><span className="eyebrow">NOTA GERAL</span><h3>Evolução por avaliação</h3></div><span className="chart-note">{improvement ? `+${improvement} pontos desde o início` : "A primeira avaliação ainda está por fazer"}</span></div>
        {filtered.length ? <div className="bar-chart">{[...filtered].reverse().map((session) => <div className="bar-column" key={`${session.date}-${session.score}`}><span>{session.score}</span><div className="bar"><i style={{ height: `${session.score}%` }} /></div><small>{session.date.replace(" 2026", "")}</small></div>)}</div> : <div className="empty-panel"><span className="empty-symbol">＋</span><p>Completa uma avaliação para começares a ver a tua evolução.</p><Link className="text-button" href="/assessment">Fazer avaliação →</Link></div>}
      </div>

      <div className="history-table panel">
        <div className="table-head"><span>DATA</span><span>NOTA</span><span>DRIBLE</span><span>PASSE</span><span>REMATE</span><span>FÍSICO</span></div>
        {filtered.length ? filtered.map((session) => <div className="table-row" key={`${session.date}-${session.score}`}><strong>{session.date}</strong><strong>{session.score}<small>/100</small></strong><span>{session.skills.drible}</span><span>{session.skills.passe}</span><span>{session.skills.remate}</span><span>{session.skills.fisico}</span></div>) : <div className="empty-history">Ainda não há avaliações registadas.</div>}
      </div>

      <div className="training-history panel">
        <div className="panel-heading"><div><span className="eyebrow">REGISTOS DE TREINO</span><h3>O detalhe de cada sessão.</h3></div><span className="chart-note">{filteredTraining.length} {filteredTraining.length === 1 ? "sessão" : "sessões"}</span></div>
        {filteredTraining.length ? <div className="training-history-list">{filteredTraining.map((entry) => { const best = getBestTrainingRecord(records[entry.itemId] || []); const isBest = best?.createdAt === entry.createdAt && best?.date === entry.date; return <article className="training-history-row" key={`${entry.itemId}-${entry.createdAt ?? entry.date}-${entry.durationSeconds}`}><div className="training-history-date"><strong>{formatTrainingDate(entry.date, entry.createdAt)}</strong><span>{entry.createdAt ? new Date(entry.createdAt).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" }) : ""}</span></div><div className="training-history-main"><div className="training-history-title"><strong>{entry.title}</strong><span className="mono-tag">{skillLabels[entry.skill]} · {entry.level}</span></div>{entry.note && <p>{entry.note}</p>}<small>{entry.sets} séries × {entry.reps} reps · {formatDuration(entry.durationSeconds)} · intensidade {entry.rating}/5 · desempenho {entry.performanceScore ?? getPerformanceScore(entry.rating, entry)}%</small></div><div className="training-history-result"><strong>+{entry.xpEarned ?? "—"} XP</strong><span className={`performance-score ${isBest ? "best-record" : ""}`}><strong>{best ? best.performanceScore ?? getPerformanceScore(best.rating, best) : entry.performanceScore ?? getPerformanceScore(entry.rating, entry)}%</strong> · {isBest ? "Melhor marca" : "Melhor desempenho"}</span></div></article>; })}</div> : <div className="empty-history training-history-empty"><strong>Ainda não há sessões detalhadas.</strong><span>Abre um exercício no Plano de Treino, usa o temporizador e guarda o resultado.</span><Link className="text-button" href="/training">Abrir plano de treino →</Link></div>}
      </div>
    </section>
  </AppShell>;
}
