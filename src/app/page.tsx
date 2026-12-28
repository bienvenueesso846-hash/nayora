import Link from "next/link";
import { AideChat } from "@/components/commande/AideChat";
import { Haut } from "@/components/commande/Haut";
import { FAQ } from "@/modules/prestation/domain/assistant";

export default function HomePage() {
  return (
    <main className="cmd">
      <Haut />
      <div className="corps" style={{ maxWidth: 1000 }}>
        <p className="sur">NAYORA</p>
        <h1>Sachez en 2 minutes par jour si vous gagnez de l&apos;argent</h1>
        <p className="chapo">Des modèles Excel et Google Sheets prêts à l&apos;emploi : ventes, stock, achats, clients, dépenses. Vous notez une fois, tout se calcule et se dessine tout seul.</p>
        <div className="actions"><Link href="/modeles" className="btn">Voir les modèles</Link></div>

        <h2>Questions fréquentes</h2>
        <AideChat faq={FAQ.map((f) => ({ question: f.question, reponse: f.reponse }))} />
      </div>
    </main>
  );
}
