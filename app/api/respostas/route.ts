import { desc } from "drizzle-orm";
import { getDb } from "../../../db";
import { submissions } from "../../../db/schema";
import { hasPanelAccess, hasSurveyInvite } from "../../access";
import { normalizeStored, parseSubmission } from "../../survey";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: "Origem inválida. Abra a pesquisa pelo link de convite e tente novamente." }, { status: 403, headers });
  }
  if (!(await hasSurveyInvite(request))) {
    return Response.json({ error: "O convite não é mais válido. Use o link completo enviado pelo Grupo SegPartners." }, { status: 403, headers });
  }
  const body = await request.text();
  if (body.length > 90000) return Response.json({ error: "A resposta ficou longa demais. Encurte os comentários e tente novamente." }, { status: 413, headers });
  let parsed;
  try { parsed = parseSubmission(JSON.parse(body)); } catch { parsed = null; }
  if (!parsed) return Response.json({ error: "Algumas respostas não foram aceitas. Revise as etapas e tente novamente." }, { status: 400, headers });
  await getDb().insert(submissions).values({
    id: parsed.id, submittedAt: new Date().toISOString(), answers: JSON.stringify(parsed.answers),
  }).onConflictDoNothing();
  return Response.json({ saved: true }, { status: 201, headers });
}

export async function GET(request: Request) {
  if (!(await hasPanelAccess(request))) return Response.json({ error: "Acesso restrito." }, { status: 403, headers });
  const rows = await getDb().select().from(submissions).orderBy(desc(submissions.submittedAt));
  // Respostas de versões anteriores do formulário chegam ao painel no formato atual.
  return Response.json(rows.map(row => normalizeStored(JSON.parse(row.answers), row.submittedAt)), { headers });
}
