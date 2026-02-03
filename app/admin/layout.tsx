import Link from "next/link";
import styles from "@/components/Shell.module.css";
import { TopBar } from "@/components/TopBar";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdmin();

  const unreadCount = await prisma.notification.count({
    where: {
      recipientType: "ADMIN",
      recipientAdminId: session.user.id,
      readAt: null,
    },
  });

  return (
    <div className={styles.layout}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          Admin<span className={styles.brandAccent}>Console</span>
        </div>
        <nav className={styles.nav}>
          <Link className={styles.link} href="/admin">
            Overview
          </Link>
          <Link className={styles.link} href="/admin/requests">
            Requests
          </Link>
          <Link className={styles.link} href="/admin/products">
            My Products
          </Link>
        </nav>
      </aside>

      <div className={styles.main}>
        <TopBar
          title="Admin Dashboard"
          subtitle={session.user.email ?? ""}
          unreadCount={unreadCount}
        />
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
