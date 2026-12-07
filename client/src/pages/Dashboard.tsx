import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "wouter";
import { AppShell } from "@/components/AppShell";
import { usePlayer } from "@/contexts/PlayerContext";
import { positionFocus, positionLabels, skillLabels, XP_RULES, type SkillKey } from "@/lib/player-data";

function Radar({ skills }: { skills: Record<SkillKey, number> }) {
  const center = 140;
  const radius = 96;
  const angles = [-90, 0, 90, 180];
  const point = (angle: number, value: number) => {
    const radians = (angle * Math.PI) / 180;
    const r = radius * (value / 100);
    return `${center + Math.cos(radians) * r},${center + Math.sin(radians) * r}`;
  };
  const outline = [25, 50, 75, 100].map((level) => angles.map((angle) => point(angle, level)).join(" "));
  const values = [skills.drible, skills.passe, skills.remate, skills.fisico];
  const polygon = angles.map((angle, index) => point(angle, values[index])).join(" ");
  return <svg className="radar" viewBox="0 0 280 280" role="img" aria-label="Mapa técnico nas quatro áreas"><g>{outline.map((points) => <polygon key={points} points={points} className="radar-ring" />)}{angles.map((angle) => <line key={angle} x1={center} y1={center} x2={point(angle, 100).split(",")[0]} y2={point(angle, 100).split(",")[1]} className="radar-axis" />)}<polygon points={polygon} className="radar-fill" />{angles.map((angle, index) => { const [x, y] = point(angle, values[index]).split(","); return <circle key={angle} cx={x} cy={y} r="4" className="radar-point" />; })}</g><text x="140" y="25" textAnchor="middle">DRIBLE</text><text x="255" y="145" textAnchor="middle">PASSE</text><text x="140" y="270" textAnchor="middle">REMATE</text><text x="25" y="145" textAnchor="middle">FÍSICO</text></svg>;
}

