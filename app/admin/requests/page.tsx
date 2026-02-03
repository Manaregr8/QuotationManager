import Link from "next/link";
import { requireAdmin } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { StatusBadge } from "@/components/StatusBadge";
import styles from "@/app/dashboard/requests/Requests.module.css";

export default async function AdminRequestsPage() {
  await requireAdmin();

  const requests = (await prisma.request.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      companyName: true,
      emailId: true,
      status: true,
      createdAt: true,
    },
  })) as unknown as Array<{
    id: string;
    companyName: string;
    emailId: string;
    status: "PENDING" | "QUOTED" | "PAID";
    createdAt: Date;
  }>;

  return (
    <Card>
      <CardHeader
        title="Requests"
        subtitle="All client requests"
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
                  <th>Requester</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Link className={styles.rowLink} href={`/admin/requests/${r.id}`}>
                        {r.id.slice(0, 8)}
                      </Link>
                    </td>
                    <td>{r.companyName}</td>
                    <td>{r.emailId}</td>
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
