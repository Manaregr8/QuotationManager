"use server";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/guards";

export type SimpleActionState =
  | { ok: true }
  | { ok: false; formError: string };

export async function acceptQuotation(
  _prev: SimpleActionState,
  formData: FormData
): Promise<SimpleActionState> {
  const session = await requireUser();
  const requestId = String(formData.get("requestId") ?? "");
  if (!requestId) return { ok: false, formError: "Missing request id." };

  const req = await prisma.request.findFirst({
    where: { id: requestId, userId: session.user.id },
    include: { quotation: true },
  });

  if (!req) return { ok: false, formError: "Request not found." };
  if (req.status !== "QUOTED") return { ok: false, formError: "Quotation not available." };
  if (!req.quotation) return { ok: false, formError: "Quotation not found." };

  await prisma.quotation.update({
    where: { id: req.quotation.id },
    data: { acceptedAt: req.quotation.acceptedAt ?? new Date() },
  });

  return { ok: true };
}
