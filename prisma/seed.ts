/**
 * Jeu de démonstration.
 *
 * Le cahier de démonstration n'est pas une image : il est produit par le même
 * moteur de layout que l'IA. Si le gabarit casse, le seed casse — c'est un
 * test d'intégration déguisé, et il vaut mieux qu'il casse ici qu'en démo.
 */

import { hash } from "bcryptjs";
import { Prisma, PrismaClient } from "@prisma/client";
import { buildCahierPages } from "../src/modules/ai/domain/cahier-layout";

const prisma = new PrismaClient();

const DEMO_EMAIL = "demo@nayora.app";
const DEMO_PASSWORD = "Nayora2026!";

async function main() {
  console.log("→ Seed NAYORA");

  const existing = await prisma.user.findUnique({
    where: { email: DEMO_EMAIL },
    select: { id: true },
  });

  if (existing) {
    console.log("  compte de démo déjà présent, rien à faire.");
    return;
  }

  const passwordHash = await hash(DEMO_PASSWORD, 12);

  const user = await prisma.user.create({
    data: {
      email: DEMO_EMAIL,
      name: "Camille Roussel",
      passwordHash,
      emailVerified: new Date(),
      onboardingCompletedAt: new Date(),
    },
  });

  const organization = await prisma.organization.create({
    data: {
      name: "Maison Truffaut",
      slug: "maison-truffaut",
      ownerId: user.id,
      plan: "STUDIO",
      country: "FR",
      currency: "EUR",
      billingEmail: DEMO_EMAIL,
      settings: { timezone: "Europe/Paris", sector: "Restauration" },
    },
  });

  await prisma.membership.create({
    data: { organizationId: organization.id, userId: user.id, role: "OWNER", isBilling: true },
  });

  await prisma.subscription.create({
    data: {
      organizationId: organization.id,
      plan: "STUDIO",
      status: "ACTIVE",
      seats: 3,
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 3600 * 1000),
    },
  });

  await prisma.brandKit.create({
    data: {
      organizationId: organization.id,
      name: "Maison Truffaut — identité",
      isDefault: true,
      colors: [
        { name: "Encre", hex: "#0C0E13", cmyk: [70, 64, 58, 78], role: "primary" },
        { name: "Laiton", hex: "#C6A15B", cmyk: [20, 32, 70, 8], role: "accent" },
        { name: "Papier", hex: "#FCFAF6", cmyk: [0, 1, 2, 1], role: "neutral" },
        { name: "Argile", hex: "#EDE5D7", cmyk: [4, 6, 12, 0], role: "neutral" },
      ],
      fonts: [
        { family: "Playfair Display", role: "display", weights: [600, 700] },
        { family: "Inter", role: "body", weights: [400, 500, 600] },
      ],
    },
  });

  const spec = {
    title: "Le goût du temps bien investi",
    subtitle: "Rapport d'activité 2026 — synthèse exécutive et perspectives",
    keyFindings: [
      "La marge brute progresse de 18 % sur un an, portée par la vente directe.",
      "Le panier moyen passe de 42 à 51 € sans hausse tarifaire affichée.",
      "La fréquentation du second point de vente dépasse l'objectif de 12 %.",
      "Le coût matières reste sous contrôle malgré l'inflation des produits frais.",
    ],
    sections: [
      {
        title: "Une croissance tirée par la vente directe",
        body: "La part de la vente directe atteint 62 % du chiffre d'affaires, contre 48 % l'an dernier. Ce basculement s'explique par l'ouverture de la boutique attenante et par une politique de réservation qui réduit fortement les no-shows. La marge associée compense la baisse du volume en salle.",
        bullets: [
          "62 % du CA en vente directe",
          "Réservation en ligne : 71 % des couverts",
          "No-shows ramenés de 9 % à 3 %",
        ],
      },
      {
        title: "Le second point de vente dépasse son objectif",
        body: "Ouvert en mars, le second établissement atteint 112 % de son objectif de fréquentation. Le format réduit (28 couverts) tient ses coûts fixes et affiche un ticket moyen supérieur de 9 % au site historique, grâce à une carte plus courte et à une rotation plus rapide.",
        bullets: ["28 couverts, 2 services", "Ticket moyen +9 %", "Seuil de rentabilité atteint en 5 mois"],
      },
      {
        title: "Les matières premières restent sous contrôle",
        body: "Le coût matières s'établit à 28,4 % du chiffre d'affaires, contre 29,1 % l'an dernier, malgré une inflation de 6 % sur les produits frais. La contractualisation avec deux producteurs et la réduction du nombre de références expliquent cette résistance.",
        bullets: ["28,4 % de coût matières", "Deux contrats de 12 mois", "Références réduites de 18 %"],
      },
    ],
    kpis: [
      { label: "Chiffre d'affaires", value: "2,4 M€", delta: "+14 % vs 2025" },
      { label: "Marge brute", value: "68 %", delta: "+18 %" },
      { label: "Rétention clients", value: "92 %", delta: "+4 pts" },
      { label: "Délai moyen de service", value: "41 j", delta: "—" },
    ],
    charts: [
      {
        type: "bar" as const,
        title: "Chiffre d'affaires par trimestre (k€)",
        data: [
          { label: "T1", value: 510 },
          { label: "T2", value: 590 },
          { label: "T3", value: 640 },
          { label: "T4", value: 660 },
        ],
      },
    ],
    quote: {
      text: "Nous ne cherchons pas à servir plus de monde, mais à ce que chaque table se souvienne de la précédente.",
      author: "Camille Roussel, fondatrice",
    },
    contact: { website: "maison-truffaut.fr", phone: "+33 1 84 60 22 10", email: "bonjour@maison-truffaut.fr" },
  };

  const pages = buildCahierPages(spec, { brand: organization.name, targetPages: 8 });

  const project = await prisma.project.create({
    data: {
      organizationId: organization.id,
      createdById: user.id,
      title: "Rapport d'activité 2026",
      slug: "rapport-activite-2026",
      description: "Cahier de synthèse généré pour la démonstration.",
      type: "REPORT",
      status: "DRAFT",
      pageCount: pages.length,
      settings: { preset: "A4", dpi: 300, bleedMm: 3, safeMm: 5, colorMode: "RGB" },
      pages: {
        create: pages.map((page) => ({
          position: page.position,
          name: page.name,
          role: page.role,
          widthPx: 2480,
          heightPx: 3508,
          dpi: 300,
          bleedMm: 3,
          safeMm: 5,
          canvasJson: page.canvasJson as unknown as Prisma.InputJsonValue,
          backgroundColor: page.canvasJson.background,
        })),
      },
    },
  });

  await prisma.projectVersion.create({
    data: {
      projectId: project.id,
      createdById: user.id,
      sequence: 1,
      label: "Version initiale",
      isAutosave: false,
      pageCount: pages.length,
      snapshot: {
        pages: pages.map((page) => page.canvasJson),
        generated: true,
      } as unknown as Prisma.InputJsonValue,
    },
  });

  console.log(`  ✓ ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`  ✓ organisation ${organization.slug}, projet ${project.id} (${pages.length} pages)`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
