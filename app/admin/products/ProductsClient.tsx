"use client";

import { useActionState, useMemo, useState, useEffect, startTransition } from "react";
import { useRouter } from "next/navigation";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { InputField, TextAreaField } from "@/components/ui/Input";
import styles from "@/app/dashboard/requests/Requests.module.css";
import pageStyles from "./Products.module.css";
import {
  importProducts,
  upsertProduct,
  type ProductActionState,
} from "@/lib/actions/products";
import { parseProductsFromFile } from "@/utils/excel";

type ProductRow = {
  id: string;
  partName: string;
  partDescription: string | null;
  partNumber: string;
  partCategory: string | null;
  hsnCode: string | null;
  uom: string | null;
  quantity: number;
  taxRate: string;
  buyingPrice: string;
  sellingPrice: string;
};

type FormState = {
  id: string;
  partName: string;
  partDescription: string;
  partNumber: string;
  partCategory: string;
  hsnCode: string;
  uom: string;
  quantity: string;
  taxRate: string;
  buyingPrice: string;
  sellingPrice: string;
};

function toForm(p?: ProductRow): FormState {
  return {
    id: p?.id ?? "",
    partName: p?.partName ?? "",
    partDescription: p?.partDescription ?? "",
    partNumber: p?.partNumber ?? "",
    partCategory: p?.partCategory ?? "",
    hsnCode: p?.hsnCode ?? "",
    uom: p?.uom ?? "",
    quantity: String(p?.quantity ?? 0),
    taxRate: p?.taxRate ?? "0",
    buyingPrice: p?.buyingPrice ?? "0",
    sellingPrice: p?.sellingPrice ?? "0",
  };
}

