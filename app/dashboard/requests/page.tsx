import Link from "next/link";
import { requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/StatusBadge";
import styles from "./Requests.module.css";

export default async function RequestsPage() {
  const session = await requireUser();

  const requests = (await prisma.request.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      companyName: true,
      status: true,
      createdAt: true,
    },
  })) as unknown as Array<{
    id: string;
    companyName: string;
    status: "PENDING" | "QUOTED" | "PAID";
    createdAt: Date;
  }>;

  return (
    <Card>
      <CardHeader
        title="Your Requests"
        subtitle="Track status: Pending → Quoted → Paid"
        right={
          <Link href="/dashboard/requests/new">
            <Button variant="primary" size="small">
              New Request
            </Button>
          </Link>
        }
      />

      <CardBody>
        {requests.length === 0 ? (
          <div className="muted">No requests yet.</div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Company</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Link className={styles.rowLink} href={`/dashboard/requests/${r.id}`}>
                        {r.id.slice(0, 8)}
                      </Link>
                    </td>
                    <td>{r.companyName}</td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td>{new Date(r.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
