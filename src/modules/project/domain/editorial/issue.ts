/**
 * Assemblage d'une édition.
 *
 * Deux passes, et une raison précise : le sommaire annonce des numéros de page
 * qui n'existent qu'une fois toutes les autres pages construites. On construit
 * donc le corps d'abord, on numérote, puis on insère le sommaire à sa place.
 *
 * La pagination reste ainsi toujours vraie — y compris après l'ajout d'une page
 * de dossier, ce qui est exactement le genre de détail qui casse un sommaire
 * fait « à la main ».
 */

import type { Palette } from "../page-composition";
import type { PageGeometry } from "../page-composition";
import { editorialGrid } from "./grid";
import { typeSystem, darkInk, lightInk } from "./type-system";
import { type BuiltPage, type ContentsEntry, type IssueContext, colophonPage, contentsPage, coverPage } from "./blocks";
import { dataPage, editoPage, featurePage, interviewPage, portfolioPage, type ChartPoint } from "./editorial-pages";

export type MagazineSectionKind = "FEATURE" | "DATA" | "PORTFOLIO" | "INTERVIEW";

export interface MagazineSection {
  readonly kind: MagazineSectionKind;
  readonly kicker: string;
  readonly title: string;
  readonly deck: string;
  readonly paragraphs?: readonly string[];
  readonly quote?: string;
  readonly imageCaption?: string;
  readonly credit?: string;
  readonly metrics?: readonly { label: string; value: string; delta?: string }[];
  readonly chartTitle?: string;
  readonly series?: readonly ChartPoint[];
  readonly source?: string;
  readonly captions?: readonly string[];
  readonly exchanges?: readonly { question: string; answer: string }[];
  readonly signature?: string;
}

export interface MagazineIssueInput {
  readonly title: string;
  readonly geometry: PageGeometry;
  readonly brand: string;
  readonly issue: string;
  readonly year: string;
  readonly categories: string;
  readonly tagline: string;
  readonly subtitle: string;
  readonly palette: Palette;
  readonly sections?: readonly MagazineSection[];
}

const BODY_1 =
  "Un document se juge à ce qu'il laisse respirer. Ici, chaque bloc part d'une idée, pas d'un thème : le titre annonce une conclusion, le chapô la nuance, le texte la démontre. La grille ne bouge jamais, c'est elle qui garantit qu'un texte long reste lisible et qu'un texte court ne flotte pas dans le vide.";
const BODY_2 =
  "Les chiffres de ce document sont conservés tels qu'ils ont été fournis. Lorsqu'une donnée manque, elle n'est pas remplacée par une estimation : la page le dit. C'est la seule manière de produire un objet que l'on puisse montrer à un client, à un investisseur ou à un jury sans avoir à préciser ce qui a été inventé.";
const BODY_3 =
  "La mise en page n'est pas un habillage appliqué après coup. La largeur de colonne, l'interligne et la position des filets découlent de la même grille, ce qui produit une cohérence visible sans que le lecteur puisse dire pourquoi. C'est exactement ce qui distingue un document composé d'une suite de pages juxtaposées.";
const BODY_4 =
  "Une édition se construit comme un parcours : on entre par une couverture qui arrête le regard, on s'oriente par un sommaire qui dit la vérité, on traverse des pages qui alternent le texte long, la preuve chiffrée et l'image. À la fin, le colophon rappelle qui parle et avec quels moyens — la transparence fait partie de l'élégance.";

const QUOTE_1 = "La justesse n'est pas une contrainte esthétique : c'est ce qui rend un document crédible avant même d'être lu.";
const QUOTE_2 = "Une page réussie se reconnaît à ceci : on ne remarque pas sa mise en page, on remarque qu'on l'a lue jusqu'au bout.";

