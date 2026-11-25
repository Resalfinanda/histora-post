import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";
import { Filter } from "bad-words";
import { BadWords } from "@/lib/badwords";
import { normalizeText } from "@/lib/textNormalizer";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  SecurityServiceUnavailableError,
  securityUnavailableResponse,
} from "@/lib/security/rate-limit";
import { verifyTurnstile } from "@/lib/security/turnstile";

export const runtime = "nodejs";

const filter = new Filter();
filter.addWords(...BadWords);

const commentSchema = z.object({
  articleId: z.string().min(1, "ID Artikel tidak valid"),
  name: z
    .string()
    .min(2, "Nama minimal 2 karakter")
    .max(30, "Nama maksimal 30 karakter"),
  email: z.string().email("Format email tidak valid"),
  content: z
    .string()
    .min(3, "Komentar minimal 3 karakter")
    .max(500, "Komentar terlalu panjang (maks 500 karakter)"),
  turnstileToken: z.string().min(1, "Selesaikan verifikasi keamanan."),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipLimit = await checkRateLimit("comments", `ip:${ip}`);

    if (!ipLimit.success) {
      return rateLimitResponse(ipLimit.reset);
    }

    let body: unknown;

    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Format permintaan tidak valid." },
        { status: 400 },
      );
    }

    const validatedData = commentSchema.parse(body);
    const turnstileIsValid = await verifyTurnstile(
      validatedData.turnstileToken,
      ip,
      "comment",
      new URL(req.url).hostname,
    );

    if (!turnstileIsValid) {
      return NextResponse.json(
        { error: "Verifikasi keamanan gagal. Silakan coba lagi." },
        { status: 400 },
      );
    }

    const contentToCheck = normalizeText(validatedData.content);
    const nameToCheck = normalizeText(validatedData.name);

    if (filter.isProfane(contentToCheck) || filter.isProfane(nameToCheck)) {
      return NextResponse.json(
        { error: "Komentar Anda mengandung kata-kata yang tidak pantas." },
        { status: 400 },
      );
    }

    const comment = await prisma.comment.create({
      data: {
        articleId: validatedData.articleId,
        name: validatedData.name,
        email: validatedData.email,
        content: validatedData.content,
      },
    });

    return NextResponse.json(comment, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 },
      );
    }

    if (error instanceof SecurityServiceUnavailableError) {
      console.error("Komentar security check unavailable:", error.message);
      return securityUnavailableResponse();
    }

    console.error("Komentar Error:", error);
    return NextResponse.json(
      { error: "Gagal memproses komentar. Silakan coba lagi nanti." },
      { status: 500 },
    );
  }
}
