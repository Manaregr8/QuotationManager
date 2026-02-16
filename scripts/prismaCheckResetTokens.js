const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  await prisma.$connect();

  const total = await prisma.passwordResetToken.count();
  const latest = await prisma.passwordResetToken.findMany({
    orderBy: { createdAt: "desc" },
    take: 5,
    select: {
      id: true,
      role: true,
      createdAt: true,
      expiresAt: true,
      usedAt: true,
      userId: true,
      adminId: true,
    },
  });

  console.log({
    total,
    latest: latest.map((t) => ({
      id: t.id,
      role: t.role,
      createdAt: t.createdAt,
      expiresAt: t.expiresAt,
      usedAt: t.usedAt,
      hasUserId: Boolean(t.userId),
      hasAdminId: Boolean(t.adminId),
    })),
  });
}

main()
  .catch((e) => {
    console.error("prisma_check_failed", e);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await prisma.$disconnect();
    } catch {}
  });
