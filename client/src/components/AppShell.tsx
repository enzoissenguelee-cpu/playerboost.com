import { useEffect } from "react";
import { Link, useLocation } from "wouter";
import { usePlayer, type AchievementEvent } from "@/contexts/PlayerContext";
import { getInitials } from "@/lib/player-data";
import { useTheme } from "@/contexts/ThemeContext";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Moon, Sun } from "lucide-react";

const navItems = [
  { href: "/", label: "Resumo", index: "01" },
  { href: "/assessment", label: "Avaliação", index: "02" },
  { href: "/training", label: "Treino", index: "03" },
  { href: "/history", label: "Progresso", index: "04" },
  { href: "/profile", label: "Perfil", index: "05" },
  { href: "/social", label: "Social", index: "06" },
  { href: "/messages", label: "Mensagens", index: "07" },
];

function AchievementCelebration({ event, dismiss }: { event: AchievementEvent; dismiss: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(dismiss, 6500);
    const AudioContextCtor = window.AudioContext;
    if (AudioContextCtor) {
      const audio = new AudioContextCtor();
      const soundMap: Record<string, number[]> = {
        "Em campo": [392, 523.25],
        "Dois registos": [392, 493.88],
        "Quatro registos": [392, 493.88, 587.33],
        "Seis registos": [440, 554.37, 659.25],
        "Oito registos": [493.88, 622.25, 739.99, 987.77],
        "Dez registos": [523.25, 659.25, 783.99, 987.77, 1174.66],
        "Ritmo criado": [440, 554.37, 659.25],
        "Mão na massa": [493.88, 622.25, 739.99, 987.77],
        "Nível 2": [523.25, 659.25, 783.99, 1046.5],
        "Plano completo": [349.23, 440, 554.37, 698.46, 880],
        "Prémio Platina": [392, 523.25, 659.25, 783.99, 1046.5],
      };
      const notes = soundMap[event.title] || [523.25, 659.25, 783.99];
      notes.forEach((frequency, index) => {
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = event.title === "Prémio Platina" ? "sine" : event.title === "Nível 2" ? "square" : "triangle";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, audio.currentTime + index * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.12, audio.currentTime + index * 0.1 + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + index * 0.1 + 0.42);
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start(audio.currentTime + index * 0.1);
        oscillator.stop(audio.currentTime + index * 0.1 + 0.45);
      });
      window.setTimeout(() => void audio.close(), 1200);
    }
    return () => window.clearTimeout(timer);
  }, [dismiss]);

  return <div className={`achievement-celebration ${event.title === "Prémio Platina" ? "platinum-celebration" : ""}`} role="status" aria-label="Conquista desbloqueada"><div className="achievement-banner"><div className="achievement-green-edge" /><div className="achievement-medallion" aria-hidden="true"><span>×</span></div><div className="achievement-banner-copy"><span className="achievement-banner-label">CONQUISTA DESBLOQUEADA</span><strong>{event.target} · {event.title}</strong><small>{event.description}</small></div><button className="achievement-close" onClick={dismiss} aria-label="Fechar conquista">×</button></div></div>;
}

export function AppShell({ children, title }: { children: React.ReactNode; title: string }) {
  const [location] = useLocation();
  const { name, level, xp, loggedIn, toast, exportData, achievement, dismissAchievement } = usePlayer();
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const unreadMessages = trpc.social.unreadCount.useQuery(undefined, { enabled: loggedIn, refetchInterval: 20_000, retry: false });
  const displayName = name.trim() || "jogador";

  return <div className="app-shell"><aside className="sidebar"><Link href="/" className="brand" aria-label="Ir para o resumo"><span className="brand-mark">PB</span><span className="brand-copy"><strong>PlayerBoost</strong><small>treina com intenção</small></span></Link><nav className="side-nav" aria-label="Navegação principal">{navItems.map((item) => <Link key={item.href} href={item.href} className={location === item.href ? "active" : ""}><span>{item.index}</span>{item.label}{item.href === "/messages" && Boolean(unreadMessages.data) && <b className="nav-notification">{unreadMessages.data! > 9 ? "9+" : unreadMessages.data}</b>}</Link>)}{user?.role === "admin" && <Link href="/admin" className={location === "/admin" ? "active" : ""}><span>08</span>Administração</Link>}</nav><div className="sidebar-foot"><span className="eyebrow">PERFIL ATIVO</span><strong>{displayName}</strong><span>Nível {level} · {xp} XP</span>{user?.role === "admin" && <small className="admin-badge">ACESSO ADMINISTRADOR</small>}</div></aside><main className="main-content"><header className="topbar"><div><span className="eyebrow">PLAYER DEVELOPMENT / 2026</span><h1>{title}</h1></div><div className="top-actions"><button className="theme-toggle" onClick={toggleTheme} aria-label={theme === "dark" ? "Ativar modo claro" : "Ativar modo escuro"} title={theme === "dark" ? "Modo claro" : "Modo escuro"}>{theme === "dark" ? <Sun size={15} strokeWidth={1.7} /> : <Moon size={15} strokeWidth={1.7} />}<span>{theme === "dark" ? "CLARO" : "ESCURO"}</span></button><button className="icon-button" onClick={exportData} aria-label="Exportar dados" title="Exportar dados">↓</button><Link href="/profile" className="avatar" aria-label="Abrir perfil">{getInitials(displayName)}</Link></div></header>{children}<footer className="footer"><span>PLAYERBOOST / MÉTODO SIMPLES, PROGRESSO VISÍVEL</span><span>Dados guardados neste navegador</span></footer></main>{toast && <div className="toast" role="status">{toast}</div>}{achievement && <AchievementCelebration event={achievement} dismiss={dismissAchievement} />}</div>;
}

export function PageIntro({ index, label, description }: { index: string; label: string; description: string }) { return <div className="page-intro"><span className="eyebrow">{index} / {label}</span><p>{description}</p></div>; }
