"use server";

import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/guards";
import { notifyPaymentSucceeded } from "@/lib/notifications";

type AdminEmail = { email: string };

export type PayState =
  | { ok: true }
  | { ok: false; formError: string };

export async function mockPay(
  _prev: PayState,
  formData: FormData
): Promise<PayState> {
  const session = await requireUser();
  const requestId = String(formData.get("requestId") ?? "");
  if (!requestId) return { ok: false, formError: "Missing request id." };

  const req = await prisma.request.findFirst({
    where: { id: requestId, userId: session.user.id },
    include: { quotation: true, payment: true },
  });

  if (!req) return { ok: false, formError: "Request not found." };
  if (req.status !== "QUOTED") return { ok: false, formError: "Request is not payable." };
  if (!req.quotation) return { ok: false, formError: "Quotation not found." };
  if (!req.quotation.acceptedAt) return { ok: false, formError: "Please accept the quotation first." };
  if (req.payment) return { ok: false, formError: "Payment already recorded." };

  const providerRef = `MOCK-${randomUUID()}`;

  const payment = await prisma.payment.create({
    data: {
      requestId: req.id,
      provider: "MOCK",
      status: "SUCCEEDED",
      providerRef,
      amount: req.quotation.totalAmount,
      currency: "INR",
    },
  });

  await prisma.request.update({
    where: { id: req.id },
    data: { status: "PAID", paidAt: new Date() },
  });

  const admins = (await prisma.admin.findMany({
    select: { email: true },
  })) as unknown as AdminEmail[];

  await notifyPaymentSucceeded({
    requestId: req.id,
    userId: session.user.id,
    userEmail: req.emailId,
    adminEmails: admins.map((a) => a.email),
    amount: req.quotation.totalAmount.toString(),
    paymentRef: payment.providerRef,
  });

  return { ok: true };
}
