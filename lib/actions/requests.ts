"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/guards";
import { notifyAdminsRequestSubmitted } from "@/lib/notifications";

const createRequestSchema = z.object({
  parts: z
    .array(
      z.object({
        partName: z.string().min(1, "Part name is required").max(255),
        description: z.string().max(2000).optional().or(z.literal("")),
        unit: z.string().max(64).optional().or(z.literal("")),
        quantity: z.coerce.number().int().min(1).max(1_000_000),
        imageUrl: z.string().url().max(2000).optional(),
      })
    )
    .min(1, "At least one part is required"),
});

export type CreateRequestState =
  | { ok: true; requestId: string }
  | {
      ok: false;
      fieldErrors?: Partial<{
        parts: string;
      }>;
      formError?: string;
    };

export async function createRequest(
  _prev: CreateRequestState,
  formData: FormData
): Promise<CreateRequestState> {
  const session = await requireUser();

  let parts: unknown = [];
  try {
    parts = JSON.parse(String(formData.get("partsJson") ?? "[]"));
  } catch {
    return { ok: false, formError: "Invalid parts payload." };
  }

  const parsed = createRequestSchema.safeParse({
    parts,
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, fieldErrors: fieldErrors as any };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      email: true,
      companyName: true,
      gstNumber: true,
      mobileNumber: true,
    },
  });

  if (!user) {
    return { ok: false, formError: "User account not found." };
  }

  if (!user.companyName || !user.gstNumber || !user.mobileNumber) {
    return {
      ok: false,
      formError:
        "Your account is missing company details (company name, GST, mobile). Please complete them while creating an account.",
    };
  }

  const req = await prisma.request.create({
    data: {
      userId: session.user.id,
      companyName: user.companyName,
      gstNumber: user.gstNumber,
      mobileNumber: user.mobileNumber,
      emailId: user.email,
      parts: {
        create: parsed.data.parts.map((p) => ({
          partName: p.partName,
          description: p.description?.trim() ? p.description.trim() : null,
          unit: p.unit?.trim() ? p.unit.trim() : null,
          quantity: p.quantity,
          imageUrl: p.imageUrl?.trim() ? p.imageUrl.trim() : null,
        })),
      },
    },
    select: { id: true, companyName: true, emailId: true },
  });

  await notifyAdminsRequestSubmitted({
    requestId: req.id,
    companyName: req.companyName,
    requesterEmail: req.emailId,
  });

  return { ok: true, requestId: req.id };
}
