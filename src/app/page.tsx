import type { Metadata } from "next";
import Link from "next/link";
import { AideChat } from "@/components/commande/AideChat";
import { Haut } from "@/components/commande/Haut";
import { accroche } from "@/components/modele/Description";
import { listerPublies, type ModeleVue } from "@/modules/modele/infrastructure/modeles";
import { FAQ } from "@/modules/prestation/domain/assistant";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "NAYORA · Sachez si votre commerce gagne de l'argent" },
  description: "Des modèles Excel et Google Sheets prêts à l'emploi pour petits commerces : ventes, stock, crédits clients, dépenses. Essayez la démo gratuite.",
};

// Photos : Unsplash (licence Unsplash, usage commercial libre). Le lien vers l'image est vérifié sur la page de chaque photo.
const U = (id: string, w: number) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&q=70&w=${w}`;
const PHOTOS = [
  { id: "1768212565426-58b089b6386d", titre: "Couture et tissus", texte: "Commandes, mesures, acomptes, retouches : sachez qui doit encore payer et ce que chaque tenue vous rapporte.", auteur: "WyteShot" },
  { id: "1756027843099-9aa45b538762", titre: "Boutique de vêtements", texte: "Tailles, couleurs, ruptures : voyez ce qui se vend, ce qui manque et ce qui dort en rayon.", auteur: "Valentino Mazzariello" },
  { id: "1594999945795-e570338fdd12", titre: "Restaurant et maquis", texte: "Plats, boissons, tables, dépenses du jour : gardez le contrôle de ce qui entre et de ce qui sort.", auteur: "Edouard Tamba" },
  { id: "1649209979970-f01d950cc5ed", titre: "Caisse et crédits clients", texte: "Notez les ventes du jour et les dettes de vos clients. Relancez-les sans avoir à tout calculer.", auteur: "FIN" },
] as const;

const PROBLEMES = [
  ["Les ventes sont dans un cahier", "À la fin du mois, impossible de dire ce qui a vraiment rapporté."],
  ["Le stock disparaît", "Vous découvrez les ruptures quand un client est déjà là."],
  ["Les dettes s'oublient", "Chaque crédit non rappelé est de l'argent qui ne revient pas."],
] as const;

const ETAPES = [
  ["1", "Choisissez votre modèle", "Regardez la démo remplie pour voir le résultat avant de payer."],
  ["2", "Écrivez le nom de votre commerce", "Il est inscrit dans votre fichier."],
  ["3", "Payez par Mobile Money", "Sur le site, avec FedaPay."],
  ["4", "Téléchargez et commencez", "Fichier vierge à votre nom, démo et guide d'une page."],
] as const;

const CSS = `
.acc{--or:#d6b25e;--or2:#f6dfa0;--serif:"Playfair Display",Georgia,serif}
.acc .hero{position:relative;min-height:min(86svh,760px);display:flex;align-items:flex-end;overflow:hidden;background:#0a0b10}
.acc .hero .fond{position:absolute;inset:0}
.acc .hero .fond img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;animation:fondu 24s infinite}
.acc .hero .fond img:nth-child(2){animation-delay:6s}.acc .hero .fond img:nth-child(3){animation-delay:12s}.acc .hero .fond img:nth-child(4){animation-delay:18s}
.acc .hero .fond img:first-child{opacity:1}
@keyframes fondu{0%{opacity:0;transform:scale(1.04)}6%{opacity:1}25%{opacity:1}31%{opacity:0;transform:scale(1)}100%{opacity:0}}
.acc .hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#0a0b1099 0%,#0a0b10b3 45%,#0a0b10f2 100%)}
.acc .hero .contenu{position:relative;z-index:1;width:100%;max-width:1100px;margin:0 auto;padding:clamp(60px,12vw,140px) clamp(16px,4vw,32px) 56px}
.acc .hero h1{font:700 clamp(34px,6.2vw,66px)/1.05 var(--serif);letter-spacing:-.02em;margin:10px 0 16px;max-width:15em}
.acc .hero h1 em{color:var(--or2);font-style:normal}
.acc .hero .chapo{font-size:clamp(16px,2.2vw,20px);opacity:.88;max-width:34em}
.acc .puces{display:flex;flex-wrap:wrap;gap:8px;margin-top:26px;font-size:13px}
.acc .puces span{padding:6px 14px;border:1px solid #ffffff38;border-radius:99px;background:#0a0b1066;backdrop-filter:blur(6px)}
.acc .bloc{max-width:1100px;margin:0 auto;padding:72px clamp(16px,4vw,32px) 0}
.acc .bloc h2{font:700 clamp(26px,4vw,38px)/1.15 var(--serif);margin:0 0 10px;letter-spacing:-.01em}
.acc .bloc .sous{opacity:.72;max-width:40em;margin:0}
.acc .trois{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;margin-top:28px}
.acc .pb{padding:24px;border:1px solid #ffffff1f;border-radius:16px;background:#14161f}
.acc .pb b{display:block;font:700 19px var(--serif);margin-bottom:6px}.acc .pb span{opacity:.72;font-size:15px}
.acc .pour{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:18px;margin-top:30px}
.acc .pour a{position:relative;display:flex;align-items:flex-end;min-height:340px;border-radius:20px;overflow:hidden;text-decoration:none;border:1px solid #ffffff1f;background:#14161f}
.acc .pour img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .6s}
.acc .pour a:hover img{transform:scale(1.06)}
.acc .pour a::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 25%,#0a0b10f0 100%)}
.acc .pour div{position:relative;z-index:1;padding:20px}
.acc .pour b{display:block;font:700 22px var(--serif);margin-bottom:6px}.acc .pour span{font-size:14px;opacity:.85}
.acc .modeles{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:18px;margin-top:30px}
.acc .modeles a{display:flex;flex-direction:column;gap:10px;padding:16px;border:1px solid #ffffff1f;border-radius:18px;background:#14161f;text-decoration:none;transition:transform .2s,border-color .2s}
.acc .modeles a:hover{transform:translateY(-4px);border-color:var(--or)}
.acc .modeles img{width:100%;aspect-ratio:16/10;object-fit:cover;object-position:top left;border-radius:10px;background:#fff}
.acc .modeles b{font:700 20px var(--serif)}.acc .modeles span{font-size:14px;opacity:.72}
.acc .etapes{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;margin-top:28px;counter-reset:e}
.acc .etapes div{padding:22px;border-top:2px solid var(--or);background:#ffffff08;border-radius:0 0 14px 14px}
.acc .etapes i{font:700 30px var(--serif);color:var(--or);font-style:normal}.acc .etapes b{display:block;margin:4px 0}.acc .etapes span{font-size:14px;opacity:.72}
.acc .final{margin:80px auto 0;max-width:1100px;padding:0 clamp(16px,4vw,32px)}
.acc .final div{padding:clamp(28px,5vw,56px);border-radius:24px;background:linear-gradient(135deg,#1c1710,#14161f);border:1px solid #d6b25e55;text-align:center}
.acc .final h2{font:700 clamp(26px,4vw,38px)/1.15 var(--serif);margin:0 0 10px}
.acc .pied{max-width:1100px;margin:56px auto 0;padding:24px clamp(16px,4vw,32px) 0;border-top:1px solid #ffffff14;font-size:12px;opacity:.55}
.acc .pied a{text-decoration:underline}
.acc .voeux{position:relative;overflow:hidden;text-align:center;padding:14px 48px;background:linear-gradient(110deg,#2a1d12,#3a2616,#2a1d12);border-bottom:1px solid #d6b25e55;font-size:15px}
.acc .voeux b{font:700 18px var(--serif);color:var(--or2);display:block}
.acc .voeux span{opacity:.85}
.acc .voeux i{position:absolute;top:-24px;font-style:normal;font-size:18px;opacity:.85;animation:petale 7s linear infinite}
.acc .voeux i:nth-child(1){left:6%;animation-delay:0s}.acc .voeux i:nth-child(2){left:20%;animation-delay:2.2s;font-size:14px}.acc .voeux i:nth-child(3){left:36%;animation-delay:4.4s}.acc .voeux i:nth-child(4){left:58%;animation-delay:1.1s;font-size:14px}.acc .voeux i:nth-child(5){left:74%;animation-delay:3.3s}.acc .voeux i:nth-child(6){left:90%;animation-delay:5.5s;font-size:14px}
@keyframes petale{0%{transform:translateY(0) rotate(0);opacity:0}15%{opacity:.9}100%{transform:translateY(90px) rotate(200deg);opacity:0}}
@media(prefers-reduced-motion:reduce){.acc .voeux i{animation:none;top:8px}}
@media(prefers-reduced-motion:reduce){.acc .hero .fond img{animation:none}.acc .hero .fond img:not(:first-child){display:none}}
`;

// Bandeau de vœux : affiché jusqu'au 10 janvier 2027 inclus, puis disparaît seul.
const voeuxActifs = () => Date.now() < Date.UTC(2027, 0, 11);

export default async function HomePage() {
  let modeles: ModeleVue[] = [];
  try {
    modeles = await listerPublies();
  } catch (error) {
    console.error("[accueil] catalogue indisponible", error);
  }
  return (
    <main className="cmd acc" style={{ padding: 0 }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <Haut />

      {voeuxActifs() ? (
        <div className="voeux" role="note">
          <i aria-hidden="true">🌸</i><i aria-hidden="true">🌺</i><i aria-hidden="true">🌼</i><i aria-hidden="true">🌸</i><i aria-hidden="true">🌺</i><i aria-hidden="true">🌼</i>
          <b>Bonne et heureuse année 2027 !</b>
          <span>Toute l&apos;équipe NAYORA vous souhaite une année de ventes et de chiffres clairs.</span>
        </div>
      ) : null}

      <section className="hero">
        <div className="fond" aria-hidden="true">
          {PHOTOS.map((p, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p.id} src={U(p.id, 1600)} alt="" loading={i === 0 ? "eager" : "lazy"} />
          ))}
        </div>
        <div className="contenu">
          <p className="sur">NAYORA · Modèles pour petits commerces</p>
          <h1>Sachez en 2 minutes par jour si votre commerce <em>gagne de l&apos;argent.</em></h1>
          <p className="chapo">Des fichiers Excel et Google Sheets déjà prêts : vous notez vos ventes une fois, tout se calcule et se dessine tout seul. Essayez d&apos;abord la démo, gratuitement.</p>
          <div className="actions">
            <Link href="/modeles" className="btn">Voir les modèles</Link>
            <Link href="/modeles" className="btn fantome">Essayer une démo gratuite</Link>
          </div>
          <div className="puces">
            <span>Excel et Google Sheets</span>
            <span>Paiement Mobile Money</span>
            <span>Fichier à votre nom</span>
            <span>Démo avant de payer</span>
          </div>
        </div>
      </section>

      <section className="bloc">
        <p className="sur">Le problème</p>
        <h2>Vous vendez toute la journée. Mais combien vous reste-t-il ?</h2>
        <div className="trois">
          {PROBLEMES.map(([t, d]) => (<div key={t} className="pb"><b>{t}</b><span>{d}</span></div>))}
        </div>
      </section>

      <section className="bloc">
        <p className="sur">Pour qui</p>
        <h2>Un modèle pensé pour votre métier</h2>
        <p className="sous">Pas un tableau générique : chaque modèle a ses propres feuilles, selon ce que vous vendez.</p>
        <div className="pour">
          {PHOTOS.map((p) => (
            <Link key={p.id} href="/modeles">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={U(p.id, 800)} alt={p.titre} loading="lazy" />
              <div><b>{p.titre}</b><span>{p.texte}</span></div>
            </Link>
          ))}
        </div>
      </section>

      {modeles.length > 0 ? (
        <section className="bloc">
          <p className="sur">Les modèles disponibles</p>
          <h2>Regardez le résultat avant de payer</h2>
          <div className="modeles">
            {modeles.map((m) => (
              <Link key={m.id} href={`/modeles?m=${m.id}`}>
                {m.apercus[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/modeles/apercu/${m.apercus[0].id}`} alt={`Aperçu de ${m.titre}`} loading="lazy" />
                ) : null}
                <b>{m.titre}</b>
                <span>{accroche(m.description)}</span>
                <span className="prix">{m.prixFcfa.toLocaleString("fr-FR")} FCFA</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="bloc">
        <p className="sur">Comment ça marche</p>
        <h2>De l&apos;achat à votre premier chiffre, en quelques minutes</h2>
        <div className="etapes">
          {ETAPES.map(([n, t, d]) => (<div key={n}><i>{n}</i><b>{t}</b><span>{d}</span></div>))}
        </div>
      </section>

      <section className="bloc">
        <p className="sur">Questions fréquentes</p>
        <h2>Vous hésitez ? Posez votre question.</h2>
        <AideChat faq={FAQ.map((f) => ({ question: f.question, reponse: f.reponse }))} />
      </section>

      <section className="final">
        <div>
          <h2>Arrêtez de deviner. Regardez vos chiffres.</h2>
          <p className="chapo" style={{ margin: "0 auto 22px" }}>Ouvrez une démo, voyez à quoi ressemble votre commerce quand tout est clair.</p>
          <Link href="/modeles" className="btn">Voir les modèles</Link>
        </div>
      </section>

      <footer className="pied">
        <p>NAYORA. Photos : {PHOTOS.map((p, i) => (<span key={p.id}>{i > 0 ? ", " : ""}{p.auteur}</span>))} sur <a href="https://unsplash.com" target="_blank" rel="noopener noreferrer">Unsplash</a>.</p>
      </footer>
    </main>
  );
}
