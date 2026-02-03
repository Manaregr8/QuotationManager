import Link from "next/link";
import { requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { markUserNotificationsRead } from "@/lib/actions/notifications";
import styles from "./requests/Requests.module.css";
import pageStyles from "./Dashboard.module.css";

export default async function DashboardHome() {
  const session = await requireUser();

  const [total, pending, quoted, paid, recentNotifs] = await Promise.all([
    prisma.request.count({ where: { userId: session.user.id } }),
    prisma.request.count({ where: { userId: session.user.id, status: "PENDING" } }),
    prisma.request.count({ where: { userId: session.user.id, status: "QUOTED" } }),
    prisma.request.count({ where: { userId: session.user.id, status: "PAID" } }),
    prisma.notification.findMany({
      where: { recipientType: "USER", recipientUserId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, title: true, message: true, createdAt: true, readAt: true, relatedRequestId: true },
    }),
  ]);

  const typedNotifs = recentNotifs as unknown as Array<{
    id: string;
    title: string;
    message: string;
    createdAt: Date;
    readAt: Date | null;
    relatedRequestId: string | null;
  }>;

  return (
    <div className={pageStyles.stack}>
      <Card>
        <CardHeader
          title="Overview"
          subtitle="Request counts and recent activity"
          right={
            <Link href="/dashboard/requests/new">
              <Button variant="primary">Create Request</Button>
            </Link>
          }
        />
        <CardBody>
          <div className={styles.kpis}>
            <div className={styles.kpi}>
              <div className={styles.kpiLabel}>Total Requests</div>
              <div className={styles.kpiValue}>{total}</div>
            </div>
            <div className={styles.kpi}>
              <div className={styles.kpiLabel}>Pending</div>
              <div className={styles.kpiValue}>{pending}</div>
            </div>
            <div className={styles.kpi}>
              <div className={styles.kpiLabel}>Quoted</div>
              <div className={styles.kpiValue}>{quoted}</div>
            </div>
            <div className={styles.kpi}>
              <div className={styles.kpiLabel}>Paid</div>
              <div className={styles.kpiValue}>{paid}</div>
            </div>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Activity"
          subtitle="In-app notifications"
          right={
            <form action={markUserNotificationsRead}>
              <Button variant="default">Mark all read</Button>
            </form>
          }
        />
        <CardBody>
          {typedNotifs.length === 0 ? (
            <div className="muted">No activity yet.</div>
          ) : (
            <div className={pageStyles.activityList}>
              {typedNotifs.map((n) => (
                <div
                  key={n.id}
                  className={[pageStyles.notif, n.readAt ? "" : pageStyles.unread].join(
                    " "
                  )}
                >
                  <div className={pageStyles.title}>{n.title}</div>
                  <div className={"muted " + pageStyles.message}>
                    {n.message}
                  </div>
                  <div className={"muted " + pageStyles.meta}>
                    {new Date(n.createdAt).toLocaleString()}
                    {n.relatedRequestId ? (
                      <>
                        {" · "}
                        <Link
                          href={`/dashboard/requests/${n.relatedRequestId}`}
                          className={pageStyles.link}
                        >
                          View request
                        </Link>
                      </>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
