import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createHmac, timingSafeEqual } from "crypto";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyPaymentSucceeded } from "@/lib/notifications";

function safeEqualHex(a: string, b: string) {
  const aBuf = Buffer.from(a, "hex");
  const bBuf = Buffer.from(b, "hex");
  if (aBuf.length !== bBuf.length) return false;
  return timingSafeEqual(aBuf, bBuf);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || (session.user as any).role !== "USER") {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    return NextResponse.json(
      { ok: false, error: "Razorpay is not configured on the server." },
      { status: 500 }
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const requestId = String(body?.requestId ?? "");
  const orderId = String(body?.razorpay_order_id ?? "");
  const paymentId = String(body?.razorpay_payment_id ?? "");
  const signature = String(body?.razorpay_signature ?? "");

  if (!requestId || !orderId || !paymentId || !signature) {
    return NextResponse.json(
      { ok: false, error: "Missing payment verification fields." },
      { status: 400 }
    );
  }

  const expected = createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  if (!safeEqualHex(expected, signature)) {
    return NextResponse.json(
      { ok: false, error: "Invalid payment signature." },
      { status: 400 }
    );
  }

  const existingReq = await prisma.request.findFirst({
    where: { id: requestId, userId: (session.user as any).id },
    include: { quotation: true, payment: true },
  });

  if (!existingReq) {
    return NextResponse.json({ ok: false, error: "Request not found." }, { status: 404 });
  }

  if (existingReq.payment) {
    return NextResponse.json({ ok: true });
  }

  if (!existingReq.quotation) {
    return NextResponse.json(
      { ok: false, error: "Quotation not found." },
      { status: 400 }
    );
  }

  const totalAmount = existingReq.quotation.totalAmount;

  const payment = await prisma.$transaction(async (tx) => {
    const created = await tx.payment.create({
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

    return created;
  });

  await notifyPaymentSucceeded({
    requestId: existingReq.id,
    userId: (session.user as any).id,
    userEmail: existingReq.emailId,
    adminEmails: [],
    amount: existingReq.quotation.totalAmount.toString(),
    paymentRef: payment.providerRef,
  });

  return NextResponse.json({ ok: true });
}
