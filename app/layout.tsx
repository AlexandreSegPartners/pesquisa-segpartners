import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pesquisa de satisfação | Grupo SegPartners",
  description: "Pesquisa para corretoras parceiras do Grupo SegPartners.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
