
import { useEffect } from "react";
import { PlayerProvider, usePlayer } from "@/contexts/PlayerContext";
import { useAuth } from "@/_core/hooks/useAuth";
import { Route, Switch, useLocation } from "wouter";
import Assessment from "@/pages/Assessment";
import Admin from "@/pages/Admin";
import Dashboard from "@/pages/Dashboard";
import History from "@/pages/History";
import Login from "@/pages/Login";
import Messages from "@/pages/Messages";
import NotFound from "@/pages/NotFound";
import Onboarding from "@/pages/Onboarding";
import Profile from "@/pages/Profile";
import Result from "@/pages/Result";
import Social from "@/pages/Social";
import Training from "@/pages/Training";
import { ThemeProvider } from "@/contexts/ThemeContext";

function Router() {
  const { name, syncPending } = usePlayer();
  const { isAuthenticated, loading } = useAuth();
  const [location, navigate] = useLocation();

  useEffect(() => {
    if (loading) return;

    if (!isAuthenticated && location !== "/login") {
      navigate("/login", { replace: true });
    }

    if (isAuthenticated && location === "/login") {
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, loading, location, navigate]);

  if (loading) {
    return (
      <main className="auth-loading">
        <span className="eyebrow">PLAYERBOOST / CONTA</span>
        <strong>A verificar a tua sessão…</strong>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  if (syncPending && !name.trim()) {
    return (
      <main className="auth-loading">
        <span className="eyebrow">PLAYERBOOST / CONTA</span>
        <strong>A sincronizar o teu perfil…</strong>
      </main>
    );
  }

  if (!name.trim()) {
    return <Route component={Onboarding} />;
  }

  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/assessment" component={Assessment} />
      <Route path="/training" component={Training} />
      <Route path="/history" component={History} />
      <Route path="/profile" component={Profile} />
      <Route path="/result" component={Result} />
      <Route path="/social" component={Social} />
      <Route path="/messages" component={Messages} />
      <Route path="/admin" component={Admin} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  return (
    <ThemeProvider defaultTheme="light" switchable>
      <PlayerProvider>
        <Router />
      </PlayerProvider>
    </ThemeProvider>
  );
}
