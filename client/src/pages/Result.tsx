import { Link } from "wouter";
import { AppShell, PageIntro } from "@/components/AppShell";
import { usePlayer } from "@/contexts/PlayerContext";
import { skillLabels, type SkillKey } from "@/lib/player-data";

export default function Result() {
  const { lastResult, sessions } = usePlayer();
  if (!lastResult) return <AppShell title="Resultado"><section className="page empty-result"><PageIntro index="—" label="RESULTADO" description="Ainda não existe uma avaliação concluída nesta sessão." /><div className="empty-panel"><span className="empty-symbol">＋</span><p>Completa a tua avaliação para veres uma leitura detalhada.</p><Link className="primary-button" href="/assessment">Começar avaliação <span>↗</span></Link></div></section></AppShell>;

  const previous = sessions[1];
  const changes = previous ? Object.fromEntries((Object.keys(lastResult.skills) as SkillKey[]).map((key) => [key, lastResult.skills[key] - previous.skills[key]])) as Record<SkillKey, number> : null;
  const priority = (Object.entries(lastResult.skills) as [SkillKey, number][]).sort((a, b) => a[1] - b[1])[0][0];

  return <AppShell title="Resultado"><section className="page result-page"><PageIntro index="RESULTADO" label="AVALIAÇÃO CONCLUÍDA" description="Uma leitura clara do teu momento atual e do próximo passo recomendado." /><div className="result-hero"><div><span className="eyebrow">NOVA NOTA</span><h2>{lastResult.score}<small>/100</small></h2><p>{lastResult.score >= 75 ? "Desempenho forte. Mantém a consistência." : "Boa base. Agora trabalha a área com maior margem."}</p></div><div className="result-date">{lastResult.date}</div></div><div className="result-grid">{(Object.keys(lastResult.skills) as SkillKey[]).map((key) => <div className="result-skill panel" key={key}><span className="eyebrow">{skillLabels[key]}</span><strong>{lastResult.skills[key]}</strong><div className="progress-track"><i style={{ width: `${lastResult.skills[key]}%` }} /></div>{changes && <small className={changes[key] >= 0 ? "change-up" : "change-down"}>{changes[key] >= 0 ? "+" : ""}{changes[key]} desde a avaliação anterior</small>}</div>)}</div><div className="result-next panel"><div><span className="eyebrow">PRÓXIMO FOCO</span><h3>{skillLabels[priority]} · margem principal</h3><p>Começa pelo treino recomendado para esta área e volta a avaliar depois de completares algumas sessões.</p></div><Link className="primary-button" href="/training">Abrir treino <span>↗</span></Link></div><div className="result-actions"><Link className="text-button" href="/">← Voltar ao resumo</Link><Link className="text-button" href="/history">Ver evolução →</Link></div></section></AppShell>;
}
