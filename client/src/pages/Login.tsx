
import { useState, type FormEvent } from "react";
import { trpc } from "@/lib/trpc";

export default function Login() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const utils = trpc.useUtils();

  const login = trpc.auth.login.useMutation();
  const register = trpc.auth.register.useMutation();

  const loading = login.isPending || register.isPending;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    try {
      if (mode === "register") {
        await register.mutateAsync({
          name: name.trim(),
          email: email.trim(),
          password,
        });
      } else {
        await login.mutateAsync({
          email: email.trim(),
          password,
        });
      }

      // Atualizar a sessão reconhecida pelo PlayerProvider.
      await utils.auth.me.invalidate();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível autenticar. Tenta novamente."
      );
    }
  }

  return (
    <main className="onboarding login-page">
      <div className="onboarding-gridline" />
      <div className="onboarding-mark">PB</div>

      <div className="onboarding-content">
        <span className="eyebrow">PLAYERBOOST / CONTA</span>

        <h1>
          Entra no teu
          <br />
          <em>ponto de partida.</em>
        </h1>

        <p>
          Cria ou utiliza a tua conta para guardar o teu perfil,
          XP, treinos e conquistas em qualquer dispositivo.
        </p>

        <div className="onboarding-form">
          <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              aria-pressed={mode === "login"}
            >
              Entrar
            </button>

            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError("");
              }}
              aria-pressed={mode === "register"}
            >
              Criar conta
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            style={{ display: "grid", gap: 14 }}
          >
            {mode === "register" && (
              <input
                type="text"
                placeholder="Nome do jogador"
                aria-label="Nome do jogador"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                minLength={1}
                maxLength={120}
                required
              />
            )}

            <input
              type="email"
              placeholder="Email"
              aria-label="Email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              maxLength={320}
              required
            />

            <input
              type="password"
              placeholder="Palavra-passe"
              aria-label="Palavra-passe"
              autoComplete={
                mode === "register"
                  ? "new-password"
                  : "current-password"
              }
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={mode === "register" ? 12 : 1}
              maxLength={128}
              required
            />

            {mode === "register" && (
              <small className="onboarding-note">
                A palavra-passe deve ter pelo menos 12 caracteres.
              </small>
            )}

            {error && (
              <p role="alert" style={{ color: "#dc3545" }}>
                {error}
              </p>
            )}

            <button
              className="primary-button"
              type="submit"
              disabled={loading}
            >
              {loading
                ? "A processar…"
                : mode === "login"
                  ? "Entrar"
                  : "Criar conta"}
              <span>↗</span>
            </button>
          </form>
        </div>

        <span className="onboarding-note">
          O teu progresso acompanha-te em todos os dispositivos.
        </span>
      </div>

      <div className="onboarding-side-note">
        <span>00</span>
        <span>ENTRA · TREINA · EVOLUI</span>
      </div>
    </main>
  );
}
