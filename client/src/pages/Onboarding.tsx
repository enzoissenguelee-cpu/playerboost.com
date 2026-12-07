import { useState, type FormEvent } from "react";
import { useLocation } from "wouter";
import { usePlayer } from "@/contexts/PlayerContext";
import { positionLabels, type PositionKey } from "@/lib/player-data";

export default function Onboarding() {
  const [, navigate] = useLocation();
  const { name, setName, position, setPosition } = usePlayer();
  const [draftName, setDraftName] = useState(name);
  const [draftPosition, setDraftPosition] = useState<PositionKey>(position);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!draftName.trim()) return;
    setName(draftName.trim());
    setPosition(draftPosition);
    navigate("/");
  };

  return (
    <main className="onboarding">
      <div className="onboarding-gridline" />
      <div className="onboarding-mark">PB</div>
      <div className="onboarding-content">
        <span className="eyebrow">PLAYERBOOST / PRIMEIRO PASSO</span>
        <h1>Começa pelo teu<br /><em>ponto de partida.</em></h1>
        <p>Cria o teu perfil para receber uma avaliação e um plano de treino que fazem sentido para a tua posição.</p>
        <form onSubmit={submit} className="onboarding-form">
          <label htmlFor="onboarding-name">Como te chamas?</label>
          <input id="onboarding-name" value={draftName} onChange={(event) => setDraftName(event.target.value)} placeholder="Nome de jogador" autoFocus maxLength={24} required />
          <label htmlFor="onboarding-position">Qual é a tua posição?</label>
          <select id="onboarding-position" value={draftPosition} onChange={(event) => setDraftPosition(event.target.value as PositionKey)}>
            {Object.entries(positionLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <button className="primary-button" type="submit">Criar o meu perfil <span>↗</span></button>
        </form>
        <span className="onboarding-note">Podes alterar estes dados a qualquer momento no Perfil.</span>
      </div>
      <div className="onboarding-side-note"><span>01</span><span>AVALIA · TREINA · REPETE</span></div>
    </main>
  );
}
