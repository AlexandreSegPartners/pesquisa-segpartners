"use client";

import { useEffect, useState } from "react";
import { blocks, channels, improvementAreas, labelOf, prompts, ratingItems, tenure, type Submission } from "../survey";

import { fetchResults } from "./results-request";

const number = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const date = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
// Data no formato AAAA-MM-DD, no horário de Brasília, para comparar com os filtros de período.
const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });
const normalize = (text: string) => text.trim().replace(/\s+/g, " ").normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
const VALID = new Set(["0", "1", "2", "3", "4", "5"]);

/** Ignora itens que não existiam quando a resposta foi enviada. */
function stats(values: (string | undefined)[]) {
  const answered = values.filter((value): value is string => value === "N/A" || VALID.has(value ?? ""));
  const valid = answered.filter(value => value !== "N/A").map(Number);
  const total = valid.length;
  const low = valid.filter(value => value <= 2).length;
  return { total, low, na: answered.length - total, average: total ? valid.reduce((a, b) => a + b, 0) / total : null };
}

function npsOf(rows: Submission[]) {
  const values = rows.map(row => row.recommendation).filter(value => value !== "").map(Number);
  const detractors = values.filter(value => value <= 6).length;
  const promoters = values.filter(value => value >= 9).length;
  return {
    total: values.length, detractors, promoters, neutral: values.length - detractors - promoters,
    score: values.length ? Math.round((promoters - detractors) / values.length * 100) : null,
  };
}

