import { Brand } from "./brand";
import { InviteSurvey } from "./invite-survey";

export default function Home() {
  return <>
    <Brand />
    <main className="survey shell">
      <div className="hero">
        <h1>Pesquisa de satisfação</h1>
        <p>Conte como tem sido a experiência da sua corretora com o Grupo SegPartners. Suas respostas vão orientar melhorias nos serviços, no atendimento e nos sistemas.</p>
        <ul className="hero-facts">
          <li>Leva cerca de 5 minutos</li>
          <li>7 etapas, com volta às anteriores antes do envio</li>
          <li>O andamento fica salvo neste navegador</li>
        </ul>
        <p className="hero-note">As respostas são usadas somente pelo Grupo SegPartners para melhorar os serviços prestados às corretoras parceiras.</p>
      </div>
      <InviteSurvey />
    </main>
  </>;
}
