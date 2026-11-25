import { NextResponse } from "next/server";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  SecurityServiceUnavailableError,
  securityUnavailableResponse,
} from "@/lib/security/rate-limit";
import { verifyTurnstile } from "@/lib/security/turnstile";

export const runtime = "nodejs";

const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  turnstileToken: z.string().min(1, "Selesaikan verifikasi keamanan."),
});

const genericResponse = {
  message: "Jika email terdaftar, tautan reset telah dikirim.",
};

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const ipLimit = await checkRateLimit("forgot-password-ip", `ip:${ip}`);

    if (!ipLimit.success) {
      return rateLimitResponse(ipLimit.reset);
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Format permintaan tidak valid." },
        { status: 400 },
      );
    }

    const { email, turnstileToken } = forgotPasswordSchema.parse(body);
    const turnstileIsValid = await verifyTurnstile(
      turnstileToken,
      ip,
      "forgot_password",
      new URL(request.url).hostname,
    );

    if (!turnstileIsValid) {
      return NextResponse.json(
        { error: "Verifikasi keamanan gagal. Silakan coba lagi." },
        { status: 400 },
      );
    }

    const emailLimit = await checkRateLimit(
      "forgot-password-email",
      `email:${email.toLowerCase()}`,
    );

    if (!emailLimit.success) {
      return NextResponse.json(genericResponse);
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json(genericResponse);
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    const resetTokenExpiry = new Date(Date.now() + 3600000);

    await prisma.user.update({
      where: { email },
      data: {
        resetToken,
        resetTokenExpiry,
      },
    });

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const resetUrl = `${process.env.NEXT_PUBLIC_BASE_URL}/resetPassword?token=${resetToken}`;

    await transporter.sendMail({
      from: '"Tim Historapost" <historapost@gmail.com>',
      to: email,
      subject: "Permintaan Reset Password - Historapost",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 10px;">
          <h2 style="color: #0f172a; text-align: center;">Reset Password Anda</h2>
          <p style="color: #475569; font-size: 16px; line-height: 1.5;">
            Halo, <br><br>
            Kami menerima permintaan untuk mereset password akun Historapost Anda. Jika Anda merasa tidak melakukan permintaan ini, abaikan saja email ini.
          </p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetUrl}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
              Buat Password Baru
            </a>
          </div>
          <p style="color: #94a3b8; font-size: 14px; text-align: center; margin-top: 20px;">
            Tautan ini hanya berlaku selama 1 jam.<br>
            Jika tombol tidak berfungsi, salin dan tempel tautan berikut ke browser Anda:<br>
            <span style="color: #2563eb;">${resetUrl}</span>
          </p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="color: #94a3b8; font-size: 12px; text-align: center;">
            &copy; ${new Date().getFullYear()} Historapost. Seluruh hak cipta dilindungi.
          </p>
        </div>
      `,
    });

    return NextResponse.json(genericResponse);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 },
      );
    }

    if (error instanceof SecurityServiceUnavailableError) {
      console.error("Forgot password security check unavailable:", error.message);
      return securityUnavailableResponse();
    }

    console.error("Error saat forgot password:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server." },
      { status: 500 },
    );
  }
}
