export function Brand({ panel = false }: { panel?: boolean }) {
  return <header className="masthead"><div className="masthead-inner">
    <img src="/logo.jpeg" alt="Grupo SegPartners" width="207" height="54" />
    <span>{panel ? "Acesso interno" : "Pesquisa para corretoras"}</span>
  </div></header>;
}
