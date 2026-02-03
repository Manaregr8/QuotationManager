import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";
import { notifyPaymentSucceeded } from "@/lib/notifications";

function safeEqualString(a: string, b: string) {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  if (aBuf.length !== bBuf.length) return false;
  return timingSafeEqual(aBuf, bBuf);
}

export async function POST(req: Request) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { ok: false, error: "RAZORPAY_WEBHOOK_SECRET is not configured." },
      { status: 500 }
    );
  }

  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!signature) {
    return NextResponse.json({ ok: false, error: "Missing signature header." }, { status: 400 });
  }

  const rawBody = await req.text();

  const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  if (!safeEqualString(expected, signature)) {
    return NextResponse.json({ ok: false, error: "Invalid signature." }, { status: 400 });
  }

  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const event = String(payload?.event ?? "");
  const paymentEntity = payload?.payload?.payment?.entity;
  const paymentId: string | undefined = paymentEntity?.id;
  const notesRequestId: string | undefined = paymentEntity?.notes?.requestId;

  // Only attempt to finalize for successful capture events.
  if (event !== "payment.captured") return NextResponse.json({ ok: true });
  if (!paymentId || !notesRequestId) return NextResponse.json({ ok: true });

  const existingReq = await prisma.request.findFirst({
    where: { id: notesRequestId },
    include: { quotation: true, payment: true, user: true },
  });

  if (!existingReq || !existingReq.quotation) return NextResponse.json({ ok: true });
  if (existingReq.payment) return NextResponse.json({ ok: true });

  const totalAmount = existingReq.quotation.totalAmount;

  await prisma.$transaction(async (tx) => {
    await tx.payment.create({
      data: {
        requestId: existingReq.id,
        provider: "MOCK",
        status: "SUCCEEDED",
        providerRef: paymentId,
        amount: totalAmount,
        currency: "INR",
      },
    });

    await tx.request.update({
      where: { id: existingReq.id },
      data: { status: "PAID", paidAt: new Date() },
    });
  });

  await notifyPaymentSucceeded({
    requestId: existingReq.id,
    userId: existingReq.userId,
    userEmail: existingReq.emailId,
    adminEmails: [],
    amount: existingReq.quotation.totalAmount.toString(),
    paymentRef: paymentId,
  });

  return NextResponse.json({ ok: true });
}
