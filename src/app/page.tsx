import { Reveal } from "@/components/landing/Reveal";
import { Showcase } from "@/components/landing/Showcase";

/**
 * Page d'accueil — une seule page, longue, qui démontre au lieu de décrire.
 *
 * Règle de conception : aucune section ne raconte ce que le produit ferait ;
 * chaque section montre un document réel. Le visiteur doit pouvoir juger en
 * trois secondes, sans créer de compte et sans lire un argumentaire.
 */

const portrait = [
  { slug: "magazine", type: "Magazine", metier: "Maison Truffaut", alt: "Couverture de magazine ivoire et or" },
  { slug: "catalogue", type: "Catalogue", metier: "Boutique", alt: "Couverture de catalogue produits" },
  { slug: "carte", type: "Menu", metier: "Restaurant", alt: "Couverture de carte de restaurant" },
  { slug: "flyer", type: "Flyer", metier: "Immobilier", alt: "Flyer immobilier avec visuel et prix" },
  { slug: "affiche", type: "Affiche", metier: "Événement", alt: "Affiche sombre avec grand titre" },
  { slug: "rapport", type: "Rapport", metier: "Association", alt: "Rapport avec indicateurs et graphique" },
];

const large = [
  { slug: "carrousel", type: "Carrousel", metier: "Beauté", alt: "Carrousel de vignettes empilées" },
  { slug: "pagevente", type: "Page de vente", metier: "Boutique", alt: "Page de vente mobile avec bouton" },
  { slug: "brochure", type: "Brochure", metier: "Agence", alt: "Brochure en trois volets" },
  { slug: "bord", type: "Tableau de bord", metier: "Commerce", alt: "Tableau de bord de ventes" },
];

const livrables = [
  ["Flyer", "Offre, lieu, contact. Format A5 ou A4, prêt à imprimer."],
  ["Affiche", "A3 ou A2. Titre lisible à trois mètres, date et lieu nets."],
  ["Page de vente", "Bouton fonctionnel, formulaire, lien vers votre site, photos produit."],
  ["Carrousel", "Six à dix vignettes 4:5, en PNG, en PDF, version animée."],
  ["Magazine", "Huit à vingt pages : sommaire paginé, colonnes, citations, chiffres."],
  ["Catalogue", "Grille régulière, référence et prix alignés, fiche produit."],
  ["Brochure", "Trois volets, contenu découpé par service, ton de votre métier."],
  ["Menu", "Services numérotés, prix sur une seule colonne, mentions en pied."],
  ["Rapport", "Texte long découpé, tableaux, graphiques tirés de vos chiffres."],
  ["Tableau de bord", "Lien partageable : ventes, commandes, panier moyen."],
];

const planPro = [
  "2 créations incluses",
  "Flyer, affiche, menu, page de vente simple",
  "Magazine ou catalogue jusqu'à 8 pages",
  "Carrousel en PNG",
  "Texte jusqu'à 8 000 mots transformé en document",
  "Export PDF et PNG",
];

const planBusiness = [
  "5 créations incluses",
  "Magazine et catalogue jusqu'à 20 pages",
  "Carrousel en PNG, en PDF et version animée",
  "Lien de lecture + QR code",
  "Word éditable",
  "Tableau de bord de vente",
  "Brochure sur mesure par activité",
  "Texte jusqu'à 24 000 mots, tableaux et graphiques",
];

const etapes = [
  ["01", "Vous décrivez", "Le métier, le message, les chiffres. Vous joignez vos photos."],
  ["02", "Le moteur compose", "Mise en page calculée, texte ajusté, contrôle typographique automatique."],
  ["03", "Vous voyez l'aperçu", "La première page en clair, le reste filigrané. Rien à payer pour regarder."],
  ["04", "Vous payez, c'est à vous", "Mobile money. Déblocage immédiat, PDF, lien et QR."],
];

const metiers = [
  "Restaurant", "Boutique", "Immobilier", "École", "Association", "Agence",
];

const objections = [
  [
    "Et si le résultat ne me plaît pas ?",
    "Vous le voyez avant de payer. Si le document débloqué ne correspond pas à l'aperçu, il est refait sans frais.",
  ],
  [
    "Je n'ai pas de carte bancaire.",
    "Orange Money, MTN, Moov et Wave. Le paiement se confirme sur votre téléphone, sans carte.",
  ],
  [
    "Est-ce que je peux modifier après ?",
    "Oui. Les retouches du même document sont libres pendant trente jours. Une nouvelle structure compte comme une nouvelle création.",
  ],
  [
    "Ça ressemble à Canva ?",
    "Non. Vous ne choisissez pas un modèle : vous décrivez un contenu, le moteur compose. Deux clients n'obtiennent jamais la même page.",
  ],
];

