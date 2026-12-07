import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { AppShell, PageIntro } from "@/components/AppShell";
import { usePlayer } from "@/contexts/PlayerContext";
import { getInitials, positionFocus, positionLabels, positionMetrics, trainingItems, type PositionKey } from "@/lib/player-data";

type Achievement = { title: string; description: string; requirement: string; unlocked: boolean; progress: number; icon: string };

function getAchievements(xp: number, level: number, completedCount: number, recordCount: number): Achievement[] {
  return [
    { icon: "01", title: "Primeiro passo", description: "Criaste o teu perfil e começaste o percurso.", requirement: "Perfil criado", unlocked: true, progress: 100 },
    { icon: "02", title: "Em campo", description: "Conclui o teu primeiro treino registado.", requirement: "1 treino", unlocked: completedCount >= 1, progress: Math.min(completedCount, 1) * 100 },
    { icon: "03", title: "Dois registos", description: "Começaste a transformar cada sessão em dados úteis.", requirement: "2 registos", unlocked: recordCount >= 2, progress: Math.min(recordCount / 2, 1) * 100 },
    { icon: "04", title: "Nível 2", description: "Chega ao segundo nível de desenvolvimento.", requirement: "300 XP", unlocked: xp >= 300 || level >= 2, progress: Math.min(xp / 300, 1) * 100 },
    { icon: "05", title: "Quatro registos", description: "Mantém o compromisso e acumula quatro registos.", requirement: "4 registos", unlocked: recordCount >= 4, progress: Math.min(recordCount / 4, 1) * 100 },
    { icon: "06", title: "Plano completo", description: "Experimenta todos os exercícios do teu plano.", requirement: `${trainingItems.length} exercícios`, unlocked: completedCount >= trainingItems.length, progress: Math.min(completedCount / trainingItems.length, 1) * 100 },
    { icon: "07", title: "Seis registos", description: "A consistência começa a fazer parte do teu método.", requirement: "6 registos", unlocked: recordCount >= 6, progress: Math.min(recordCount / 6, 1) * 100 },
    { icon: "08", title: "Oito registos", description: "Aproxima-te do domínio através da repetição consciente.", requirement: "8 registos", unlocked: recordCount >= 8, progress: Math.min(recordCount / 8, 1) * 100 },
    { icon: "09", title: "Dez registos", description: "Atinge dez registos detalhados e prova a tua consistência.", requirement: "10 registos", unlocked: recordCount >= 10, progress: Math.min(recordCount / 10, 1) * 100 },
    { icon: "PL", title: "Prémio Platina", description: "Desbloqueia a distinção máxima ao concluir todas as outras conquistas.", requirement: "Todas as conquistas anteriores", unlocked: completedCount >= trainingItems.length && recordCount >= 10 && xp >= 300, progress: Math.min([completedCount / trainingItems.length, recordCount / 10, xp / 300].reduce((sum, value) => sum + value, 0) / 3, 1) * 100 },
  ];
}

