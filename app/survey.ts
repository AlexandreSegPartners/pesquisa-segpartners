export const tenure = ["Até 6 meses", "De 6 a 12 meses", "De 1 a 3 anos", "Mais de 3 anos"];
export const channels = ["WhatsApp", "E-mail", "Telefone", "Connect", "Site", "Redes sociais"];
export const scale = ["0", "1", "2", "3", "4", "5", "N/A"];
export const recommendationScale = Array.from({ length: 11 }, (_, index) => String(index));
export const scaleLabels = ["Muito insatisfeito", "Insatisfeito", "Pouco satisfeito", "Regular", "Satisfeito", "Muito satisfeito", "Não utilizo / Não se aplica"];
export const blocks = [
  { title: "Perfil e implantação", question: "Como você avalia o processo comercial e a implantação?", items: [["implantacao", "Processo comercial e implantação"]] },
  { title: "Serviços e processos operacionais", question: "Como você avalia os seguintes serviços e processos operacionais?", items: [["emissao", "Emissão"], ["sinistros", "Sinistros"], ["cobranca", "Cobrança"], ["conciliacao", "Conciliação"], ["frotas", "Frotas"], ["endossos", "Endossos"]] },
  { title: "Atendimento e canais de comunicação", question: "Como você avalia os seguintes aspectos do nosso atendimento?", items: [["contato", "Facilidade de contato"], ["responsaveis", "Identificação dos responsáveis"], ["retorno", "Agilidade no primeiro retorno"], ["clareza", "Clareza das respostas"], ["resolucao", "Resolução das solicitações"], ["andamento", "Comunicação sobre o andamento das demandas"]] },
  { title: "Sistemas e tecnologia", question: "Como você avalia os sistemas e serviços tecnológicos disponibilizados pelo Grupo?", items: [["quiver", "Quiver"], ["connect", "Connect"], ["suporte", "Suporte de Sistemas / Help Desk"], ["meuseg", "Aplicativo MeuSeg"]] },
  { title: "Comercial, seguradoras e financeiro", question: "Como você avalia os seguintes serviços?", items: [["comercial", "Suporte da equipe comercial"], ["acesso-seguradoras", "Acesso às seguradoras parceiras"], ["relacionamento-seguradoras", "Relacionamento com seguradoras"], ["campanhas", "Divulgação de campanhas, produtos e oportunidades"], ["faturas", "Modelo de faturas e relatórios"]] },
  { title: "Comunicação, eventos e capacitação", question: "Como você avalia as iniciativas de comunicação, relacionamento e capacitação do Grupo?", items: [["comunicados", "Clareza e frequência dos comunicados"], ["eventos", "Encontros Impulso e demais eventos"], ["lives", "Treinamentos e lives"], ["conteudos", "Conteúdos de capacitação"]] },
  { title: "Experiência geral e oportunidades de melhoria", question: "Considerando sua experiência com o Grupo SegPartners, como você avalia os seguintes aspectos?", items: [["satisfacao-geral", "Satisfação geral com o Grupo"], ["expectativas", "Atendimento às expectativas da corretora"], ["crescimento", "Contribuição para o crescimento do negócio"]] },
];
/** Alternativas da pergunta 05: as áreas avaliadas na etapa 2, mais a opção de nenhuma. */
export const NO_AREA = "Nenhuma no momento";
export const improvementAreas = [...blocks[1].items.map(([, label]) => label), NO_AREA];
export const prompts = {
  improvement: "Quais melhorias você sugere para essa área?",
  difficulty: "Quais dificuldades você encontra no atendimento e no contato com as áreas responsáveis?",
  training: "Sobre quais sistemas ou ferramentas sua equipe necessita de mais orientações ou treinamentos?",
  differentiator: "Qual é o principal diferencial do Grupo SegPartners na sua opinião?",
  priorities: "Quais melhorias, novos serviços, treinamentos ou soluções você gostaria que o Grupo priorizasse?",
};
export const ratingItems = blocks.flatMap(block => block.items);
export const labelOf = Object.fromEntries(ratingItems) as Record<string, string>;

