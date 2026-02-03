import Link from "next/link";
import styles from "@/components/Shell.module.css";
import { TopBar } from "@/components/TopBar";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/guards";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireUser();

  const unreadCount = await prisma.notification.count({
    where: {
      recipientType: "USER",
      recipientUserId: session.user.id,
      readAt: null,
    },
  });

  return (
    <div className={styles.layout}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          Quotation<span className={styles.brandAccent}>Pro</span>
        </div>
        <nav className={styles.nav}>
          <Link className={styles.link} href="/dashboard">
            Overview
          </Link>
          <Link className={styles.link} href="/dashboard/requests">
            Requests
          </Link>
          <Link className={styles.link} href="/dashboard/requests/new">
            New Request
          </Link>
        </nav>
      </aside>

      <div className={styles.main}>
        <TopBar
          title="Client Dashboard"
          subtitle={session.user.email ?? ""}
          unreadCount={unreadCount}
        />
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