export default function HomePage() {
  return (
    <main className="nayora">
      <style>{`
        .nayora {
          --paper: #FCFAF6; --ink: #0C0E13; --accent: #C6A15B; --muted: #6B665C;
          --line: #E2DDD1; --soft: #F4F0E7;
          --serif: Georgia, "Times New Roman", serif;
          --sans: Inter, "Helvetica Neue", Arial, sans-serif;
          --mono: "Courier New", monospace;
          background: var(--paper); color: var(--ink);
          font-family: var(--sans); -webkit-font-smoothing: antialiased;
        }
        .nayora * { box-sizing: border-box; }
        .wrap { width: 100%; max-width: 1180px; margin: 0 auto; padding: 0 20px; }
        .kicker { font-family: var(--mono); font-size: 11px; letter-spacing: 2.6px; text-transform: uppercase; color: var(--muted); }
        .gold { color: var(--accent); }
        .btn { display: inline-flex; align-items: center; justify-content: center; gap: 10px;
          padding: 16px 26px; border-radius: 2px; font-size: 15px; text-decoration: none; line-height: 1; }
        .btn-primary { background: var(--accent); color: var(--ink); font-weight: 600; }
        .btn-dark { background: var(--ink); color: var(--paper); }
        .btn-ghost { border: 1px solid rgba(251,248,241,.35); color: #FBF8F1; }
        .serif { font-family: var(--serif); font-weight: 700; letter-spacing: -1.5px; line-height: 1.02; }

        /* ANIMATIONS */
        .reveal { opacity: 0; transform: translateY(22px);
          transition: opacity .7s cubic-bezier(.22,.61,.36,1), transform .7s cubic-bezier(.22,.61,.36,1); }
        .reveal.is-in { opacity: 1; transform: none; }

        .hero-doc { display: flex; gap: 22px; align-items: flex-end; margin-top: 40px; }
        .hero-doc .sheet { position: relative; width: min(62%, 330px); overflow: hidden;
          box-shadow: 0 34px 90px rgba(0,0,0,.6); }
        .hero-doc .sheet img { display: block; width: 100%; height: auto;
          animation: sheetIn 1.5s .15s cubic-bezier(.22,.61,.36,1) both; }
        .hero-doc .sheet::after { content: ""; position: absolute; inset: 0;
          background: linear-gradient(180deg, rgba(12,14,19,.95), rgba(12,14,19,0) 45%);
          animation: veil 2.1s .2s ease-out both; }
        .hero-doc .aside { display: flex; flex-direction: column; gap: 10px; padding-bottom: 6px; }
        .hero-doc .aside .bar { height: 2px; width: 84px; background: var(--accent);
          transform-origin: left; animation: draw 1.1s .75s cubic-bezier(.22,.61,.36,1) both; }
        .hero-doc .aside .note { font-size: 13px; line-height: 1.7; color: #8C877C; max-width: 22ch; }
        .hero-doc .aside .note b { color: #E8E2D6; font-weight: 400; }
        @keyframes sheetIn { from { opacity: 0; transform: scale(1.14) translateY(20px); }
          to { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes veil { from { opacity: 1; } to { opacity: 0; } }
        @keyframes draw { from { transform: scaleX(0); } to { transform: scaleX(1); } }

        .vitrine { display: grid; gap: 26px; grid-template-columns: 1fr; align-items: center; margin-top: 42px; }
        .vitrine-scene { position: relative; height: clamp(330px, 64vw, 540px); }
        .vitrine-card { position: absolute; inset: 0; margin: 0; display: flex; align-items: center;
          justify-content: center; will-change: transform, opacity;
          transition: transform .8s cubic-bezier(.22,.61,.36,1), opacity .8s, filter .8s; }
        .vitrine-card img { max-height: 100%; max-width: 100%; width: auto; object-fit: contain;
          box-shadow: 0 26px 70px rgba(12,14,19,.3); background: var(--paper); }
        .vitrine-card.is-active { opacity: 1; transform: translateX(0) scale(1) rotate(0deg); z-index: 3; }
        .vitrine-card.is-next { opacity: .5; transform: translateX(15%) scale(.9) rotate(3deg); z-index: 2; }
        .vitrine-card.is-prev { opacity: .5; transform: translateX(-15%) scale(.9) rotate(-3deg); z-index: 2; }
        .vitrine-card.is-hidden { opacity: 0; transform: scale(.86); z-index: 1; }
        .vitrine-metier { font-family: var(--serif); font-size: 22px; letter-spacing: -.5px; margin-top: 4px; }
        .vitrine-fait { font-size: 14px; color: var(--muted); line-height: 1.6; margin-top: 6px; max-width: 34ch; }
        .vitrine-dots { display: flex; gap: 8px; margin-top: 18px; }
        .vitrine-dots button { width: 34px; height: 3px; border: 0; background: var(--line); cursor: pointer; padding: 0; }
        .vitrine-dots button.on { background: var(--accent); }

        /* HERO */
        .hero { position: relative; background: var(--ink); color: #FBF8F1; overflow: hidden;
          padding: 74px 0 88px; }
        .hero .spine { position: absolute; right: 0; top: 0; width: 26px; height: 100%; background: var(--accent); }
        .hero h1 { font-family: var(--serif); font-size: clamp(38px, 7vw, 74px); line-height: .99;
          letter-spacing: -2.2px; font-weight: 700; margin: 20px 0 0; max-width: 17ch; }
        .hero-grid { display: grid; gap: 34px; grid-template-columns: 1fr; align-items: center; }
        .hero p.deck { font-family: var(--serif); font-size: clamp(17px, 2.4vw, 23px); line-height: 1.5;
          color: #B9B2A4; margin-top: 22px; max-width: 46ch; }
        .hero .cta { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 34px; }
        .hero .preuve { margin-top: 56px; display: flex; gap: 26px; align-items: flex-end; }
        .hero .preuve img { width: 46%; max-width: 300px; border-radius: 2px; box-shadow: 0 30px 70px rgba(0,0,0,.5); }
        .hero .preuve .note { font-size: 13px; line-height: 1.7; color: #8C877C; max-width: 24ch; padding-bottom: 8px; }

        /* bandeau de faits */
        .faits { background: var(--soft); border-bottom: 1px solid var(--line); }
        .faits .wrap { display: grid; gap: 22px; grid-template-columns: 1fr; padding: 30px 20px; }
        .fait b { display: block; font-family: var(--serif); font-size: 21px; letter-spacing: -.4px; }
        .fait span { font-size: 14px; color: var(--muted); line-height: 1.6; }

        /* sections */
        section.bloc { padding: 84px 0; }
        section.bloc.alt { background: #F7F3EA; }
        .titre { font-family: var(--serif); font-size: clamp(30px, 5vw, 46px); line-height: 1.06;
          letter-spacing: -1.2px; font-weight: 700; margin: 16px 0 0; max-width: 20ch; }
        .sous { font-family: var(--serif); font-size: clamp(16px, 2.1vw, 20px); line-height: 1.6;
          color: var(--muted); margin-top: 16px; max-width: 52ch; }

        /* duo */
        .duo { display: grid; gap: 26px; grid-template-columns: 1fr; margin-top: 40px; }
        .duo figure { margin: 0; }
        .duo img { width: 100%; display: block; border: 1px solid var(--line); background: var(--paper); }
        .duo figcaption { margin-top: 12px; font-size: 13px; color: var(--muted); line-height: 1.6; }
        .duo figcaption b { display: block; font-family: var(--serif); font-size: 17px; color: var(--ink); letter-spacing: -.2px; }

        /* mur */
        .mur { display: grid; gap: 18px; grid-template-columns: repeat(2, minmax(0,1fr)); margin-top: 40px; }
        .carte { margin: 0; }
        .carte-link { text-decoration: none; color: inherit; display: block; transition: transform .45s cubic-bezier(.22,.61,.36,1); }
        .carte-link:hover { transform: translateY(-4px); }
        .carte-link:hover .cadre { border-color: var(--accent); box-shadow: 0 18px 40px rgba(12,14,19,.12); }
        .carte .cadre { transition: border-color .35s, box-shadow .35s; }
        .carte .cadre { position: relative; background: var(--paper); border: 1px solid var(--line);
          overflow: hidden; display: flex; align-items: center; justify-content: center; }
        .carte.portrait .cadre { aspect-ratio: 3 / 4; padding: 10px; }
        .carte.large .cadre { aspect-ratio: 4 / 3; padding: 10px; }
        .carte img { max-width: 100%; max-height: 100%; display: block; box-shadow: 0 10px 26px rgba(12,14,19,.10); }
        .carte .legende { margin-top: 10px; }
        .carte .legende b { display: block; font-family: var(--serif); font-size: 16px; letter-spacing: -.2px; }
        .carte .legende span { font-family: var(--mono); font-size: 10px; letter-spacing: 1.8px;
          text-transform: uppercase; color: var(--muted); }

        /* livrables */
        .liste { margin-top: 36px; border-top: 1px solid var(--line); }
        .liste div { display: grid; grid-template-columns: 1fr; gap: 4px; padding: 16px 0; border-bottom: 1px solid var(--line); }
        .liste b { font-family: var(--serif); font-size: 19px; letter-spacing: -.3px; }
        .liste span { font-size: 14px; color: var(--muted); line-height: 1.6; }

        /* plans */
        .plans { display: grid; gap: 22px; grid-template-columns: 1fr; margin-top: 40px; }
        .plan { border: 1px solid var(--line); background: #fff; padding: 28px 24px; display: flex; flex-direction: column; }
        .plan.mis { border-color: var(--ink); box-shadow: 0 20px 50px rgba(12,14,19,.10); }
        .plan .prix { font-family: var(--serif); font-size: 46px; letter-spacing: -1.5px; margin: 10px 0 2px; }
        .plan .prix small { font-family: var(--mono); font-size: 11px; letter-spacing: 1.6px; color: var(--muted); }
        .plan ul { list-style: none; padding: 0; margin: 20px 0 0; }
        .plan li { font-size: 14px; line-height: 1.5; padding: 9px 0; border-top: 1px solid #F1EDE4; color: #333; }
        .plan .btn { margin-top: 24px; }

        /* étapes */
        .etapes { display: grid; gap: 20px; grid-template-columns: 1fr; margin-top: 36px; }
        .etape { border-top: 2px solid var(--accent); padding-top: 14px; }
        .etape b { font-family: var(--mono); font-size: 11px; letter-spacing: 2px; color: var(--accent); }
        .etape h3 { font-family: var(--serif); font-size: 20px; margin: 8px 0 6px; letter-spacing: -.3px; }
        .etape p { font-size: 14px; color: var(--muted); line-height: 1.6; }

        /* métiers */
        .chips { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 28px; }
        .chip { font-family: var(--mono); font-size: 11px; letter-spacing: 2px; text-transform: uppercase;
          border: 1px solid var(--line); padding: 10px 14px; color: var(--muted); }

        /* objections */
        .faq { margin-top: 32px; border-top: 1px solid var(--line); }
        .faq details { border-bottom: 1px solid var(--line); padding: 18px 0; }
        .faq summary { cursor: pointer; font-family: var(--serif); font-size: 18px; letter-spacing: -.3px; }
        .faq p { font-size: 14px; color: var(--muted); line-height: 1.65; margin-top: 10px; }

        /* pied */
        footer { background: var(--ink); color: #8C877C; padding: 46px 0 110px; }
        footer .wrap { display: flex; flex-direction: column; gap: 8px; }
        footer b { color: #FBF8F1; font-family: var(--serif); font-size: 20px; letter-spacing: -.3px; }
        footer a { color: var(--accent); text-decoration: none; }
        footer small { font-size: 12px; line-height: 1.7; }

        /* barre mobile */
        .dock { position: fixed; left: 0; right: 0; bottom: 0; z-index: 40; display: flex; gap: 10px;
          padding: 12px 16px; background: rgba(12,14,19,.96); border-top: 1px solid rgba(251,248,241,.12); }
        .dock .btn { flex: 1; padding: 14px 10px; font-size: 14px; }

        @media (min-width: 760px) {
          .faits .wrap { grid-template-columns: repeat(3, 1fr); padding: 34px 20px; }
          .duo { grid-template-columns: 1fr 1fr; gap: 34px; }
          .mur { grid-template-columns: repeat(3, minmax(0,1fr)); gap: 22px; }
          .liste div { grid-template-columns: 220px 1fr; gap: 24px; align-items: baseline; }
          .plans { grid-template-columns: 1fr 1fr; gap: 26px; }
          .etapes { grid-template-columns: repeat(4, 1fr); }
          .dock { display: none; }
          footer { padding-bottom: 46px; }
          .hero { padding: 96px 0 104px; }
        }
        @media (min-width: 900px) {
          .hero-grid { grid-template-columns: 1.06fr .94fr; gap: 44px; }
          .hero-doc { margin-top: 0; justify-content: flex-end; }
          .hero-doc .sheet { width: min(80%, 380px); }
          .hero-doc .aside { display: none; }
        }

        @media (min-width: 1080px) {
          .mur { grid-template-columns: repeat(4, minmax(0,1fr)); }
          .hero .preuve img { width: 300px; }
        }
      `}</style>

      {/* 1 — ACCROCHE */}
      <header className="hero">
        <div className="spine" />
        <div className="wrap">
          <div className="hero-grid">
            <div>
              <p className="kicker" style={{ color: "#8C877C" }}>
                Documents professionnels · Afrique de l&apos;Ouest
              </p>
              <h1>Votre catalogue prêt ce soir. Pas dans deux semaines.</h1>
              <p className="deck">
                Vous décrivez. Le moteur compose. Vous recevez un flyer, un magazine, un catalogue ou une
                page de vente au niveau d&apos;un studio — sans savoir utiliser un logiciel de design.
              </p>
              <div className="cta">
                <a className="btn btn-primary" href="#plans">
                  Créer mon document
                </a>
                <a className="btn btn-ghost" href="#preuves">
                  Voir un document
                </a>
              </div>
            </div>
            <div className="hero-doc">
            <div className="sheet">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/preuves/magazine-720.webp" alt="Couverture du magazine Maison Truffaut" width={720} height={1018} />
            </div>
            <div className="aside">
              <div className="bar" />
              <p className="note">
                <b>Document réel.</b> Composé par le moteur, contrôlé page par page.
              </p>
            </div>
            </div>
          </div>
        </div>
      </header>

      {/* bandeau de faits */}
      <div className="faits">
        <div className="wrap">
          <div className="fait">
            <b>Aucun texte coupé</b>
            <span>Le contrôle typographique refuse une page fautive avant qu&apos;elle vous soit livrée.</span>
          </div>
          <div className="fait">
            <b>Sommaire paginé pour de vrai</b>
            <span>Les numéros renvoient aux pages réelles, même après l&apos;ajout d&apos;un chapitre.</span>
          </div>
          <div className="fait">
            <b>Prêt à imprimer</b>
            <span>PDF A4 300 dpi. Lien de lecture et QR code à partir du pack Business.</span>
          </div>
        </div>
      </div>

      {/* 2 — DEUX CLIENTS, DEUX RÉSULTATS */}
      <section className="bloc">
        <div className="wrap">
          <p className="kicker gold">Même moteur, deux métiers</p>
          <h2 className="titre">Deux clients. Aucune ressemblance.</h2>
          <p className="sous">
            Le contenu décide de la structure : le nombre de plats, de produits, de chiffres, de photos.
            Deux entreprises n&apos;obtiennent donc jamais la même page.
          </p>
          <div className="duo">
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/preuves/carte-720.webp" alt="Carte de restaurant" width={720} height={1018} loading="lazy" />
              <figcaption>
                <b>Restaurant — La Carte</b>
                Services numérotés, prix sur une colonne unique, mentions en pied.
              </figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/preuves/catalogue-720.webp" alt="Catalogue de boutique" width={720} height={1018} loading="lazy" />
              <figcaption>
                <b>Boutique — Catalogue</b>
                Grille régulière, référence et prix alignés, fiche produit isolée.
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* 2 bis — VITRINE ANIMÉE */}
      <section className="bloc">
        <div className="wrap">
          <p className="kicker gold">Le défilé</p>
          <h2 className="titre">Quatre documents, un seul moteur.</h2>
          <p className="sous">
            Ils défilent parce que c&apos;est la seule façon de montrer qu&apos;ils ne se ressemblent pas.
            Survolez pour arrêter, cliquez sur un repère pour choisir.
          </p>
          <Showcase />
        </div>
      </section>

      {/* 3 — MUR DE PREUVES */}
      <section className="bloc alt" id="preuves">
        <div className="wrap">
          <p className="kicker gold">Dix types de documents</p>
          <h2 className="titre">Regardez avant de payer.</h2>
          <p className="sous">
            Chaque exemple est un document complet, pas une image d&apos;illustration. Le type et le
            métier sont indiqués sous chaque vignette.
          </p>

          <div className="mur">
            {portrait.map((item, index) => (
              <Reveal key={item.slug} delay={index * 70} as="figure" className="carte portrait">
                <a className="carte-link" href={`/preuves/${item.slug}-720.webp`}>
                  <div className="cadre">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/preuves/${item.slug}-720.webp`} alt={item.alt} width={720} height={1018} loading="lazy" />
                  </div>
                  <div className="legende">
                    <b>{item.type}</b>
                    <span>{item.metier}</span>
                  </div>
                </a>
              </Reveal>
            ))}
            {large.map((item, index) => (
              <Reveal key={item.slug} delay={(index + portrait.length) * 70} as="figure" className="carte large">
                <a className="carte-link" href={`/preuves/${item.slug}-720.webp`}>
                  <div className="cadre">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/preuves/${item.slug}-720.webp`} alt={item.alt} width={720} height={900} loading="lazy" />
                  </div>
                  <div className="legende">
                    <b>{item.type}</b>
                    <span>{item.metier}</span>
                  </div>
                </a>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 4 — CE QUE JE PEUX CRÉER */}
      <section className="bloc">
        <div className="wrap">
          <p className="kicker gold">Tout ce que vous pouvez demander</p>
          <h2 className="titre">Dix livrables, un seul formulaire.</h2>
          <div className="liste">
            {livrables.map(([titre, texte]) => (
              <div key={titre}>
                <b>{titre}</b>
                <span>{texte}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5 — PLANS */}
      <section className="bloc alt" id="plans">
        <div className="wrap">
          <p className="kicker gold">Paiement unique</p>
          <h2 className="titre">Deux packs. Pas d&apos;abonnement.</h2>
          <p className="sous">
            Vous payez une fois, vous recevez vos documents. Pas de prélèvement, pas de date à retenir.
          </p>
          <div className="plans">
            <div className="plan">
              <p className="kicker">Pack Pro</p>
              <p className="prix">
                2 500 <small>FCFA</small>
              </p>
              <p style={{ fontSize: 13, color: "var(--muted)" }}>Pour un besoin ponctuel</p>
              <ul>
                {planPro.map((ligne) => (
                  <li key={ligne}>{ligne}</li>
                ))}
              </ul>
              <a className="btn btn-dark" href="#preuves">
                Choisir Pro
              </a>
            </div>
            <div className="plan mis">
              <p className="kicker gold">Pack Business</p>
              <p className="prix">
                5 000 <small>FCFA</small>
              </p>
              <p style={{ fontSize: 13, color: "var(--muted)" }}>Pour vendre et diffuser</p>
              <ul>
                {planBusiness.map((ligne) => (
                  <li key={ligne}>{ligne}</li>
                ))}
              </ul>
              <a className="btn btn-primary" href="#preuves">
                Choisir Business
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 6 — COMMENT ÇA MARCHE */}
      <section className="bloc">
        <div className="wrap">
          <p className="kicker gold">Quatre étapes</p>
          <h2 className="titre">Du contenu au document.</h2>
          <div className="etapes">
            {etapes.map(([num, titre, texte]) => (
              <div className="etape" key={num}>
                <b>{num}</b>
                <h3>{titre}</h3>
                <p>{texte}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7 — MÉTIERS */}
      <section className="bloc alt">
        <div className="wrap">
          <p className="kicker gold">Fait pour votre activité</p>
          <h2 className="titre">Six métiers, six grammaires.</h2>
          <p className="sous">
            Un menu ne se compose pas comme un catalogue. Le moteur connaît les règles de chaque métier.
          </p>
          <div className="chips">
            {metiers.map((metier) => (
              <span className="chip" key={metier}>
                {metier}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 8 — OBJECTIONS */}
      <section className="bloc">
        <div className="wrap">
          <p className="kicker gold">Questions fréquentes</p>
          <h2 className="titre">Ce que vous vous demandez.</h2>
          <div className="faq">
            {objections.map(([question, reponse]) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{reponse}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer>
        <div className="wrap">
          <b>NAYORA</b>
          <small>
            Documents professionnels composés automatiquement. Paiement par mobile money.
          </small>
          <small>
            WhatsApp <a href="https://wa.me/2250000000000">07 00 00 00 00</a> · Abidjan, Côte d&apos;Ivoire
          </small>
          <small>Mentions légales · Conditions générales · Confidentialité</small>
        </div>
      </footer>

      {/* barre d'action mobile */}
      <div className="dock">
        <a className="btn btn-ghost" href="#preuves">
          Voir un exemple
        </a>
        <a className="btn btn-primary" href="#plans">
          Créer — 2 500 FCFA
        </a>
      </div>
    </main>
  );
}
