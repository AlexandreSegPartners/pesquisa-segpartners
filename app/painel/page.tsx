import { Brand } from "../brand";
import { PanelAccess } from "./panel-access";

export const metadata = { title: "Resultados da pesquisa | Grupo SegPartners", robots: { index: false, follow: false } };

export default function Panel() {
  return <>
    <Brand panel />
    <main className="panel shell">
      <div className="hero"><h1>Resultados da pesquisa</h1><p>Acompanhe a experiência das corretoras e identifique onde agir primeiro.</p></div>
      <PanelAccess />
    </main>
  </>;
}
