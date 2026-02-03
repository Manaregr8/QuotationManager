"use server";

import { prisma } from "@/lib/prisma";
import { requireUser, requireAdmin } from "@/lib/guards";

export async function markUserNotificationsRead() {
  const session = await requireUser();
  await prisma.notification.updateMany({
    where: {
      recipientType: "USER",
      recipientUserId: session.user.id,
      readAt: null,
    },
    data: { readAt: new Date() },
  });
}

export async function markAdminNotificationsRead() {
  const session = await requireAdmin();
  await prisma.notification.updateMany({
    where: {
      recipientType: "ADMIN",
      recipientAdminId: session.user.id,
      readAt: null,
    },
    data: { readAt: new Date() },
  });
}
