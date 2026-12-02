/**
 * Ingestion analytics du lecteur public.
 *
 * Aucune donnée personnelle stockée : `visitorHash` = sha256(IP + UA + sel
 * quotidien), non réversible et non corrélable d'un jour à l'autre. C'est le
 * minimum pour compter des lecteurs uniques sans cookie ni consentement.
 */

import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { basePrisma } from "@/lib/db/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  publicId: z.string().min(4).max(32),
  type: z.enum(["VIEW", "PAGE_VIEW", "PAGE_COMPLETE", "CTA_CLICK", "DOWNLOAD", "SHARE"]),
  pageIndex: z.number().int().min(0).max(200).optional(),
  metadata: z.record(z.unknown()).optional(),
});

const BOT_PATTERN = /bot|crawler|spider|preview|slack|whatsapp|facebook|linkedin|headless/i;

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const publication = await basePrisma.publication.findUnique({
    where: { publicId: parsed.data.publicId },
    select: { id: true, status: true },
  });

  if (!publication || publication.status !== "LIVE") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const userAgent = request.headers.get("user-agent") ?? "";
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "0.0.0.0";
  const daySalt = new Date().toISOString().slice(0, 10);
  const visitorHash = createHash("sha256")
    .update(`${ip}|${userAgent}|${daySalt}|${process.env.ANALYTICS_SALT ?? "nayora"}`)
    .digest("hex")
    .slice(0, 32);

  const isBot = BOT_PATTERN.test(userAgent);
  const device = /mobile|android|iphone/i.test(userAgent)
    ? "mobile"
    : /tablet|ipad/i.test(userAgent)
      ? "tablet"
      : "desktop";

  try {
    const session = await basePrisma.analyticsSession.findFirst({
      where: { publicationId: publication.id, visitorHash },
      select: { id: true, startedAt: true, pagesViewed: true },
    });

    const now = new Date();

    const sessionId = session
      ? (
          await basePrisma.analyticsSession.update({
            where: { id: session.id },
            data: {
              lastSeenAt: now,
              durationMs: now.getTime() - session.startedAt.getTime(),
              pagesViewed:
                parsed.data.type === "PAGE_VIEW" ? { increment: 1 } : undefined,
              completed: parsed.data.type === "PAGE_COMPLETE" ? true : undefined,
            },
            select: { id: true },
          })
        ).id
      : (
          await basePrisma.analyticsSession.create({
            data: {
              publicationId: publication.id,
              visitorHash,
              device,
              userAgent: userAgent.slice(0, 400),
              isBot,
              country: request.headers.get("x-vercel-ip-country") ?? null,
              referrer: request.headers.get("referer")?.slice(0, 400) ?? null,
              pagesViewed: parsed.data.type === "PAGE_VIEW" ? 1 : 0,
            },
            select: { id: true },
          })
        ).id;

    await basePrisma.analyticsEvent.create({
      data: {
        sessionId,
        type: parsed.data.type,
        pageId: null,
        metadata: {
          pageIndex: parsed.data.pageIndex ?? 0,
          ...(parsed.data.metadata ?? {}),
        },
      },
    });

    // Le compteur dénormalisé ne bouge que sur une nouvelle session réelle :
    // sans ce garde-fou, un rafraîchissement gonfle les vues à l'infini.
    if (!session && parsed.data.type === "VIEW" && !isBot) {
      await basePrisma.publication.update({
        where: { id: publication.id },
        data: { viewCount: { increment: 1 } },
      });
    }

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("[analytics] ingestion échouée", error);
    // On ne renvoie jamais 500 : le lecteur ne doit pas afficher d'erreur.
    return new NextResponse(null, { status: 204 });
  }
}
