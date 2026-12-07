"use client";

import { useEffect, useState } from "react";
import { SurveyForm } from "./survey-form";

export function InviteSurvey() {
  const [invite, setInvite] = useState("");
  const [status, setStatus] = useState<"checking" | "missing" | "invalid" | "error" | "ready">("checking");
  const [attempt, retry] = useState(0);

  useEffect(() => {
    const aborter = new AbortController();
    const check = async () => {
      const token = new URLSearchParams(window.location.hash.slice(1)).get("convite") ?? "";
      if (!token) { setStatus("missing"); return; }
      try {
        const response = await fetch("/api/convite", {
          method: "POST",
          headers: { "X-Survey-Invite": token },
          signal: aborter.signal,
          cache: "no-store",
        });
        if (response.status === 204) {
          setInvite(token);
          setStatus("ready");
        } else {
          setStatus(response.status === 403 ? "invalid" : "error");
        }
      } catch {
        if (!aborter.signal.aborted) setStatus("error");
      }
    };
    void check();
    return () => aborter.abort();
  }, [attempt]);

  if (status === "ready") return <SurveyForm invite={invite} />;
  if (status === "checking") return <p role="status">Verificando convite…</p>;
  if (status === "error") return <section className="card gate">
    <h2>Não foi possível verificar o convite</h2>
    <button className="button primary" onClick={() => { setStatus("checking"); retry(value => value + 1); }}>Tentar novamente</button>
  </section>;
  return <section className="card gate">
    <h2>{status === "missing" ? "Pesquisa por convite" : "Convite inválido"}</h2>
    <p>Use o link completo enviado pelo Grupo SegPartners para responder à pesquisa.</p>
  </section>;
}
