import { isDemoBrand } from "@/lib/demo/config";
import { db } from "@/lib/db";
import { brands } from "@/lib/db/schema";
import { trackPixelEvent } from "@/lib/attribution/tracking";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

const MAX_BODY_BYTES = 16 * 1024;
const optionalText = (max: number) =>
  z.string().trim().max(max).optional().or(z.literal(""));

const pixelEventSchema = z.object({
  eventId: z.string().trim().min(1).max(128).optional(),
  eventType: z.string().trim().min(1).max(64).regex(/^[a-zA-Z][a-zA-Z0-9_]*$/),
  sessionId: z.string().trim().min(8).max(128),
  pageUrl: z.string().url().max(2048).refine((value) => {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  }),
  referrer: optionalText(2048),
  utmSource: optionalText(256),
  utmMedium: optionalText(256),
  utmCampaign: optionalText(512),
  utmContent: optionalText(512),
  utmTerm: optionalText(512),
  eventData: z.object({
    value: z.number().finite().nonnegative().optional(),
    currency: z.string().regex(/^[A-Z]{3}$/).optional(),
    contentIds: z.array(z.string().max(128)).max(50).optional(),
    contentType: z.string().max(64).optional(),
    orderId: z.string().max(128).optional(),
  }).optional(),
});

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Public storefront pixel endpoint.
 * The route's brand ID is authoritative; clients cannot submit events to a
 * different tenant by changing a brandId field in the request body.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: brandId } = await context.params;

  if (!z.string().uuid().safeParse(brandId).success) {
    return jsonError("Invalid brand", 400);
  }

  if (isDemoBrand(brandId)) {
    return jsonError("The demo workspace is read-only.", 403);
  }

  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return jsonError("Payload too large", 413);
  }

  let rawBody: unknown;
  try {
    const text = await req.text();
    if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
      return jsonError("Payload too large", 413);
    }
    rawBody = JSON.parse(text);
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = pixelEventSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid pixel event", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const brand = await db.query.brands.findFirst({
      where: eq(brands.id, brandId),
      columns: { id: true },
    });
    if (!brand) return jsonError("Brand not found", 404);

    const eventId = parsed.data.eventId || randomUUID();
    await trackPixelEvent({
      ...parsed.data,
      brandId,
      eventId,
      userAgent: req.headers.get("user-agent")?.slice(0, 512) || undefined,
      // Never accept client-supplied IP hashes or user-agent values.
      ipHash: undefined,
      referrer: parsed.data.referrer || req.headers.get("referer")?.slice(0, 2048) || undefined,
    });

    return NextResponse.json({ success: true, eventId }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Error tracking pixel event:", error);
    return jsonError("Failed to track pixel event", 500);
  }
}