/** Notas de 0 a 2 abrem o campo opcional "O que motivou essa nota?". */
export const isLow = (value: string | undefined) => value !== undefined && value !== "N/A" && value !== "" && Number(value) <= 2;
export const MAX_COMMENT = 2000;
export const MAX_REASON = 500;

export type Answers = {
  brokerage: string; tenure: string; channels: string[];
  ratings: Record<string, string>; reasons: Record<string, string>;
  improvementArea: string; recommendation: string;
} & Record<keyof typeof prompts, string>;

/**
 * Formato entregue ao painel. Respostas antigas podem não ter itens incluídos
 * depois, por isso ratings pode vir incompleto e improvementArea vazio.
 */
export type Submission = Omit<Answers, "ratings"> & {
  ratings: Partial<Record<string, string>>;
  submittedAt: string;
};

/** Converte respostas gravadas em qualquer versão do formulário para o formato atual. */
export function normalizeStored(raw: Record<string, unknown>, submittedAt: string): Submission {
  const text = (key: string) => typeof raw[key] === "string" ? raw[key] as string : "";
  const record = (key: string) => {
    const value = raw[key];
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, item]) => typeof item === "string")) as Record<string, string>;
  };
  // Versão anterior: um único canal em "channel".
  const list = Array.isArray(raw.channels) ? raw.channels.filter((item): item is string => typeof item === "string")
    : text("channel") ? [text("channel")] : [];
  return {
    brokerage: text("brokerage"), tenure: text("tenure"), channels: list,
    ratings: record("ratings"), reasons: record("reasons"),
    improvementArea: text("improvementArea"), recommendation: text("recommendation"),
    improvement: text("improvement"), difficulty: text("difficulty"), training: text("training"),
    differentiator: text("differentiator"), priorities: text("priorities"),
    submittedAt,
  };
}

export function parseSubmission(input: unknown) {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const id = raw.id;
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const read = (key: string) => typeof raw[key] === "string" ? (raw[key] as string).trim() : "";
  const brokerage = read("brokerage");
  const comments = {
    improvement: read("improvement"), difficulty: read("difficulty"), training: read("training"),
    differentiator: read("differentiator"), priorities: read("priorities"),
  };
  if (!brokerage || brokerage.length > 150 || Object.values(comments).some(value => value.length > MAX_COMMENT)) return null;
  const time = read("tenure");
  const recommendation = read("recommendation");
  const improvementArea = read("improvementArea");
  if (!tenure.includes(time) || !recommendationScale.includes(recommendation) || !improvementAreas.includes(improvementArea)) return null;
  if (!Array.isArray(raw.channels) || !raw.channels.length) return null;
  const chosen = channels.filter(channel => (raw.channels as unknown[]).includes(channel));
  if (chosen.length !== raw.channels.length) return null;
  if (!raw.ratings || typeof raw.ratings !== "object") return null;
  const ratings: Record<string, string> = {};
  const source = raw.ratings as Record<string, unknown>;
  for (const [key] of ratingItems) {
    const rating = source[key];
    if (typeof rating !== "string" || !scale.includes(rating)) return null;
    ratings[key] = rating;
  }
  // Motivos são opcionais e só valem para notas de 0 a 2.
  const reasons: Record<string, string> = {};
  if (raw.reasons !== undefined) {
    if (!raw.reasons || typeof raw.reasons !== "object" || Array.isArray(raw.reasons)) return null;
    const given = raw.reasons as Record<string, unknown>;
    for (const [key] of ratingItems) {
      const reason = typeof given[key] === "string" ? (given[key] as string).trim() : "";
      if (reason.length > MAX_REASON) return null;
      if (reason && isLow(ratings[key])) reasons[key] = reason;
    }
  }
  return {
    id,
    answers: { brokerage, tenure: time, channels: chosen, ratings, reasons, improvementArea, recommendation, ...comments } satisfies Answers,
  };
}
