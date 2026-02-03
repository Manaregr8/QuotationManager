import { notFound } from "next/navigation";
import { requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { StatusBadge } from "@/components/StatusBadge";
import { UserQuoteActions } from "@/components/UserQuoteActions";
import styles from "../Requests.module.css";
import pageStyles from "../RequestDetail.module.css";

function money(v: any) {
  return `₹${Number(v).toFixed(2)}`;
}

export default async function RequestDetailPage({
  params,
}: {
  params: { id?: string } | Promise<{ id?: string }>;
}) {
  const session = await requireUser();
  const resolvedParams = await Promise.resolve(params as any);
  const id = resolvedParams?.id;
  if (!id) return notFound();

  const req = await prisma.request.findFirst({
    where: { id, userId: session.user.id },
    include: {
      parts: { orderBy: { createdAt: "asc" } },
      quotation: true,
      payment: true,
    },
  });

  if (!req) return notFound();

  const subtotal = req.quotation?.subtotal ?? 0;
  const gstAmount = req.quotation?.gstAmount ?? 0;
  const total = req.quotation?.totalAmount ?? 0;

  return (
    <div className={pageStyles.stack}>
      <Card>
        <CardHeader
          title={`Request ${req.id.slice(0, 8)}`}
          subtitle={`${req.companyName} · ${req.emailId}`}
          right={<StatusBadge status={req.status} />}
        />
        <CardBody>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Part</th>
                  <th>Description</th>
                  <th>Qty</th>
                  <th>Unit</th>
                  <th>Unit Price</th>
                </tr>
              </thead>
              <tbody>
                {(req.parts as unknown as Array<{ id: string; partName: string; description: string | null; quantity: number; unit: string | null; unitPrice: unknown | null }>).map((p) => (
                  <tr key={p.id}>
                    <td>{p.partName}</td>
                    <td>{p.description ?? "—"}</td>
                    <td>{p.quantity}</td>
                    <td>{p.unit ?? "—"}</td>
                    <td>{p.unitPrice ? money(p.unitPrice) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>

      {req.status === "PENDING" ? (
        <Card>
          <CardHeader title="Quotation" subtitle="Waiting for admin pricing" />
          <CardBody>
            <div className="muted">
              Your request is pending. You will be notified when the quotation is ready.
            </div>
          </CardBody>
        </Card>
      ) : null}

      {req.status === "QUOTED" && req.quotation ? (
        <Card>
          <CardHeader title="Quotation" subtitle="Review breakdown and accept" />
          <CardBody>
            <div className={pageStyles.breakdown}>
              <div className={styles.tableWrap}>
                <table className={styles.table + " " + pageStyles.totalsTable}>
                  <tbody>
                    <tr>
                      <th>Subtotal</th>
                      <td>{money(subtotal)}</td>
                    </tr>
                    <tr>
                      <th>GST</th>
                      <td>{money(gstAmount)}</td>
                    </tr>
                    <tr>
                      <th>Final Amount</th>
                      <td className={pageStyles.totalValue}>{money(total)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {req.quotation.notes ? (
                <div className="muted">Notes: {req.quotation.notes}</div>
              ) : null}

              <UserQuoteActions
                requestId={req.id}
                accepted={!!req.quotation.acceptedAt}
                paid={!!req.payment}
              />
            </div>
          </CardBody>
        </Card>
      ) : null}

      {req.status === "PAID" && req.payment ? (
        <Card>
          <CardHeader title="Payment" subtitle="Payment details" />
          <CardBody>
            <div className={pageStyles.paidGrid}>
              <div>
                <strong>Amount:</strong> {money(req.payment.amount)}
              </div>
              <div>
                <strong>Reference ID:</strong> {req.payment.providerRef}
              </div>
              <div className="muted">
                Payment recorded on {new Date(req.payment.createdAt).toLocaleString()}.
              </div>
            </div>
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
