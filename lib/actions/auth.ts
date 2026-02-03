"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hash } from "bcryptjs";

const registerSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(72),
  companyName: z.string().min(1).max(255),
  gstNumber: z.string().min(1).max(64),
  mobileNumber: z.string().min(7).max(32),
});

export type ActionResult<TFields extends Record<string, string> = Record<string, string>> =
  | { ok: true; registered?: true }
  | { ok: false; fieldErrors?: Partial<TFields>; formError?: string };

export async function registerUser(
  _prev: ActionResult,
  formData: FormData
): Promise<
  ActionResult<{
    email: string;
    password: string;
    companyName: string;
    gstNumber: string;
    mobileNumber: string;
  }>
> {
  const parsed = registerSchema.safeParse({
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    password: String(formData.get("password") ?? ""),
    companyName: String(formData.get("companyName") ?? "").trim(),
    gstNumber: String(formData.get("gstNumber") ?? "").trim(),
    mobileNumber: String(formData.get("mobileNumber") ?? "").trim(),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      fieldErrors[key] = issue.message;
    }
    return { ok: false, fieldErrors: fieldErrors as any };
  }

  const { email, password, companyName, gstNumber, mobileNumber } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { ok: false, fieldErrors: { email: "Email is already registered." } };
  }

  const passwordHash = await hash(password, 12);

  await prisma.user.create({
    data: {
      email,
      passwordHash,
      companyName,
      gstNumber,
      mobileNumber,
    },
  });

  return { ok: true, registered: true };
}
