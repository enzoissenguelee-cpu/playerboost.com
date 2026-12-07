import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { AppShell, PageIntro } from "@/components/AppShell";
import { usePlayer } from "@/contexts/PlayerContext";
import { positionFocus, positionLabels, positionMetrics, positionQuestions } from "@/lib/player-data";

export default function Assessment() {
  const [, navigate] = useLocation();
  const { position, completeAssessment } = usePlayer();
  const questions = positionQuestions[position];
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [question, setQuestion] = useState(0);
  const item = questions[question];
  const progress = ((question + 1) / questions.length) * 100;
  const metric = positionMetrics[position].find((entry) => entry.skill === item.skill)?.label || item.skill;

  useEffect(() => { setAnswers({}); setQuestion(0); }, [position]);

  const answer = (value: number) => {
    const nextAnswers = { ...answers, [question]: value };
    setAnswers(nextAnswers);
    if (question < questions.length - 1) setQuestion((current) => current + 1);
    else {
      completeAssessment(nextAnswers);
      navigate("/result");
    }
  };

  return <AppShell title="Avaliação"><section className="page assessment-page"><PageIntro index="02" label={`AVALIAÇÃO DE ${positionLabels[position].toUpperCase()}`} description={`Responde a situações reais de ${positionLabels[position].toLowerCase()} para receber um plano mais preciso.`} /><div className="assessment-layout"><div className="assessment-main"><div className="eyebrow">PERFIL {positionLabels[position].toUpperCase()} / 2026</div><div className="assessment-progress"><span>PERGUNTA {String(question + 1).padStart(2, "0")} <b>/ {String(questions.length).padStart(2, "0")}</b></span><span>{Math.round(progress)}%</span></div><div className="progress-track"><i style={{ width: `${progress}%` }} /></div><span className="question-skill">{metric}</span><h2>{item.text}</h2><p>Responde com base no teu desempenho habitual em jogo, não no teu melhor dia.</p><div className="answer-grid">{[1, 2, 3, 4].map((value) => <button key={value} className={answers[question] === value ? "selected" : ""} onClick={() => answer(value)}><span>0{value}</span><strong>{["Ainda não", "Às vezes", "Na maioria", "Consistentemente"][value - 1]}</strong><small>{["Preciso de trabalhar esta base", "Acontece em situações simples", "Funciona com algum espaço", "Repito mesmo sob pressão"][value - 1]}</small></button>)}</div><Link className="back-button" href={question > 0 ? "/assessment" : "/"} onClick={(event) => { if (question > 0) { event.preventDefault(); setQuestion((current) => current - 1); } }}>← Voltar</Link></div><aside className="assessment-aside"><span className="eyebrow">COMO FUNCIONA</span><h3>Uma fotografia honesta do teu papel em campo.</h3><div className="aside-rule" /><p>São {questions.length} perguntas sobre {positionFocus[position].intro}. O resultado vai ordenar as próximas sessões pela área com maior margem.</p><div className="mini-steps"><span className="done">01 <b>Contexto</b></span><span className={question >= 2 ? "done" : ""}>02 <b>Técnica</b></span><span className={question >= 4 ? "done" : ""}>03 <b>Decisão</b></span><span className={question >= 6 ? "done" : ""}>04 <b>Consistência</b></span></div></aside></div></section></AppShell>;
}
