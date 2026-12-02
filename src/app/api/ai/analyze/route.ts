import { NextResponse } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";
import { requireOrg } from "@/lib/auth/session";
import {
  AiBudgetExceededError,
  AiNotConfiguredError,
  generateCahier,
} from "@/modules/ai/application/generate-cahier";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_FILE_BYTES = 20 * 1024 * 1024;

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "invalid_form" }, { status: 400 });

  const orgSlug = String(form.get("orgSlug") ?? "");
  const title = String(form.get("title") ?? "").trim();
  const text = String(form.get("text") ?? "");
  const targetPages = Number(form.get("targetPages") ?? 6);
  const file = form.get("file");

  if (!orgSlug || !title) {
    return NextResponse.json({ error: "missing_fields" }, { status: 400 });
  }

  let ctx;
  try {
    ctx = await requireOrg(orgSlug);
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (ctx.role === "CLIENT" || ctx.role === "REVIEWER") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let documentText = text;
  let documentName: string | undefined;

  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: "file_too_large" }, { status: 413 });
    }
    documentName = file.name;

    if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
      try {
        const buffer = new Uint8Array(await file.arrayBuffer());
        const pdf = await getDocumentProxy(buffer);
        const extracted = await extractText(pdf, { mergePages: true });
        documentText = Array.isArray(extracted.text) ? extracted.text.join("\n") : extracted.text;
      } catch {
        return NextResponse.json({ error: "pdf_unreadable" }, { status: 422 });
      }
    } else if (file.type.startsWith("text/") || /\.(txt|md|csv)$/i.test(file.name)) {
      documentText = await file.text();
    } else {
      return NextResponse.json(
        { error: "unsupported_document", accepted: ["pdf", "txt", "md", "csv"] },
        { status: 415 },
      );
    }
  }

  try {
    const result = await generateCahier(ctx, {
      title,
      text: documentText,
      targetPages: Number.isFinite(targetPages) ? targetPages : 6,
      language: ctx.organization.name ? "fr" : "fr",
      documentName,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof AiNotConfiguredError) {
      return NextResponse.json({ error: "ai_not_configured" }, { status: 503 });
    }
    if (error instanceof AiBudgetExceededError) {
      return NextResponse.json(
        { error: "budget_exceeded", costUsd: error.costUsd, limitUsd: error.limitUsd },
        { status: 402 },
      );
    }
    const message = error instanceof Error ? error.message : "generation_failed";
    console.error("[ai] génération échouée", error);
    return NextResponse.json({ error: "generation_failed", message }, { status: 500 });
  }
}
