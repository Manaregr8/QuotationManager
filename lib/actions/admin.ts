"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { notifyUserQuotationSubmitted } from "@/lib/notifications";

type PartRow = { id: string; unitPrice: unknown; quantity: number };

const quotationSchema = z.object({
  requestId: z.string().min(1),
  gstPercent: z.coerce.number().min(0).max(100),
  discountAmount: z.coerce.number().min(0).max(1_000_000),
  notes: z.string().max(2000).optional().or(z.literal("")),
  partPrices: z.record(z.string(), z.coerce.number().min(0).max(1_000_000)),
});

export type AdminQuoteState =
  | { ok: true; saved?: true }
  | { ok: false; formError: string };

export async function generateQuotation(
  _prev: AdminQuoteState,
  formData: FormData
): Promise<AdminQuoteState> {
  await requireAdmin();

  let partPrices: unknown;
  try {
    partPrices = JSON.parse(String(formData.get("partPricesJson") ?? "{}"));
  } catch {
    return { ok: false, formError: "Invalid part price payload." };
  }

  const parsed = quotationSchema.safeParse({
    requestId: String(formData.get("requestId") ?? ""),
    gstPercent: formData.get("gstPercent"),
    discountAmount: formData.get("discountAmount"),
    notes: String(formData.get("notes") ?? "").trim(),
    partPrices,
  });

  if (!parsed.success) {
    return { ok: false, formError: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { requestId, gstPercent, discountAmount, notes } = parsed.data;

  const req = await prisma.request.findUnique({
    where: { id: requestId },
    include: { parts: true, user: true, quotation: true },
  });

  if (!req) return { ok: false, formError: "Request not found." };

  // Update part prices
  const updates = (req.parts as unknown as Array<{ id: string }>).map((p) => {
    const price = (parsed.data.partPrices as Record<string, number>)[p.id];
    return prisma.part.update({
      where: { id: p.id },
      data: { unitPrice: price },
    });
  });

  await prisma.$transaction(updates);

  const refreshedParts = (await prisma.part.findMany({
    where: { requestId: req.id },
    select: { unitPrice: true, quantity: true },
  })) as unknown as PartRow[];

  const subtotal = refreshedParts.reduce<number>(
    (sum, p) =>
      sum + (Number((p as any).unitPrice ?? 0) * Number((p as any).quantity ?? 1)),
    0
  );
  const gstAmount = (subtotal * gstPercent) / 100;
  const totalAmount = Math.max(0, subtotal + gstAmount - discountAmount);

  const quotation = await prisma.quotation.upsert({
    where: { requestId: req.id },
    create: {
      requestId: req.id,
      gstPercent,
      discountAmount,
      notes: notes || null,
      subtotal,
      gstAmount,
      totalAmount,
    },
    update: {
      gstPercent,
      discountAmount,
      notes: notes || null,
      subtotal,
      gstAmount,
      totalAmount,
    },
  });

  await prisma.request.update({
    where: { id: req.id },
    data: { status: "QUOTED", quotedAt: req.quotedAt ?? new Date() },
  });

  await notifyUserQuotationSubmitted({
    userId: req.userId,
    userEmail: req.emailId,
    requestId: req.id,
    totalAmount: quotation.totalAmount.toString(),
  });

  return { ok: true, saved: true };
}
