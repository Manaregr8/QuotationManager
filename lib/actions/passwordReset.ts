"use server";

import crypto from "crypto";
import { z } from "zod";
import { hash as bcryptHash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";

type Fields<T extends string> = Record<T, string>;

export type ActionResult<TFieldErrors extends Record<string, string> = Record<string, string>> =
  | { ok: true; requested?: true; reset?: true }
  | { ok: false; fieldErrors?: Partial<TFieldErrors>; formError?: string };

const requestSchema = z.object({
  email: z.string().email().max(255),
});

const resetSchema = z
  .object({
    token: z.string().min(10).max(512),
    password: z.string().min(8).max(72),
    confirmPassword: z.string().min(8).max(72),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

function normalizeEmail(input: string) {
  return input.trim().toLowerCase();
}

function sha256Hex(input: string) {
  return crypto.createHash("sha256").update(input).digest("hex");
}

function newResetToken() {
  // 32 bytes => 256-bit token
  return crypto.randomBytes(32).toString("base64url");
}

function baseUrl() {
  return process.env.NEXTAUTH_URL || "http://localhost:3000";
}

function devLog(...args: unknown[]) {
  if (process.env.NODE_ENV !== "production") {
    console.log("[passwordReset]", ...args);
  }
}

async function createAndSendResetLink(params: {
  role: "USER" | "ADMIN";
  email: string;
  userId?: string;
  adminId?: string;
}) {
  const token = newResetToken();
  const tokenHash = sha256Hex(token);

  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 60 min

  await prisma.passwordResetToken.create({
    data: {
      role: params.role,
      email: params.email,
      tokenHash,
      expiresAt,
      userId: params.userId,
      adminId: params.adminId,
    },
  });

  const path = params.role === "ADMIN" ? `/auth/admin/reset/${token}` : `/auth/reset/${token}`;
  const url = new URL(path, baseUrl()).toString();

  await sendEmail({
    to: params.email,
    subject: "Reset your password",
    text: `A password reset was requested for this email.\n\nReset link (valid for 60 minutes):\n${url}\n\nIf you didn't request this, you can ignore this email.`,
  });
}

async function requestPasswordResetCommon(
  role: "USER" | "ADMIN",
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult<Fields<"email">>> {
  const parsed = requestSchema.safeParse({
    email: normalizeEmail(String(formData.get("email") ?? "")),
  });

  if (!parsed.success) {
    const fieldErrors: Partial<Fields<"email">> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key === "email") fieldErrors.email = issue.message;
    }
    return { ok: false, fieldErrors };
  }

  const email = parsed.data.email;
  devLog("request", { role, emailDomain: email.split("@")[1] || "" });

  try {
    // Throttle repeated requests for the same email+role (prevents spamming).
    const recent = await prisma.passwordResetToken.findFirst({
      where: {
        email,
        role,
        usedAt: null,
        createdAt: { gt: new Date(Date.now() - 2 * 60 * 1000) },
      },
      orderBy: { createdAt: "desc" },
    });

    if (recent) {
      // Always return success to avoid account enumeration.
      return { ok: true, requested: true };
    }

    if (role === "ADMIN") {
      const admin = await prisma.admin.findUnique({ where: { email } });

      // Always respond OK; only send email if record exists.
      if (!admin) return { ok: true, requested: true };

      await prisma.passwordResetToken.deleteMany({
        where: { email, role, usedAt: null },
      });

      await createAndSendResetLink({ role, email, adminId: admin.id });
      return { ok: true, requested: true };
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return { ok: true, requested: true };

    await prisma.passwordResetToken.deleteMany({
      where: { email, role, usedAt: null },
    });

    await createAndSendResetLink({ role, email, userId: user.id });
    return { ok: true, requested: true };
  } catch (e) {
    devLog("request_failed", { role, message: e instanceof Error ? e.message : String(e) });
    // Don't reveal operational details; keep response generic.
    return { ok: true, requested: true };
  }
}

async function resetPasswordCommon(
  role: "USER" | "ADMIN",
  _prev: ActionResult,
  formData: FormData
): Promise<
  ActionResult<Fields<"password" | "confirmPassword" | "token">>
> {
  const parsed = resetSchema.safeParse({
    token: String(formData.get("token") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });

  if (!parsed.success) {
    const fieldErrors: Partial<Fields<"password" | "confirmPassword" | "token">> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key === "password") fieldErrors.password = issue.message;
      if (key === "confirmPassword") fieldErrors.confirmPassword = issue.message;
      if (key === "token") fieldErrors.token = issue.message;
    }
    return { ok: false, fieldErrors };
  }

  const { token, password } = parsed.data;
  const tokenHash = sha256Hex(token);
  devLog("reset_attempt", { role, tokenHashPrefix: tokenHash.slice(0, 8) });

  try {
    const tokenRow = await prisma.passwordResetToken.findFirst({
      where: {
        role,
        tokenHash,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    if (!tokenRow) {
      devLog("reset_invalid", { role, tokenHashPrefix: tokenHash.slice(0, 8) });
      return { ok: false, formError: "Reset link is invalid or expired." };
    }

    const passwordHash = await bcryptHash(password, 12);

    await prisma.$transaction(async (tx) => {
      if (role === "ADMIN") {
        if (!tokenRow.adminId) throw new Error("Token missing adminId");
        await tx.admin.update({
          where: { id: tokenRow.adminId },
          data: { passwordHash },
        });
      } else {
        if (!tokenRow.userId) throw new Error("Token missing userId");
        await tx.user.update({
          where: { id: tokenRow.userId },
          data: { passwordHash },
        });
      }

      await tx.passwordResetToken.update({
        where: { id: tokenRow.id },
        data: { usedAt: new Date() },
      });

      // Invalidate any other outstanding tokens for this account.
      await tx.passwordResetToken.deleteMany({
        where: {
          email: tokenRow.email,
          role,
          usedAt: null,
          id: { not: tokenRow.id },
        },
      });
    });

    devLog("reset_success", { role, tokenId: tokenRow.id });
    return { ok: true, reset: true };
  } catch (e) {
    devLog("reset_failed", { role, message: e instanceof Error ? e.message : String(e) });
    return { ok: false, formError: "Could not update password. Please try again." };
  }
}

export async function requestUserPasswordReset(
  prev: ActionResult,
  formData: FormData
) {
  return requestPasswordResetCommon("USER", prev, formData);
}

export async function requestAdminPasswordReset(
  prev: ActionResult,
  formData: FormData
) {
  return requestPasswordResetCommon("ADMIN", prev, formData);
}

export async function resetUserPassword(prev: ActionResult, formData: FormData) {
  return resetPasswordCommon("USER", prev, formData);
}

export async function resetAdminPassword(prev: ActionResult, formData: FormData) {
  return resetPasswordCommon("ADMIN", prev, formData);
}