export default function ProductsClient({ products }: { products: ProductRow[] }) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(() => toForm());
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [saveState, saveAction, saving] = useActionState<ProductActionState, FormData>(
    upsertProduct,
    { ok: true }
  );

  const [importState, importAction, importing] = useActionState<
    ProductActionState,
    FormData
  >(importProducts, { ok: true });

  useEffect(() => {
    if (saveState.ok === true && saveState.saved) {
      setForm(toForm());
      router.refresh();
    }
  }, [saveState, router]);

  useEffect(() => {
    if (importState.ok === true && importState.imported) {
      router.refresh();
    }
  }, [importState, router]);

  const productsJson = useMemo(() => "[]", []);

  async function onImportFile(file: File | null) {
    setUploadError(null);
    if (!file) return;

    try {
      const parsed = await parseProductsFromFile(file);
      if (parsed.length === 0) {
        setUploadError(
          "No products found. Ensure the Excel has Part Name and Part Number columns."
        );
        return;
      }

      const fd = new FormData();
      fd.set("productsJson", JSON.stringify(parsed));
      // Fire server action manually
      startTransition(() => {
        importAction(fd);
      });
    } catch {
      setUploadError("Failed to parse the file. Please upload a valid .xlsx or .csv.");
    }
  }

  function currency(v: any) {
    const n = Number(v);
    if (!Number.isFinite(n)) return "—";
    return `₹${n.toFixed(2)}`;
  }

  return (
    <div className={pageStyles.stack}>
      <Card>
        <CardHeader
          title="My Products"
          subtitle="Manage product catalog (manual + Excel)"
        />
        <CardBody>
          {saveState.ok === false ? (
            <div className={styles.notice}>{saveState.formError}</div>
          ) : null}
          {saveState.ok === true && saveState.saved ? (
            <div className={styles.notice}>Saved.</div>
          ) : null}

          <form className={pageStyles.stack} action={saveAction}>
            <input type="hidden" name="id" value={form.id} readOnly />

            <div className={pageStyles.formGrid}>
              <InputField
                label="Part Name"
                name="partName"
                value={form.partName}
                onChange={(e) => setForm((f) => ({ ...f, partName: e.target.value }))}
                required
              />
              <InputField
                label="Part Number"
                name="partNumber"
                value={form.partNumber}
                onChange={(e) => setForm((f) => ({ ...f, partNumber: e.target.value }))}
                required
              />
              <InputField
                label="Part Category"
                name="partCategory"
                value={form.partCategory}
                onChange={(e) => setForm((f) => ({ ...f, partCategory: e.target.value }))}
              />

              <InputField
                label="HSN Code"
                name="hsnCode"
                value={form.hsnCode}
                onChange={(e) => setForm((f) => ({ ...f, hsnCode: e.target.value }))}
              />
              <InputField
                label="UOM"
                name="uom"
                value={form.uom}
                onChange={(e) => setForm((f) => ({ ...f, uom: e.target.value }))}
              />
              <InputField
                label="Quantity"
                name="quantity"
                inputMode="numeric"
                value={form.quantity}
                onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
                required
              />

              <InputField
                label="Tax Rate"
                name="taxRate"
                inputMode="decimal"
                value={form.taxRate}
                onChange={(e) => setForm((f) => ({ ...f, taxRate: e.target.value }))}
                required
              />
              <InputField
                label="Buying Price"
                name="buyingPrice"
                inputMode="decimal"
                value={form.buyingPrice}
                onChange={(e) => setForm((f) => ({ ...f, buyingPrice: e.target.value }))}
                required
              />
              <InputField
                label="Selling Price"
                name="sellingPrice"
                inputMode="decimal"
                value={form.sellingPrice}
                onChange={(e) => setForm((f) => ({ ...f, sellingPrice: e.target.value }))}
                required
              />
            </div>

            <TextAreaField
              label="Part Description"
              name="partDescription"
              value={form.partDescription}
              onChange={(e) => setForm((f) => ({ ...f, partDescription: e.target.value }))}
              placeholder="Optional"
            />

            <div className={pageStyles.actions}>
              {form.id ? (
                <Button
                  type="button"
                  variant="default"
                  onClick={() => setForm(toForm())}
                >
                  Cancel
                </Button>
              ) : null}
              <Button variant="primary" type="submit" disabled={saving}>
                {saving ? "Saving…" : form.id ? "Update" : "Add"}
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Import from Excel" subtitle="Upload .xlsx or .csv" />
        <CardBody>
          {uploadError ? <div className={styles.notice}>{uploadError}</div> : null}
          {importState.ok === false ? (
            <div className={styles.notice}>{importState.formError}</div>
          ) : null}
          {importState.ok === true && importState.imported ? (
            <div className={styles.notice}>Imported {importState.count} products.</div>
          ) : null}

          <div className={pageStyles.smallNote}>
            Excel must contain at least Part Name and Part Number.
          </div>
          <input
            type="file"
            accept=".xlsx,.csv"
            onChange={(e) => onImportFile(e.target.files?.[0] ?? null)}
            disabled={importing}
          />

          {/* keep a stable memo ref to avoid React warnings in some browsers */}
          <input type="hidden" value={productsJson} readOnly />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Products" subtitle={`Total: ${products.length}`} />
        <CardBody>
          {products.length === 0 ? (
            <div className="muted">No products yet.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Part Name</th>
                    <th>Part Description</th>
                    <th>Part Number</th>
                    <th>Part Category</th>
                    <th>HSN Code</th>
                    <th>UOM</th>
                    <th>Quantity</th>
                    <th>Tax Rate</th>
                    <th>Buying Price</th>
                    <th>Selling Price</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td>{p.partName}</td>
                      <td>{p.partDescription ?? "—"}</td>
                      <td>{p.partNumber}</td>
                      <td>{p.partCategory ?? "—"}</td>
                      <td>{p.hsnCode ?? "—"}</td>
                      <td>{p.uom ?? "—"}</td>
                      <td>{p.quantity}</td>
                      <td>{p.taxRate}</td>
                      <td>{currency(p.buyingPrice)}</td>
                      <td>{currency(p.sellingPrice)}</td>
                      <td>
                        <Button
                          type="button"
                          variant="default"
                          size="small"
                          onClick={() => setForm(toForm(p))}
                        >
                          Edit
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