function StatCard({ label, value, detail, dark = false }: { label: string; value: string; detail: string; dark?: boolean }) {
  return <div className={`stat-card ${dark ? "stat-dark" : ""}`}><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function Reveal({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { threshold: 0.12 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className={`scroll-reveal ${visible ? "is-visible" : ""}`} style={{ "--reveal-delay": `${delay}ms` } as CSSProperties}>{children}</div>;
}

export default function Dashboard() {
  const { name, position, latest, hasAssessment, weakestSkill, xp, level, currentWeek, completedCount, sessions, records } = usePlayer();
  const displayName = name.trim() || "jogador";
  const focus = positionFocus[position];
  const xpIntoLevel = xp % XP_RULES.levelStep;
  const xpToNextLevel = XP_RULES.levelStep - xpIntoLevel;
  const levelProgress = Math.round((xpIntoLevel / XP_RULES.levelStep) * 100);
  const trainingRecords = Object.values(records).flat();
  const weekStart = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const weeklySessions = trainingRecords.filter((record) => (record.createdAt ?? 0) >= weekStart).length;
  const activeDays = new Set(trainingRecords.filter((record) => (record.createdAt ?? 0) >= weekStart).map((record) => new Date(record.createdAt || 0).toLocaleDateString("pt-PT"))).size;
  const previous = sessions[1];
  const radarDelta = hasAssessment && previous ? latest.score - previous.score : 0;
  const nextStepHref = hasAssessment ? "/training" : "/assessment";
  const nextStepLabel = hasAssessment ? `Treinar ${skillLabels[weakestSkill].toLowerCase()}` : "Fazer primeira avaliação";
  const secondaryStepHref = hasAssessment ? "/assessment" : "/training";
  const secondaryStepLabel = hasAssessment ? "Nova avaliação" : "Explorar plano";

  return <AppShell title={displayName}>
    <div className="page dashboard-page">
      <Reveal><section className="hero-grid">
        <div className="hero-copy"><span className="eyebrow">PAINEL DE EVOLUÇÃO</span><h2>Pequenas sessões.<br /><em>Diferença real.</em></h2><p>{hasAssessment ? `A tua área prioritária é ${skillLabels[weakestSkill].toLowerCase()}. Faz uma sessão focada e acompanha a evolução.` : "Começa por avaliar o teu nível. Depois, o plano indica-te a área certa para treinar."}</p><div className="button-row"><Link className="primary-button" href={nextStepHref}>{nextStepLabel} <span>↗</span></Link><Link className="text-button" href={secondaryStepHref}>{secondaryStepLabel}</Link></div></div>
        <div className="hero-score"><div className="score-label"><span>{hasAssessment ? "ÚLTIMA NOTA" : "SEM AVALIAÇÃO"}</span><span>{hasAssessment ? latest.date : "COMEÇA AGORA"}</span></div><div className={`score-number ${hasAssessment ? "" : "score-empty"}`}>{hasAssessment ? latest.score : "—"}{hasAssessment && <small>/100</small>}</div><div className="score-line"><i style={{ width: hasAssessment ? `${latest.score}%` : "0%" }} /></div><span className="score-caption">{hasAssessment ? (latest.score >= 70 ? "Desempenho forte e consistente" : "Boa base para continuar a evoluir") : "Completa a tua primeira avaliação"}</span></div>
      </section></Reveal>
      <Reveal delay={50}><section className="metric-grid"><StatCard label="NÍVEL ATUAL" value={`0${level}`} detail={`${xp} XP acumulados`} dark /><StatCard label="AVALIAÇÕES" value={String(sessions.length).padStart(2, "0")} detail={hasAssessment ? "Avaliações guardadas" : "Nenhuma ainda"} /><StatCard label="ÁREA PRIORITÁRIA" value={hasAssessment ? skillLabels[weakestSkill] : "—"} detail={hasAssessment ? "Plano pronto para ti" : "Avalia para descobrir"} /><StatCard label="ESTA SEMANA" value={`${currentWeek} XP`} detail={`${Math.min(completedCount, 3)}/3 sessões concluídas`} /></section></Reveal>
      <Reveal delay={70}><section className="level-progress panel"><div className="panel-heading"><div><span className="eyebrow">PROGRESSÃO GERAL</span><h3>Nível {level} · faltam {xpToNextLevel} XP</h3></div><span className="chart-note">{levelProgress}%</span></div><div className="level-progress-track" aria-label={`${levelProgress}% para o nível ${level + 1}`}><i style={{ width: `${levelProgress}%` }} /></div><div className="level-progress-meta"><span>{xpIntoLevel} XP neste nível</span><strong>Próximo: nível {level + 1} · {level * XP_RULES.levelStep} XP</strong></div></section></Reveal>
      <Reveal delay={80}><section className="insight-grid"><div className="panel weekly-goals"><span className="eyebrow">OBJETIVOS DA SEMANA</span><h3>Treina com intenção.</h3><div className="goal-line"><span>3 sessões concluídas</span><strong>{Math.min(weeklySessions, 3)}/3</strong><i><b style={{ width: `${Math.min(weeklySessions / 3, 1) * 100}%` }} /></i></div><div className="goal-line"><span>2 dias ativos</span><strong>{Math.min(activeDays, 2)}/2</strong><i><b style={{ width: `${Math.min(activeDays / 2, 1) * 100}%` }} /></i></div><small>{activeDays >= 2 ? "Boa consistência esta semana." : "Falta pouco: mantém o ritmo em mais um dia."}</small></div><div className="panel recommendation-panel"><span className="eyebrow">PRÓXIMA RECOMENDAÇÃO</span><h3>{skillLabels[weakestSkill]} precisa de atenção.</h3><p>Faz duas sessões focadas em {skillLabels[weakestSkill].toLowerCase()} e regista a dificuldade sentida para ajustares o plano.</p><Link className="outline-button" href="/training">Abrir recomendação →</Link></div><div className="panel radar-insight"><span className="eyebrow">RADAR TÉCNICO</span><strong>{radarDelta > 0 ? `+${radarDelta} pontos desde a última avaliação` : hasAssessment ? "Primeiro ponto de referência guardado" : "Avalia para criar o teu radar"}</strong><small>{hasAssessment ? `Área prioritária: ${skillLabels[weakestSkill]}` : "O diagnóstico inicial desbloqueia a análise."}</small></div></section></Reveal>
      <Reveal delay={90}><section className="profile-grid"><div className="panel radar-panel"><div className="panel-heading"><div><span className="eyebrow">PERFIL TÉCNICO / ESTADO ATUAL</span><h3>{hasAssessment ? "O teu mapa de jogo" : "O mapa começa aqui"}</h3></div><Link className="quiet-button" href={hasAssessment ? "/history" : "/assessment"}>{hasAssessment ? "Ver evolução →" : "Fazer avaliação →"}</Link></div>{hasAssessment ? <div className="radar-wrap"><Radar skills={latest.skills} /><div className="radar-legend"><span><i className="dot black" />Última avaliação</span><span><i className="dot grey" />Média da posição</span></div></div> : <div className="empty-panel"><span className="empty-symbol">＋</span><p>Ainda não há dados técnicos. A tua primeira avaliação vai preencher este mapa.</p></div>}</div><div className="panel identity-panel"><span className="eyebrow">PERFIL ATIVO</span><h3>{displayName}</h3><p>Estás a treinar como <strong>{positionLabels[position].toLowerCase()}</strong>. Ajusta o nome, posição e métricas na página de Perfil.</p><div className="identity-row"><span>FOCO DO PLANO</span><strong>{focus.emphasis}</strong></div><Link className="outline-button" href="/profile">Abrir Perfil →</Link></div></section></Reveal>
      <Reveal delay={120}><Checklist completedCount={completedCount} hasAssessment={hasAssessment} /></Reveal>
      <Reveal delay={150}><section className="lower-grid"><div className="panel next-panel"><div className="panel-heading"><div><span className="eyebrow">PRÓXIMA AÇÃO / PLANO</span><h3>Não treinaste por acaso.</h3></div><span className="mono-tag">12 MIN</span></div><div className="next-item"><div className="next-number">01</div><div><strong>{skillLabels[weakestSkill]} · sessão recomendada</strong><p>Começa pela área com mais margem. O plano adapta-se à tua última nota.</p></div><Link className="circle-button" href="/training">→</Link></div></div><div className="panel quote-panel"><span className="quote-mark">“</span><p>O progresso fica mais fácil de ver quando sabes exatamente o que estás a medir.</p><span className="eyebrow">MÉTODO PLAYERBOOST</span></div></section></Reveal>
    </div>
  </AppShell>;
}

function Checklist({ completedCount, hasAssessment }: { completedCount: number; hasAssessment: boolean }) {
  const items = [{ label: "Perfil criado", done: true, href: "/profile" }, { label: "Completar avaliação", done: hasAssessment, href: "/assessment" }, { label: "Registar primeiro treino", done: completedCount > 0, href: "/training" }];
  return <section className="checklist panel"><div><span className="eyebrow">COMEÇA AQUI</span><h3>O teu próximo passo</h3><p>Três ações simples para transformar o perfil em progresso.</p></div><div className="checklist-items">{items.map((item, index) => <Link key={item.label} href={item.href} className={item.done ? "check-item done" : "check-item"}><span>{item.done ? "✓" : `0${index + 1}`}</span><strong>{item.label}</strong>{!item.done && <small>→</small>}</Link>)}</div></section>;
}
