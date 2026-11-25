import { z } from "zod";
import { SecurityServiceUnavailableError } from "@/lib/security/rate-limit";

const siteVerifyResponseSchema = z.object({
  success: z.boolean(),
  hostname: z.string().optional(),
  action: z.string().optional(),
});

export async function verifyTurnstile(
  token: string,
  remoteIp: string,
  expectedAction: "comment" | "forgot_password",
  expectedHostname: string,
) {
  const secret = process.env.TURNSTILE_SECRET_KEY;

  if (!secret) {
    throw new SecurityServiceUnavailableError(
      "TURNSTILE_SECRET_KEY is not configured.",
    );
  }

  let response: Response;

  try {
    response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          secret,
          response: token,
          remoteip: remoteIp,
        }),
        signal: AbortSignal.timeout(5000),
      },
    );
  } catch (error) {
    console.error("Turnstile verification request failed:", error);
    throw new SecurityServiceUnavailableError(
      "The Turnstile verification service could not be reached.",
    );
  }

  if (!response.ok) {
    console.error(
      "Turnstile verification returned an unsuccessful HTTP status:",
      response.status,
    );
    throw new SecurityServiceUnavailableError(
      "The Turnstile verification service returned an error.",
    );
  }

  let result: unknown;

  try {
    result = await response.json();
  } catch (error) {
    console.error("Turnstile verification returned invalid JSON:", error);
    throw new SecurityServiceUnavailableError(
      "The Turnstile verification service returned an invalid response.",
    );
  }

  const parsedResult = siteVerifyResponseSchema.safeParse(result);

  if (!parsedResult.success) {
    console.error("Turnstile verification returned an invalid response shape.");
    throw new SecurityServiceUnavailableError(
      "The Turnstile verification service returned an invalid response.",
    );
  }

  return (
    parsedResult.data.success &&
    parsedResult.data.hostname === expectedHostname &&
    parsedResult.data.action === expectedAction
  );
}
