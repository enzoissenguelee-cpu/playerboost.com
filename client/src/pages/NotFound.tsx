import { Link } from "wouter";
import { AppShell } from "@/components/AppShell";

export default function NotFound() {
  return <AppShell title="Página não encontrada"><section className="page not-found"><span className="eyebrow">404 / ROTA INEXISTENTE</span><h2>Esta jogada saiu<br /><em>pela linha.</em></h2><p>Volta ao resumo e continua a treinar com intenção.</p><Link className="primary-button" href="/">Voltar ao resumo <span>↗</span></Link></section></AppShell>;
}
