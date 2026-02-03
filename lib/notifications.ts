import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";

type AdminLite = { id: string; email: string };

export async function notifyAdminsRequestSubmitted(params: {
  requestId: string;
  companyName: string;
  requesterEmail: string;
}) {
  const admins = (await prisma.admin.findMany({
    select: { id: true, email: true },
  })) as unknown as AdminLite[];

  await prisma.notification.createMany({
    data: admins.map((a) => ({
      type: "REQUEST_SUBMITTED",
      recipientType: "ADMIN",
      recipientAdminId: a.id,
      title: "New parts request submitted",
      message: `${params.companyName} submitted a parts request (${params.requesterEmail}).`,
      relatedRequestId: params.requestId,
    })),
  });

  await Promise.all(
    admins.map((a) =>
      sendEmail({
        to: a.email,
        subject: "New request submitted",
        text: `A new parts request was submitted by ${params.companyName} (${params.requesterEmail}). Request ID: ${params.requestId}`,
      })
    )
  );
}

export async function notifyUserQuotationSubmitted(params: {
  userId: string;
  userEmail: string;
  requestId: string;
  totalAmount: string;
}) {
  await prisma.notification.create({
    data: {
      type: "QUOTATION_SUBMITTED",
      recipientType: "USER",
      recipientUserId: params.userId,
      title: "Quotation ready",
      message: `Your quotation is ready. Total: ${params.totalAmount}.`,
      relatedRequestId: params.requestId,
    },
  });

  await sendEmail({
    to: params.userEmail,
    subject: "Quotation ready",
    text: `Your quotation is ready for Request ID: ${params.requestId}. Total amount: ${params.totalAmount}. Please sign in to review and accept.`,
  });
}

export async function notifyPaymentSucceeded(params: {
  requestId: string;
  userId: string;
  userEmail: string;
  adminEmails: string[];
  amount: string;
  paymentRef: string;
}) {
  await prisma.notification.create({
    data: {
      type: "PAYMENT_SUCCEEDED",
      recipientType: "USER",
      recipientUserId: params.userId,
      title: "Payment successful",
      message: `Payment received (${params.amount}). Ref: ${params.paymentRef}.`,
      relatedRequestId: params.requestId,
    },
  });

  const admins = (await prisma.admin.findMany({
    select: { id: true, email: true },
  })) as unknown as AdminLite[];
  await prisma.notification.createMany({
    data: admins.map((a) => ({
      type: "PAYMENT_SUCCEEDED",
      recipientType: "ADMIN",
      recipientAdminId: a.id,
      title: "Payment received",
      message: `Payment received for Request ${params.requestId}. Amount: ${params.amount}. Ref: ${params.paymentRef}.`,
      relatedRequestId: params.requestId,
    })),
  });

  await Promise.all([
    sendEmail({
      to: params.userEmail,
      subject: "Payment successful",
      text: `Payment successful for Request ID: ${params.requestId}. Amount: ${params.amount}. Ref: ${params.paymentRef}.`,
    }),
    ...admins.map((a) =>
      sendEmail({
        to: a.email,
        subject: "Payment received",
        text: `Payment received for Request ID: ${params.requestId}. Amount: ${params.amount}. Ref: ${params.paymentRef}.`,
      })
    ),
  ]);
}
