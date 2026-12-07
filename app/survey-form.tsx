"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  MAX_COMMENT, MAX_REASON, NO_AREA, blocks, channels, improvementAreas, isLow, prompts,
  recommendationScale, scale, scaleLabels, tenure, type Answers,
} from "./survey";

const initial: Answers = {
  brokerage: "", tenure: "", channels: [], ratings: {}, reasons: {}, improvementArea: "", recommendation: "",
  improvement: "", difficulty: "", training: "", differentiator: "", priorities: "",
};
const stepLabels = ["Perfil", "Operações", "Atendimento", "Tecnologia", "Comercial", "Comunicação", "Experiência"];
const ratingQuestions = ["03", "04", "07", "09", "11", "12", "13"];
const DRAFT_KEY = "segpartners-pesquisa:rascunho";
const SENT_KEY = "segpartners-pesquisa:enviada";
const sentDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" });

type Draft = { version: 2; step: number; answers: Answers; requestId: string };
type Problem = { message: string; focus: string; missing: string[] };

// O navegador pode bloquear o armazenamento (modo privado, cookies desativados).
function storageGet(key: string) { try { return window.localStorage.getItem(key); } catch { return null; } }
function storageSet(key: string, value: string) { try { window.localStorage.setItem(key, value); } catch { /* segue sem rascunho */ } }
function storageRemove(key: string) { try { window.localStorage.removeItem(key); } catch { /* idem */ } }

function loadDraft(): Draft | null {
  try {
    const draft = JSON.parse(storageGet(DRAFT_KEY) ?? "null") as Partial<Draft> | null;
    if (!draft || draft.version !== 2 || !draft.answers || typeof draft.answers !== "object") return null;
    const answers = { ...initial, ...draft.answers };
    const textOk = (["brokerage", "tenure", "improvementArea", "recommendation", ...Object.keys(prompts)] as (keyof Answers)[])
      .every(key => typeof answers[key] === "string");
    const objectOk = [answers.ratings, answers.reasons].every(value => value && typeof value === "object" && !Array.isArray(value));
    if (!textOk || !objectOk || !Array.isArray(answers.channels)) return null;
    const step = Number.isInteger(draft.step) ? Math.min(Math.max(draft.step as number, 0), blocks.length - 1) : 0;
    return { version: 2, step, answers, requestId: typeof draft.requestId === "string" ? draft.requestId : "" };
  } catch {
    return null;
  }
}

function hasContent(answers: Answers) {
  return JSON.stringify(answers) !== JSON.stringify(initial);
}

/** Verifica a etapa atual e devolve o primeiro campo a corrigir. */
function check(step: number, answers: Answers): Problem | null {
  const problems: string[] = [];
  let focus = "";
  const need = (condition: boolean, text: string, id: string) => {
    if (condition) return;
    problems.push(text);
    focus ||= id;
  };
  if (step === 0) {
    need(!!answers.brokerage.trim(), "o nome da corretora", "brokerage");
    need(!!answers.tenure, "há quanto tempo a corretora integra o Grupo", "tenure-0");
  }
  if (step === 2) need(answers.channels.length > 0, "pelo menos um canal de atendimento preferido", "channels-0");
  const missing = blocks[step].items.filter(([key]) => !answers.ratings[key]).map(([key]) => key);
  if (missing.length) {
    const labels = blocks[step].items.filter(([key]) => missing.includes(key)).map(([, label]) => label);
    problems.push(step === 0 ? "a avaliação da implantação" : "a nota de " + labels.join(", "));
    focus ||= missing[0] + "-0";
  }
  if (step === 1) need(!!answers.improvementArea, "a área que mais precisa de melhorias", "area-0");
  if (step === blocks.length - 1) need(!!answers.recommendation, "a nota de recomendação de 0 a 10", "recommendation-0");
  if (!problems.length) return null;
  return { message: "Falta informar " + problems.join("; ") + ".", focus, missing };
}