function csvCell(value: string) {
  const safe = /^[\s﻿]*[=+\-@]|^[\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

function download(rows: Submission[]) {
  const header = ["Data de envio (horário de Brasília)", "Corretora", "Tempo de parceria", "Canais preferidos",
    ...ratingItems.map(([, label]) => label), "Recomendação de 0 a 10", "Área que mais precisa de melhorias",
    ...Object.values(prompts), "Motivos das notas de 0 a 2"];
  const entries = rows.map(row => [
    date.format(new Date(row.submittedAt)), row.brokerage, row.tenure, row.channels.join(", "),
    ...ratingItems.map(([key]) => row.ratings[key] ?? ""), row.recommendation, row.improvementArea,
    row.improvement, row.difficulty, row.training, row.differentiator, row.priorities,
    Object.entries(row.reasons).map(([key, reason]) => (labelOf[key] ?? key) + ": " + reason).join(" | "),
  ]);
  const csv = [header, ...entries].map(row => row.map(csvCell).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "pesquisa-segpartners.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Bars({ data }: { data: { label: string; count: number }[] }) {
  const max = Math.max(1, ...data.map(item => item.count));
  return <ul className="bars">{data.map(item => <li key={item.label}>
    <span>{item.label}</span><span className="track"><span style={{ width: item.count / max * 100 + "%" }} /></span><strong>{item.count}</strong>
  </li>)}</ul>;
}

export function Dashboard({ password, initialRows }: { password: string; initialRows: Submission[] }) {
  const [rows, setRows] = useState(initialRows);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("ready");
  const [revision, refresh] = useState(0);
  const [time, setTime] = useState("");
  const [channel, setChannel] = useState("");
  const [company, setCompany] = useState("");
  const [area, setArea] = useState("");
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (revision === 0) return;
    const aborter = new AbortController();
    fetchResults(password, aborter.signal)
      .then(response => { if (!response.ok) throw new Error(); return response.json() as Promise<Submission[]>; })
      .then(data => { setRows(data); setStatus("ready"); })
      .catch(() => { if (!aborter.signal.aborted) setStatus("error"); });
    return () => aborter.abort();
  }, [password, revision]);

  const filtered = rows.filter(row => {
    const day = isoDay.format(new Date(row.submittedAt));
    return (!time || row.tenure === time) && (!channel || row.channels.includes(channel))
      && normalize(row.brokerage).includes(normalize(company))
      && (!from || day >= from) && (!until || day <= until);
  });
  const group = area ? blocks.filter(block => block.title === area) : blocks;
  const items = group.flatMap(block => block.items.map(([key, label]) => ({
    key, label, section: block.title, ...stats(filtered.map(row => row.ratings[key])),
  })));
  const summary = stats(filtered.flatMap(row => group.flatMap(block => block.items.map(([key]) => row.ratings[key]))));
  const nps = npsOf(filtered);
  const byTenure = tenure.map(label => ({ label, ...npsOf(filtered.filter(row => row.tenure === label)) }));
  const priority = items.filter(item => item.low > 0).sort((a, b) => b.low / b.total - a.low / a.total || b.low - a.low || (a.average ?? 0) - (b.average ?? 0));
  const channelData = channels.map(label => ({ label, count: filtered.filter(row => row.channels.includes(label)).length }));
  const areaData = improvementAreas.map(label => ({ label, count: filtered.filter(row => row.improvementArea === label).length }));
  const areaAnswers = areaData.reduce((sum, item) => sum + item.count, 0);
  const reasons = items.map(item => ({
    ...item,
    entries: filtered.filter(row => row.reasons[item.key]).map(row => ({ brokerage: row.brokerage, submittedAt: row.submittedAt, rating: row.ratings[item.key], text: row.reasons[item.key] })),
  })).filter(item => item.entries.length);
  const term = normalize(search);
  const comments = filtered.filter(row => [row.improvement, row.difficulty, row.training, row.differentiator, row.priorities].some(Boolean) || row.improvementArea)
    .filter(row => !term || normalize([row.brokerage, row.improvementArea, row.improvement, row.difficulty, row.training, row.differentiator, row.priorities, ...Object.values(row.reasons)].join(" ")).includes(term));
  const filtersActive = !!(time || channel || company || area || from || until);

  return <>
    <div className="card filters">
      <label>Corretora<input value={company} onChange={event => setCompany(event.target.value)} placeholder="Buscar por nome" /></label>
      <label>Tempo no Grupo<select value={time} onChange={event => setTime(event.target.value)}><option value="">Todos</option>{tenure.map(value => <option key={value}>{value}</option>)}</select></label>
      <label>Canal preferido<select value={channel} onChange={event => setChannel(event.target.value)}><option value="">Todos</option>{channels.map(value => <option key={value}>{value}</option>)}</select></label>
      <label>Área avaliada<select value={area} onChange={event => setArea(event.target.value)}><option value="">Todas</option>{blocks.map(block => <option key={block.title}>{block.title}</option>)}</select></label>
      <label>Enviadas a partir de<input type="date" value={from} max={until || undefined} onChange={event => setFrom(event.target.value)} /></label>
      <label>Enviadas até<input type="date" value={until} min={from || undefined} onChange={event => setUntil(event.target.value)} /></label>
      <div className="filter-actions">
        <button className="button secondary" disabled={!filtersActive} onClick={() => { setTime(""); setChannel(""); setCompany(""); setArea(""); setFrom(""); setUntil(""); }}>Limpar filtros</button>
        <button className="button secondary" disabled={status === "loading"} onClick={() => { setStatus("loading"); refresh(value => value + 1); }}>Atualizar</button>
        <button className="button primary" disabled={status !== "ready" || !filtered.length} onClick={() => download(filtered)}>Exportar CSV</button>
      </div>
    </div>
    {status === "loading" && <p role="status">Carregando respostas…</p>}
    {status === "error" && <p className="error" role="alert">Não foi possível carregar as respostas. Use o botão Atualizar para tentar novamente.</p>}
    {status === "ready" && !filtered.length && <section className="card gate"><h2>{rows.length ? "Nenhuma resposta para estes filtros" : "Aguardando as primeiras respostas"}</h2><p>{rows.length ? "Ajuste os filtros para ampliar a consulta." : "As avaliações aparecerão aqui conforme as corretoras responderem à pesquisa."}</p></section>}
    {status === "ready" && filtered.length > 0 && <>
      <section className="metrics" aria-label="Indicadores">
        <div className="card metric"><span>Respostas recebidas</span><strong>{filtered.length}</strong></div>
        <div className="card metric"><span>Corretoras participantes</span><strong>{new Set(filtered.map(row => normalize(row.brokerage))).size}</strong></div>
        <div className="card metric"><span>Nota média</span><strong>{summary.average === null ? "—" : number.format(summary.average)} <small>/ 5</small></strong></div>
        <div className="card metric"><span>Avaliações de 0 a 2</span><strong>{summary.total ? Math.round(summary.low / summary.total * 100) + "%" : "—"}</strong></div>
        <div className="card metric"><span>Recomendação (NPS)</span><strong>{nps.score ?? "—"}</strong></div>
      </section>
      <div className="panel-grid">
        <section className="card panel-section">
          <h2>Prioridades de melhoria</h2>
          <p>Itens com maior proporção de notas de 0 a 2 entre as avaliações válidas.</p>
          {priority.length ? <ol className="ranking">{priority.slice(0, 5).map(item => <li key={item.key}><div><strong>{item.label}</strong><small>{item.low} de {item.total} avaliações válidas</small></div><strong>{Math.round(item.low / item.total * 100)}%</strong></li>)}</ol> : <p>O recorte atual não contém notas de 0 a 2.</p>}
        </section>
        <section className="card panel-section">
          <h2>Área que mais precisa de melhorias</h2>
          <p>Escolha das corretoras na pergunta 05{areaAnswers < filtered.length ? ` (${areaAnswers} de ${filtered.length} respostas; as anteriores à mudança não têm essa pergunta)` : ""}.</p>
          <Bars data={areaData} />
        </section>
        <section className="card panel-section">
          <h2>Canais preferidos</h2>
          <p>Cada corretora pode marcar mais de um canal.</p>
          <Bars data={channelData} />
        </section>
        <section className="card panel-section">
          <h2>Distribuição das notas de recomendação</h2>
          <dl className="nps-breakdown">
            <div><dt>Detratores · 0 a 6</dt><dd>{nps.detractors}</dd></div>
            <div><dt>Neutros · 7 a 8</dt><dd>{nps.neutral}</dd></div>
            <div><dt>Promotores · 9 a 10</dt><dd>{nps.promoters}</dd></div>
          </dl>
        </section>
      </div>
      <section className="card panel-section">
        <h2>Recomendação por tempo de parceria</h2>
        <div className="table-wrap"><table><thead><tr><th scope="col">Tempo no Grupo</th><th scope="col">Respostas</th><th scope="col">NPS</th><th scope="col">Detratores</th><th scope="col">Neutros</th><th scope="col">Promotores</th></tr></thead>
          <tbody>{byTenure.map(item => <tr key={item.label}><th scope="row">{item.label}</th><td>{item.total}</td><td><strong>{item.score ?? "—"}</strong></td><td>{item.detractors}</td><td>{item.neutral}</td><td>{item.promoters}</td></tr>)}</tbody>
        </table></div>
      </section>
      <section className="card panel-section">
        <h2>Avaliações por item</h2>
        <p>As médias consideram as notas de 0 a 5. As respostas N/A aparecem na última coluna.</p>
        <div className="table-wrap"><table><thead><tr><th scope="col">Item</th><th scope="col">Média / 5</th><th scope="col">Válidas</th><th scope="col">Notas de 0 a 2</th><th scope="col">N/A</th></tr></thead>
          <tbody>{items.map(item => <tr key={item.key}><th scope="row">{item.label}<small>{item.section}</small></th><td>{item.average === null ? "—" : number.format(item.average)}</td><td>{item.total}</td><td>{item.low}</td><td>{item.na}</td></tr>)}</tbody>
        </table></div>
      </section>
      <section className="card panel-section">
        <h2>Motivos das notas baixas</h2>
        <p>Explicações opcionais deixadas pelas corretoras ao dar nota de 0 a 2.</p>
        {reasons.length ? <div className="comments">{reasons.map(item => <article key={item.key}>
          <h3>{item.label} <small>{item.section} · {item.entries.length} {item.entries.length === 1 ? "motivo" : "motivos"}</small></h3>
          <ul className="reason-list">{item.entries.map((entry, index) => <li key={entry.submittedAt + index}>
            <span className="badge">Nota {entry.rating}</span> {entry.text}<small>{entry.brokerage} · {date.format(new Date(entry.submittedAt))}</small>
          </li>)}</ul>
        </article>)}</div> : <p>Nenhum motivo informado no recorte atual.</p>}
      </section>
      <section className="card panel-section">
        <div className="section-title">
          <h2>Comentários das corretoras</h2>
          <label className="comment-search"><span className="sr-only">Buscar nos comentários</span>
            <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar nos comentários" /></label>
        </div>
        {term && <p>{comments.length} de {filtered.length} respostas contêm “{search.trim()}”.</p>}
        <div className="comments">{comments.map((row, index) => <article key={row.submittedAt + index}>
          <h3>{row.brokerage}</h3><small>{date.format(new Date(row.submittedAt))} · {row.tenure}</small>
          <dl>
            {row.improvementArea && <><dt>Área que mais precisa de melhorias</dt><dd>{row.improvementArea}</dd></>}
            {row.improvement && <><dt>Melhorias sugeridas</dt><dd>{row.improvement}</dd></>}
            {row.difficulty && <><dt>Dificuldades no atendimento</dt><dd>{row.difficulty}</dd></>}
            {row.training && <><dt>Necessidades de treinamento</dt><dd>{row.training}</dd></>}
            {row.differentiator && <><dt>Principal diferencial do Grupo</dt><dd>{row.differentiator}</dd></>}
            {row.priorities && <><dt>Prioridades sugeridas</dt><dd>{row.priorities}</dd></>}
          </dl>
        </article>)}</div>
      </section>
    </>}
  </>;
}