const DEFAULT_SECTIONS: readonly MagazineSection[] = [
  {
    kind: "FEATURE",
    kicker: "DOSSIER",
    title: "Ce que raconte ce document",
    deck: "Trois niveaux de lecture, une seule grille : le sujet, la preuve, la mise en perspective.",
    paragraphs: [BODY_1, BODY_2, BODY_3],
    quote: QUOTE_1,
    imageCaption: "Emplacement du visuel principal — recadrage au format du cadre.",
    credit: "Crédit visuel à renseigner",
  },
  {
    kind: "FEATURE",
    kicker: "MÉTHODE",
    title: "Composer plutôt que décorer",
    deck: "Ce qui se voit le moins est ce qui tient l'ensemble : marges, interlignes, alignements.",
    paragraphs: [BODY_3, BODY_1, BODY_4],
    quote: QUOTE_2,
    imageCaption: "Emplacement du visuel secondaire — portrait ou détail matière.",
    credit: "Crédit visuel à renseigner",
  },
  {
    kind: "DATA",
    kicker: "DONNÉES",
    title: "Les chiffres qui décident",
    deck: "Trois indicateurs, une série, une source. Rien de plus, rien d'inventé.",
    metrics: [
      { label: "Indicateur principal", value: "4,2", delta: "+18 % vs période précédente" },
      { label: "Marge", value: "47 %", delta: "+3 points" },
      { label: "Volume", value: "12 %", delta: "+34 %" },
    ],
    chartTitle: "Répartition sur la période",
    series: [
      { label: "Segment A", value: 62 },
      { label: "Segment B", value: 48 },
      { label: "Segment C", value: 35 },
      { label: "Segment D", value: 21 },
      { label: "Segment E", value: 12 },
    ],
    source: "Source : données fournies — à confirmer avant diffusion",
  },
  {
    kind: "PORTFOLIO",
    kicker: "PORTFOLIO",
    title: "La sélection",
    deck: "Quatre emplacements, une légende par visuel, un crédit systématique.",
    captions: [
      "Série 01 — vue d'ensemble.",
      "Série 02 — détail de matière.",
      "Série 03 — usage en situation.",
      "Série 04 — finition.",
    ],
  },
  {
    kind: "FEATURE",
    kicker: "TERRITOIRES",
    title: "Habiter autrement",
    deck: "Ce qui se construit lentement résiste plus longtemps que ce qui se diffuse vite.",
    paragraphs: [BODY_2, BODY_4, BODY_1],
    quote: QUOTE_1,
    imageCaption: "Emplacement du visuel — plan large, lumière naturelle.",
    credit: "Crédit visuel à renseigner",
  },
  {
    kind: "FEATURE",
    kicker: "MATIÈRES",
    title: "Objets, formes et usages",
    deck: "Le design n'explique pas le monde : il le rend manipulable.",
    paragraphs: [BODY_3, BODY_2, BODY_1],
    imageCaption: "Emplacement du visuel — détail de matière ou d'assemblage.",
    credit: "Crédit visuel à renseigner",
  },
  {
    kind: "FEATURE",
    kicker: "TRAJECTOIRES",
    title: "Entreprendre avec intention",
    deck: "Une promesse tenue vaut mieux qu'un plan de croissance.",
    paragraphs: [BODY_4, BODY_3, BODY_2],
    quote: QUOTE_2,
    imageCaption: "Emplacement du visuel — portrait ou situation de travail.",
    credit: "Crédit visuel à renseigner",
  },
  {
    kind: "DATA",
    kicker: "SUIVI",
    title: "Ce que la période change",
    deck: "La même grille, une autre série : les chiffres se lisent sans mode d'emploi.",
    metrics: [
      { label: "Volume traité", value: "1 240", delta: "+12 %" },
      { label: "Délai moyen", value: "3,4 j", delta: "-0,8 j" },
      { label: "Qualité perçue", value: "92 %", delta: "+6 points" },
    ],
    chartTitle: "Évolution sur la période",
    series: [
      { label: "Janvier", value: 28 },
      { label: "Février", value: 34 },
      { label: "Mars", value: 41 },
      { label: "Avril", value: 38 },
      { label: "Mai", value: 52 },
      { label: "Juin", value: 61 },
    ],
    source: "Source : données fournies — à confirmer avant diffusion",
  },
  {
    kind: "INTERVIEW",
    kicker: "ENTRETIEN",
    title: "Trois questions sur la forme",
    deck: "Un entretien se compose comme un dialogue : la question en serif, la réponse en texte courant.",
    exchanges: [
      {
        question: "Pourquoi une grille plutôt qu'une mise en page libre ?",
        answer:
          "Parce qu'une grille rend les décisions réversibles. Si chaque page est composée au cas par cas, la deuxième contredit la première et le lecteur le ressent sans savoir le nommer. La grille fixe ce qui ne doit pas changer pour que le contenu puisse, lui, changer librement.",
      },
      {
        question: "Que vérifie-t-on avant d'envoyer un document à l'impression ?",
        answer:
          "Trois choses, dans cet ordre : aucun texte ne sort du cadre, aucun bloc n'en recouvre un autre, et chaque page utilise la même hiérarchie typographique. Le reste — le goût — ne se contrôle pas automatiquement, mais ces trois défauts suffisent à disqualifier un document.",
      },
      {
        question: "Et l'image ?",
        answer:
          "Un emplacement vide et annoncé vaut mieux qu'une image approximative. Tant que le visuel définitif n'est pas là, le cadre, la légende et le crédit sont posés : le document reste présentable et le remplacement ne casse rien.",
      },
    ],
    signature: "Propos recueillis pour l'édition",
  },
];