export function SurveyForm({ invite }: { invite: string }) {
  const [restored] = useState(loadDraft);
  const [step, setStep] = useState(restored?.step ?? 0);
  const [answers, setAnswers] = useState(restored?.answers ?? initial);
  const [notice, setNotice] = useState(!!restored && hasContent(restored.answers));
  const [sentAt, setSentAt] = useState(() => storageGet(SENT_KEY));
  const [status, setStatus] = useState<"editing" | "saving" | "saved">("editing");
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(restored?.requestId ?? "");
  const heading = useRef<HTMLHeadingElement>(null);
  const block = blocks[step];
  // Depois de uma tentativa de avançar, as pendências se atualizam conforme a pessoa corrige.
  const problem = attempted ? check(step, answers) : null;
  const set = (key: keyof Omit<Answers, "ratings" | "reasons" | "channels">, value: string) => setAnswers(prev => ({ ...prev, [key]: value }));

  // Salva o andamento a cada mudança para não perder respostas se a página fechar.
  useEffect(() => {
    if (status === "saved") return;
    if (!hasContent(answers) && step === 0) { storageRemove(DRAFT_KEY); return; }
    storageSet(DRAFT_KEY, JSON.stringify({ version: 2, step, answers, requestId: requestId.current } satisfies Draft));
  }, [answers, step, status]);

  function go(index: number) {
    setStep(index);
    setAttempted(false);
    setError("");
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "center" });
    });
  }

  function restart() {
    storageRemove(DRAFT_KEY);
    requestId.current = "";
    setAnswers(initial);
    setNotice(false);
    go(0);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== "editing") return;
    const found = check(step, answers);
    if (found) {
      setAttempted(true);
      requestAnimationFrame(() => {
        const field = document.getElementById(found.focus);
        field?.focus({ preventScroll: true });
        field?.scrollIntoView({ block: "center" });
      });
      return;
    }
    if (step < blocks.length - 1) { go(step + 1); return; }
    requestId.current ||= crypto.randomUUID();
    setStatus("saving");
    setError("");
    try {
      const response = await fetch("/api/respostas", {
        method: "POST", headers: { "Content-Type": "application/json", "X-Survey-Invite": invite },
        body: JSON.stringify({
          ...answers,
          improvement: answers.improvementArea === NO_AREA ? "" : answers.improvement,
          id: requestId.current,
        }),
      });
      if (!response.ok) {
        const detail = await response.json().catch(() => null) as { error?: unknown } | null;
        throw new Error(typeof detail?.error === "string" ? detail.error : "");
      }
      storageRemove(DRAFT_KEY);
      storageSet(SENT_KEY, new Date().toISOString());
      setStatus("saved");
      requestAnimationFrame(() => heading.current?.focus());
    } catch (failure) {
      const message = failure instanceof Error && failure.message ? failure.message : "";
      setError(message || "Não foi possível confirmar o envio. Verifique sua conexão e tente novamente; suas respostas continuam salvas neste navegador.");
      setStatus("editing");
    }
  }

  function choices(name: "tenure" | "improvementArea", id: string, title: string, options: string[]) {
    const invalid = problem && (name === "tenure" ? !answers.tenure : !answers.improvementArea);
    return <fieldset className={"question" + (invalid ? " missing" : "")}>
      <legend>{title} <span className="required">*</span></legend>
      <div className="choices">{options.map((option, index) => <label className="choice" key={option}>
        <input type="radio" id={id + "-" + index} name={name} value={option} checked={answers[name] === option} onChange={() => set(name, option)} />
        {option}
      </label>)}</div>
    </fieldset>;
  }

  function comment(name: keyof typeof prompts, number: string, label = prompts[name]) {
    return <div className="question">
      <label htmlFor={name}>{number ? number + ". " : ""}{label} <small className="optional">Opcional</small></label>
      <textarea id={name} rows={4} maxLength={MAX_COMMENT} value={answers[name]} onChange={event => set(name, event.target.value)} />
    </div>;
  }

  if (status === "saved") return <section className="card thanks">
    <div className="check" aria-hidden="true">✓</div>
    <h2 ref={heading} tabIndex={-1}>Resposta enviada</h2>
    <p>Obrigado por compartilhar a experiência da sua corretora com o Grupo SegPartners.</p>
  </section>;

  if (sentAt && !hasContent(answers)) return <section className="card gate">
    <h2>Você já respondeu a esta pesquisa</h2>
    <p>Recebemos uma resposta enviada deste navegador{Number.isNaN(Date.parse(sentAt)) ? "" : " em " + sentDate.format(new Date(sentAt))}. Não é preciso responder de novo.</p>
    <p>Se outra pessoa da corretora quiser enviar a própria avaliação, ela pode responder agora.</p>
    <button type="button" className="button secondary" onClick={() => { storageRemove(SENT_KEY); setSentAt(null); }}>Enviar outra resposta</button>
  </section>;

  return <>
    {notice && <div className="card notice" role="status">
      <p>Recuperamos as respostas que você já tinha preenchido neste navegador.</p>
      <div>
        <button type="button" className="button secondary" onClick={restart}>Começar do zero</button>
        <button type="button" className="button primary" onClick={() => setNotice(false)}>Continuar</button>
      </div>
    </div>}
    <nav className="steps" aria-label="Etapas da pesquisa">{stepLabels.map((title, index) =>
      <button type="button" aria-current={step === index ? "step" : undefined} disabled={index > step || status === "saving"} className={index <= step ? "reached" : ""} key={title} onClick={() => go(index)}>
        <span>{index + 1}</span>{title}
      </button>
    )}</nav>
    <form className="card form-card" onSubmit={submit} noValidate>
      <div className="section-head">
        <p>Etapa {step + 1} de {blocks.length}</p>
        <h2 ref={heading} tabIndex={-1}>{block.title}</h2>
        <small><span className="required">*</span> Campos obrigatórios · o andamento fica salvo neste navegador</small>
      </div>
      {step === 0 && <>
        <div className={"question" + (problem && !answers.brokerage.trim() ? " missing" : "")}>
          <label htmlFor="brokerage">01. Nome da corretora <span className="required">*</span></label>
          <input id="brokerage" value={answers.brokerage} onChange={event => set("brokerage", event.target.value)} maxLength={150} autoComplete="organization" />
        </div>
        {choices("tenure", "tenure", "02. Há quanto tempo sua corretora integra o Grupo?", tenure)}
      </>}
      {step === 2 && <fieldset className={"question" + (problem && !answers.channels.length ? " missing" : "")}>
        <legend>06. Quais canais de atendimento você prefere usar? <span className="required">*</span> <small className="optional">Marque um ou mais</small></legend>
        <div className="choices">{channels.map((option, index) => <label className="choice" key={option}>
          <input type="checkbox" id={"channels-" + index} name="channels" value={option} checked={answers.channels.includes(option)}
            onChange={event => {
              const checked = event.target.checked;
              setAnswers(prev => ({ ...prev, channels: channels.filter(item => item === option ? checked : prev.channels.includes(item)) }));
            }} />
          {option}
        </label>)}</div>
      </fieldset>}
      <fieldset className="question">
        <legend>{ratingQuestions[step]}. {block.question} <span className="required">*</span></legend>
        <div className="scale-key" id="scale-key">{scale.map((value, index) =>
          <span key={value}><strong>{value}</strong> {scaleLabels[index]}</span>)}</div>
        <div className="matrix">{block.items.map(([key, label]) => {
          const rating = answers.ratings[key];
          return <div className={"rating-row" + (problem?.missing.includes(key) ? " missing" : "")} key={key}>
            <fieldset className="rating" aria-describedby="scale-key">
              <legend className="sr-only">{label}</legend>
              {step !== 0 && <span className="rating-label" aria-hidden="true">{label}</span>}
              <div className="rating-options">{scale.map((value, index) =>
                <label className="rating-option" key={value}>
                  <input type="radio" id={key + "-" + index} name={key} value={value} aria-label={value + " – " + scaleLabels[index]}
                    checked={rating === value} onChange={() => setAnswers(prev => ({ ...prev, ratings: { ...prev.ratings, [key]: value } }))} />
                  <span>{value}</span>
                </label>
              )}</div>
            </fieldset>
            {isLow(rating) && <div className="reason">
              <label htmlFor={"reason-" + key}>O que motivou essa nota{step !== 0 ? " em " + label : ""}? <small className="optional">Opcional</small></label>
              <textarea id={"reason-" + key} rows={2} maxLength={MAX_REASON} value={answers.reasons[key] ?? ""}
                onChange={event => { const value = event.target.value; setAnswers(prev => ({ ...prev, reasons: { ...prev.reasons, [key]: value } })); }} />
            </div>}
          </div>;
        })}</div>
      </fieldset>
      {step === 1 && <>
        {choices("improvementArea", "area", "05. Qual área operacional mais necessita de melhorias?", improvementAreas)}
        {answers.improvementArea && answers.improvementArea !== NO_AREA && comment("improvement", "", "Quais melhorias você sugere para " + answers.improvementArea + "?")}
      </>}
      {step === 2 && comment("difficulty", "08")}
      {step === 3 && comment("training", "10")}
      {step === 6 && <>
        <fieldset className={"question" + (problem && !answers.recommendation ? " missing" : "")}>
          <legend>14. Em uma escala de 0 a 10, o quanto você recomendaria o Grupo SegPartners a outra corretora? <span className="required">*</span></legend>
          <div className="rating-options recommendation" aria-describedby="recommendation-key">{recommendationScale.map((value, index) =>
            <label className="rating-option" key={value}>
              <input type="radio" id={"recommendation-" + index} name="recommendation" value={value}
                checked={answers.recommendation === value} onChange={() => set("recommendation", value)} />
              <span>{value}</span>
            </label>)}</div>
          <div className="recommendation-key" id="recommendation-key"><span>0 · Não recomendaria</span><span>10 · Recomendaria com certeza</span></div>
        </fieldset>
        {comment("differentiator", "15")}
        {comment("priorities", "16")}
      </>}
      {problem && <p className="error" role="alert">{problem.message}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        {step > 0 && <button className="button secondary" type="button" disabled={status === "saving"} onClick={() => go(step - 1)}>Voltar</button>}
        <button className="button primary" type="submit" disabled={status === "saving"}>{status === "saving" ? "Enviando…" : step < blocks.length - 1 ? "Continuar" : "Enviar avaliação"}</button>
      </div>
    </form>
  </>;
}
