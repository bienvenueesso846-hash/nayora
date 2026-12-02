import QRCode from "qrcode";
import { basePrisma } from "@/lib/db/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * QR code dynamique : l'image encode l'URL courte NAYORA, pas l'URL finale.
 * Le jour où le client change de domaine, le QR déjà imprimé reste valable —
 * c'est tout l'intérêt d'un QR « dynamique ».
 */
export async function GET(request: Request, { params }: { params: { publicId: string } }) {
  const publication = await basePrisma.publication.findUnique({
    where: { publicId: params.publicId },
    select: { publicId: true, status: true },
  });

  if (!publication || publication.status !== "LIVE") {
    return new Response("Not found", { status: 404 });
  }

  const origin = process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;
  const buffer = await QRCode.toBuffer(`${origin}/v/${publication.publicId}`, {
    width: 768,
    margin: 1,
    errorCorrectionLevel: "H",
    color: { dark: "#0C0E13", light: "#FFFFFF" },
  });

  return new Response(new Uint8Array(buffer), {
    headers: {
      "content-type": "image/png",
      "cache-control": "public, max-age=86400, immutable",
    },
  });
}
