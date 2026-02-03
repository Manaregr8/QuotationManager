import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { StatusBadge } from "@/components/StatusBadge";
import { AdminQuotationForm } from "@/components/AdminQuotationForm";
import styles from "@/app/dashboard/requests/Requests.module.css";
import pageStyles from "../AdminRequestDetail.module.css";

function money(v: any) {
  return `₹${Number(v).toFixed(2)}`;
}

export default async function AdminRequestDetail({
  params,
}: {
  params: { id?: string } | Promise<{ id?: string }>;
}) {
  await requireAdmin();

  const resolvedParams = await Promise.resolve(params as any);
  const id = resolvedParams?.id;
  if (!id) return notFound();

  const req = await prisma.request.findUnique({
    where: { id },
    include: {
      user: true,
      parts: { orderBy: { createdAt: "asc" } },
      quotation: true,
      payment: true,
    },
  });

  if (!req) return notFound();

  const db = prisma as unknown as {
    product: { findMany: (args: unknown) => Promise<unknown> };
  };

  const products = (await db.product.findMany({
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      partName: true,
      partNumber: true,
      taxRate: true,
      sellingPrice: true,
    },
  })) as any;

  return (
    <div className={pageStyles.stack}>
      <Card>
        <CardHeader
          title={`Request ${req.id.slice(0, 8)}`}
          subtitle={`${req.companyName} · ${req.emailId} · User: ${req.user.email}`}
          right={<StatusBadge status={req.status} />}
        />
        <CardBody>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Part</th>
                  <th>Image</th>
                  <th>Description</th>
                  <th>Qty</th>
                  <th>Unit</th>
                  <th>Unit Price</th>
                </tr>
              </thead>
              <tbody>
                {(req.parts as unknown as Array<{ id: string; partName: string; description: string | null; quantity: number; unit: string | null; unitPrice: unknown | null; imageUrl?: string | null }>).map((p) => (
                  <tr key={p.id}>
                    <td>{p.partName}</td>
                    <td>
                      {p.imageUrl ? (
                        <a href={p.imageUrl} target="_blank" rel="noreferrer">
                          <img
                            className={styles.thumb}
                            src={p.imageUrl}
                            alt={`${p.partName} image`}
                            loading="lazy"
                          />
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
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

      <Card>
        <CardHeader
          title="Generate quotation"
          subtitle="Set per-part price, tax, discount, and notes"
        />
        <CardBody>
          <AdminQuotationForm
            requestId={req.id}
            parts={(req.parts as unknown as Array<{ id: string; partName: string; description: string | null; quantity: number; unit: string | null; unitPrice: any | null }>).map((p) => ({
              id: p.id,
              partName: p.partName,
              description: p.description ?? null,
              quantity: p.quantity,
              unit: p.unit ?? null,
              unitPrice: p.unitPrice ? p.unitPrice.toString() : null,
            }))}
            products={(products as unknown as Array<{ id: string; partName: string; partNumber: string; taxRate: any; sellingPrice: any }>).map((p) => ({
              id: p.id,
              partName: p.partName,
              partNumber: p.partNumber,
              taxRate: p.taxRate ? p.taxRate.toString() : "18",
              sellingPrice: p.sellingPrice ? p.sellingPrice.toString() : "0",
            }))}
            defaultGstPercent={req.quotation?.gstPercent?.toString() ?? "18"}
            defaultDiscountAmount={req.quotation?.discountAmount?.toString() ?? "0"}
            defaultNotes={req.quotation?.notes ?? ""}
          />
        </CardBody>
      </Card>

      {req.quotation ? (
        <Card>
          <CardHeader title="Current totals" subtitle="Computed breakdown" />
          <CardBody>
            <div className={pageStyles.sectionGrid}>
              <div>
                <strong>Subtotal:</strong> {money(req.quotation.subtotal)}
              </div>
              <div>
                <strong>GST:</strong> {money(req.quotation.gstAmount)}
              </div>
              <div>
                <strong>Total:</strong> {money(req.quotation.totalAmount)}
              </div>
              <div className="muted">
                Status will be set to Quoted when you generate quotation.
              </div>
            </div>
          </CardBody>
        </Card>
      ) : null}

      {req.payment ? (
        <Card>
          <CardHeader title="Payment" subtitle="Payment details" />
          <CardBody>
            <div className={pageStyles.sectionGrid}>
              <div>
                <strong>Amount:</strong> {money(req.payment.amount)}
              </div>
              <div>
                <strong>Reference ID:</strong> {req.payment.providerRef}
              </div>
              <div className="muted">
                Paid on {new Date(req.payment.createdAt).toLocaleString()}.
              </div>
            </div>
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
