import { requireAdmin } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { markAdminNotificationsRead } from "@/lib/actions/notifications";
import styles from "@/app/dashboard/requests/Requests.module.css";
import pageStyles from "./Admin.module.css";

function money(v: any) {
  return `₹${Number(v).toFixed(2)}`;
}

export default async function AdminHome() {
  const session = await requireAdmin();

  const [totalUsers, totalRequests, pendingQuotations, revenueAgg, recentNotifs] =
    await Promise.all([
      prisma.user.count(),
      prisma.request.count(),
      prisma.request.count({ where: { status: "PENDING" } }),
      prisma.payment.aggregate({ _sum: { amount: true } }),
      prisma.notification.findMany({
        where: { recipientType: "ADMIN", recipientAdminId: session.user.id },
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

  const revenue = revenueAgg._sum.amount ?? 0;

  return (
    <div className={pageStyles.stack}>
      <Card>
        <CardHeader
          title="Overview"
          subtitle="Users, requests, pending quotations, and revenue"
        />
        <CardBody>
          <div className={styles.kpis}>
            <div className={styles.kpi}>
              <div className={styles.kpiLabel}>Total Users</div>
              <div className={styles.kpiValue}>{totalUsers}</div>
            </div>
            <div className={styles.kpi}>
              <div className={styles.kpiLabel}>Total Requests</div>
              <div className={styles.kpiValue}>{totalRequests}</div>
            </div>
            <div className={styles.kpi}>
              <div className={styles.kpiLabel}>Pending Quotations</div>
              <div className={styles.kpiValue}>{pendingQuotations}</div>
            </div>
            <div className={styles.kpi}>
              <div className={styles.kpiLabel}>Revenue Summary</div>
              <div className={styles.kpiValue}>{money(revenue)}</div>
            </div>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Activity"
          subtitle="In-app notifications"
          right={
            <form action={markAdminNotificationsRead}>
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
                        <a href={`/admin/requests/${n.relatedRequestId}`} className={pageStyles.link}>
                          View request
                        </a>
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
