import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function toPaise(amountInRupees: unknown) {
  const n = Number(amountInRupees);
  if (!Number.isFinite(n)) return null;
  const paise = Math.round(n * 100);
  return paise > 0 ? paise : null;
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || (session.user as any).role !== "USER") {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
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
  if (!requestId) {
    return NextResponse.json({ ok: false, error: "Missing requestId." }, { status: 400 });
  }

  const existingReq = await prisma.request.findFirst({
    where: { id: requestId, userId: (session.user as any).id },
    include: { quotation: true, payment: true },
  });

  if (!existingReq) {
    return NextResponse.json({ ok: false, error: "Request not found." }, { status: 404 });
  }

  if (existingReq.status !== "QUOTED") {
    return NextResponse.json({ ok: false, error: "Request is not payable." }, { status: 400 });
  }

  if (!existingReq.quotation) {
    return NextResponse.json({ ok: false, error: "Quotation not found." }, { status: 400 });
  }

  if (!existingReq.quotation.acceptedAt) {
    return NextResponse.json(
      { ok: false, error: "Please accept the quotation first." },
      { status: 400 }
    );
  }

  if (existingReq.payment) {
    return NextResponse.json(
      { ok: false, error: "Payment already recorded." },
      { status: 400 }
    );
  }

  const amount = toPaise(existingReq.quotation.totalAmount);
  if (!amount) {
    return NextResponse.json(
      { ok: false, error: "Invalid payable amount." },
      { status: 400 }
    );
  }

  // Razorpay requires minimum amount of 100 paise (₹1) for INR.
  if (amount < 100) {
    return NextResponse.json(
      {
        ok: false,
        error: "Amount is too small for Razorpay. Minimum payable amount is ₹1.00.",
        details: { amountPaise: amount },
      },
      { status: 400 }
    );
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

  const upstream = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount,
      currency: "INR",
      receipt: `request_${existingReq.id}`,
      notes: {
        requestId: existingReq.id,
        userId: (session.user as any).id,
      },
    }),
  });

  if (!upstream.ok) {
    const text = await upstream.text().catch(() => "");
    return NextResponse.json(
      { ok: false, error: "Failed to create Razorpay order.", details: text || null },
      { status: 502 }
    );
  }

  const json = (await upstream.json()) as any;
  const orderId: string | undefined = json?.id;

  if (!orderId) {
    return NextResponse.json(
      { ok: false, error: "Razorpay response missing order id." },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    orderId,
    amount,
    currency: "INR",
    keyId,
  });
}