export function buildIssue(input: MagazineIssueInput): BuiltPage[] {
  const grid = editorialGrid(input.geometry);
  const type = typeSystem(grid);
  const light = lightInk(input.palette);
  const dark = darkInk(input.palette);

  const lightCtx: IssueContext = {
    grid,
    type,
    ink: light,
    brand: input.brand,
    title: input.title,
    issue: input.issue,
    year: input.year,
    geometry: input.geometry,
  };
  const darkCtx: IssueContext = { ...lightCtx, ink: dark };

  const sections = input.sections?.length ? input.sections : DEFAULT_SECTIONS;

  // Passe 1 — le corps. La couverture occupe la page 1, le sommaire la page 2.
  const body: { page: BuiltPage; section: MagazineSection }[] = [];
  let pageNumber = 3;

  body.push({
    page: editoPage(
      lightCtx,
      {
        kicker: "ÉDITO",
        title: "Le mouvement comme méthode",
        deck: input.subtitle,
        paragraphs: [BODY_4, BODY_1, BODY_2],
        quote: QUOTE_2,
      },
      pageNumber,
      pageNumber + sections.length + 1,
    ),
    section: { kind: "FEATURE", kicker: "ÉDITO", title: "Le mouvement comme méthode", deck: input.subtitle },
  });
  pageNumber += 1;

  for (const section of sections) {
    const total = pageNumber + 2;
    const page =
      section.kind === "DATA"
        ? dataPage(
            lightCtx,
            {
              kicker: section.kicker,
              title: section.title,
              deck: section.deck,
              metrics: section.metrics ?? [],
              chartTitle: section.chartTitle ?? "Série",
              series: section.series ?? [],
              source: section.source ?? "Source à renseigner",
            },
            pageNumber,
            total,
          )
        : section.kind === "PORTFOLIO"
          ? portfolioPage(
              lightCtx,
              { kicker: section.kicker, title: section.title, deck: section.deck, captions: section.captions ?? [] },
              pageNumber,
              total,
            )
          : section.kind === "INTERVIEW"
            ? interviewPage(
                lightCtx,
                {
                  kicker: section.kicker,
                  title: section.title,
                  deck: section.deck,
                  exchanges: section.exchanges ?? [],
                  signature: section.signature ?? "",
                },
                pageNumber,
                total,
              )
            : featurePage(
                lightCtx,
                {
                  kicker: section.kicker,
                  title: section.title,
                  deck: section.deck,
                  paragraphs: section.paragraphs ?? [],
                  ...(section.quote ? { quote: section.quote } : {}),
                  imageCaption: section.imageCaption ?? "Emplacement visuel.",
                  credit: section.credit ?? "Crédit à renseigner",
                },
                pageNumber,
                total,
              );
    body.push({ page, section });
    pageNumber += 1;
  }

  // Après la boucle, `pageNumber` est déjà le numéro de la dernière page.
  const totalPages = pageNumber;

  const entries: ContentsEntry[] = body.map((item, index) => ({
    number: index + 1,
    title: item.section.title,
    deck: item.section.deck,
    page: 3 + index,
  }));

  const pages: BuiltPage[] = [
    coverPage(darkCtx, {
      title: input.title,
      deck: input.subtitle,
      categories: input.categories,
      tagline: input.tagline,
    }),
    contentsPage(lightCtx, entries, 2, totalPages),
    ...body.map((item) => item.page),
    colophonPage(
      darkCtx,
      {
        lines: [
          `Édition ${input.issue} — ${input.year}.`,
          "Composition typographique sur grille modulaire à douze colonnes, lignes de base alignées.",
          "Deux familles : Georgia pour la voix, Inter pour l'information. Courier pour les repères.",
          "Les emplacements visuels sont annoncés et crédités ; aucun visuel n'est inventé.",
        ],
        contact: [`${input.brand}`, "Édition indépendante", input.tagline],
      },
      totalPages,
      totalPages,
    ),
  ];

  // Les folios du corps ont été calculés avant la dernière page : on les remet
  // à jour ici pour que le décompte total soit exact partout.
  return pages.map((page) => ({
    ...page,
    objects: page.objects.map((object) => {
      const text = object.text;
      if (typeof text === "string" && /^\d{2} \/ \d{2}$/.test(text)) {
        const current = text.slice(0, 2);
        return { ...object, text: `${current} / ${String(totalPages).padStart(2, "0")}` };
      }
      return object;
    }),
  }));
}

export { DEFAULT_SECTIONS };
