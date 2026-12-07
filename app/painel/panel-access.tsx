"use client";

import { useState, type FormEvent } from "react";
import type { Submission } from "../survey";
import { Dashboard } from "./dashboard";

import { fetchResults } from "./results-request";

export function PanelAccess() {
  const [password, setPassword] = useState("");
  const [unlocked, setUnlocked] = useState<{ password: string; rows: Submission[] } | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checking) return;
    const entered = password.trim();
    setError("");
    setChecking(true);
    try {
      const response = await fetchResults(entered);
      if (response.status === 403) {
        setError("Senha incorreta. Confira a senha e tente novamente.");
        return;
      }
      if (!response.ok) throw new Error();
      const rows = await response.json() as Submission[];
      setUnlocked({ password: entered, rows });
      setPassword("");
    } catch {
      setError("Não foi possível abrir o painel. Tente novamente.");
    } finally {
      setChecking(false);
    }
  }

  if (unlocked) return <>
    <div className="panel-controls">
      <button type="button" className="button secondary" onClick={() => setUnlocked(null)}>Bloquear painel</button>
    </div>
    <Dashboard password={unlocked.password} initialRows={unlocked.rows} />
  </>;

  return <section className="card gate password-gate">
    <h2>Acesso restrito</h2>
    <form method="post" onSubmit={unlock}>
      <label htmlFor="panel-password">Senha do painel</label>
      <input id="panel-password" type="password" value={password} onChange={event => setPassword(event.target.value)}
        autoComplete="current-password" spellCheck={false} maxLength={100} required />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button primary" type="submit" disabled={checking}>{checking ? "Verificando…" : "Abrir painel"}</button>
    </form>
  </section>;
}