export default function Profile() {
  const { name, setName, position, setPosition, latest, hasAssessment, xp, level, completed, records, clearProgress, accountEmail, signOut, syncPending, lastSyncedAt, achievementHistory, replayAchievement, setToast } = usePlayer();
  const [, navigate] = useLocation();
  const [draftName, setDraftName] = useState(name);
  const metrics = positionMetrics[position];
  const recordCount = useMemo(() => Object.values(records).reduce((sum, list) => sum + list.length, 0), [records]);
  const achievements = useMemo(() => getAchievements(xp, level, completed.length, recordCount), [completed.length, level, recordCount, xp]);
  const unlockedCount = achievements.filter((achievement) => achievement.unlocked).length;
  const platinumUnlocked = completed.length >= trainingItems.length && recordCount >= 10 && xp >= 300;
  const nextAchievement = achievements.find((achievement) => !achievement.unlocked);
  const nextAchievementRemaining = nextAchievement?.title === "Em campo" ? `${Math.max(1 - completed.length, 0)} treino` : nextAchievement?.title === "Nível 2" ? `${Math.max(300 - xp, 0)} XP` : nextAchievement?.title === "Plano completo" ? `${Math.max(trainingItems.length - completed.length, 0)} exercícios` : nextAchievement?.title === "Prémio Platina" ? `${Math.max(10 - recordCount, 0)} registos + plano completo` : nextAchievement ? `${Math.max(Number(nextAchievement.requirement.split(" ")[0]) - recordCount, 0)} registos` : "Tudo concluído";

  const saveName = () => { if (draftName.trim()) setName(draftName.trim()); };
  const askClear = () => { if (window.confirm("Queres limpar todos os dados do perfil e terminar a sessão? As avaliações, treinos, XP e nome serão apagados.")) { clearProgress(); navigate("/login"); } };
  const leaveAccount = async () => { await signOut(); navigate("/login"); };
  const sharePlatinum = async () => {
    const shareText = `${name || "Jogador"} desbloqueou o Prémio Platina no PlayerBoost: todas as conquistas concluídas.`;
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "#11110f";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#f4f4ef";
    context.fillRect(42, 42, canvas.width - 84, canvas.height - 84);
    context.fillStyle = "#22221f";
    context.fillRect(42, 42, canvas.width - 84, 13);
    context.fillStyle = "#11110f";
    context.font = "700 24px monospace";
    context.fillText("PLAYERBOOST / CONQUISTA", 92, 142);
    context.font = "700 76px Arial";
    context.fillText("PRÉMIO PLATINA", 92, 248);
    context.fillStyle = "#6b6b67";
    context.font = "32px Arial";
    context.fillText(`${name || "Jogador"} · todas as conquistas concluídas`, 92, 308);
    context.strokeStyle = "#22221f";
    context.lineWidth = 4;
    context.beginPath();
    context.arc(1010, 315, 112, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#22221f";
    context.font = "700 42px monospace";
    context.fillText("PL", 982, 330);
    context.fillStyle = "#6b6b67";
    context.font = "20px monospace";
    context.fillText("TREINA COM INTENÇÃO", 92, 530);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return;
    const file = new File([blob], "playerboost-premio-platina.png", { type: "image/png" });
    if (navigator.share && navigator.canShare?.({ files: [file] })) await navigator.share({ title: "Prémio Platina · PlayerBoost", text: shareText, files: [file] });
    else { const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = file.name; anchor.click(); URL.revokeObjectURL(url); await navigator.clipboard?.writeText(shareText); setToast("Cartão Platina descarregado"); }
  };

  return <AppShell title="Perfil"><section className="page profile-page"><PageIntro index="05" label="PERFIL DO JOGADOR" description="A tua identidade, posição, conquistas e os indicadores que orientam o teu plano." /><div className="account-sync-panel"><div><span className="eyebrow">CONTA SINCRONIZADA</span><strong>{accountEmail || "Conta autenticada"}</strong><small>{syncPending ? "A sincronizar o teu progresso…" : lastSyncedAt ? `Última sincronização: ${lastSyncedAt.toLocaleString("pt-PT")}` : "O teu progresso será guardado online."}</small></div><div className="account-actions"><span className={`sync-indicator ${syncPending ? "syncing" : ""}`}>{syncPending ? "A SINCRONIZAR" : "ONLINE"}</span><button className="quiet-button" onClick={leaveAccount}>Terminar sessão</button></div></div><div className="profile-hero"><div><span className="eyebrow">PERFIL ATIVO</span><h2>{name}</h2><p>{positionLabels[position]} · Nível {level} · {xp} XP</p></div><div className="profile-avatar-cluster"><div className="profile-initials">{getInitials(name)}</div>{platinumUnlocked && <span className="platinum-medal" title="Prémio Platina desbloqueado">PL</span>}</div></div><div className="profile-edit-grid"><div className="panel profile-form"><span className="eyebrow">DADOS BASE</span><h3>O teu contexto</h3><label htmlFor="profile-name">Nome de jogador</label><div className="input-action"><input id="profile-name" value={draftName} onChange={(event) => setDraftName(event.target.value)} maxLength={24} onBlur={saveName} /><button className="quiet-button" onClick={saveName}>Guardar</button></div><label htmlFor="profile-position">Posição em campo</label><select id="profile-position" value={position} onChange={(event) => setPosition(event.target.value as PositionKey)}>{Object.entries(positionLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><p>Estas escolhas ajustam as recomendações e são sincronizadas com a tua conta.</p><button className="danger-button" onClick={askClear}>Limpar dados e terminar sessão</button></div><div className="panel profile-focus"><span className="eyebrow">LEITURA ATUAL</span><h3>{positionFocus[position].emphasis}</h3><p>O teu perfil de {positionLabels[position].toLowerCase()} está focado em {positionFocus[position].intro}.</p><div className="profile-stats"><span><strong>{hasAssessment ? latest.score : "—"}</strong><small>Nota atual</small></span><span><strong>{completed.length}</strong><small>Treinos feitos</small></span><span><strong>{recordCount}</strong><small>Registos guardados</small></span></div></div></div><div className="panel next-achievement-panel"><div className="next-achievement-heading"><div><span className="eyebrow">PRÓXIMA CONQUISTA</span><h3>{nextAchievement ? nextAchievement.title : "Percurso completo"}</h3></div><strong>{nextAchievement ? `${Math.round(nextAchievement.progress)}%` : "100%"}</strong></div><p>{nextAchievement ? nextAchievement.description : "Concluíste todas as conquistas disponíveis. O Prémio Platina é teu."}</p><div className="next-achievement-track" role="progressbar" aria-label="Progresso para a próxima conquista" aria-valuenow={nextAchievement?.progress || 100} aria-valuemin={0} aria-valuemax={100}><i key={`progress-${Math.round(nextAchievement?.progress || 100)}`} style={{ width: `${nextAchievement?.progress || 100}%` }} /></div><div className="next-achievement-meta"><span>{nextAchievement ? `Falta: ${nextAchievementRemaining}` : "Todas as metas alcançadas"}</span><span>{nextAchievement ? nextAchievement.requirement : "PRÉMIO PLATINA"}</span></div></div><div className="panel achievements-panel"><div className="panel-heading"><div><span className="eyebrow">CONQUISTAS / PERFIL</span><h3>O trabalho deixa marca.</h3></div><span className="achievement-count">{unlockedCount}/{achievements.length} desbloqueadas</span></div><p className="achievements-intro">As conquistas são calculadas pelo teu XP e pela consistência dos teus treinos. Só aparecem aqui, no teu Perfil.</p><div className="achievement-grid">{achievements.map((achievement) => <article className={`achievement-card ${achievement.unlocked ? "unlocked" : "locked"} ${achievement.title === "Prémio Platina" ? "platinum-achievement" : ""}`} key={achievement.title}><div className="achievement-top"><span className="achievement-icon">{achievement.icon}</span><span className="achievement-state">{achievement.unlocked ? "DESBLOQUEADA" : "BLOQUEADA"}</span></div><h4>{achievement.title}</h4><p>{achievement.description}</p><div className="achievement-progress"><i style={{ width: `${achievement.progress}%` }} /></div><small>{achievement.unlocked ? "Conquista alcançada" : `Objetivo: ${achievement.requirement}`}</small></article>)}</div></div><div className="panel achievement-history-panel"><div className="panel-heading"><div><span className="eyebrow">HISTÓRICO / CONQUISTAS</span><h3>Marcos do teu percurso.</h3></div>{platinumUnlocked && <button className="quiet-button" onClick={sharePlatinum}>Partilhar cartão Platina ↗</button>}</div>{achievementHistory.length === 0 ? <p className="achievements-intro">Ainda não desbloqueaste nenhuma conquista durante esta sessão. O próximo marco começa no teu primeiro treino.</p> : <div className="achievement-history-list">{[...achievementHistory].reverse().map((item) => <div className="achievement-history-item" key={`${item.id}-${item.unlockedAt}`}><span className="achievement-history-icon">{item.title === "Prémio Platina" ? "PL" : "✓"}</span><div><strong>{item.title}</strong><small>{item.description}</small></div><div className="achievement-history-actions"><time dateTime={item.unlockedAt}>{new Date(item.unlockedAt).toLocaleDateString("pt-PT")}</time><button className="history-replay" onClick={() => replayAchievement(item)} aria-label={`Repetir animação de ${item.title}`}>↻</button></div></div>)}</div>}</div><div className="panel metrics-panel"><div className="panel-heading"><div><span className="eyebrow">MÉTRICAS DA POSIÇÃO</span><h3>O que importa no teu papel</h3></div><span className="mono-tag">{positionLabels[position].toUpperCase()}</span></div><div className="position-metrics">{metrics.map((metric) => <div className="position-metric" key={metric.label}><span>{metric.label}</span><strong>{hasAssessment ? latest.skills[metric.skill] : "—"}</strong><div className="progress-track"><i style={{ width: hasAssessment ? `${latest.skills[metric.skill]}%` : "0%" }} /></div></div>)}</div></div></section></AppShell>;
}
