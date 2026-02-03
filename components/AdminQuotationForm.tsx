"use client";

import { useActionState, useMemo, useState } from "react";
import { generateQuotation, type AdminQuoteState } from "@/lib/actions/admin";
import { InputField, SelectField, TextAreaField } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import styles from "./AdminQuotationForm.module.css";

export function AdminQuotationForm({
  requestId,
  parts,
  products,
  defaultGstPercent,
  defaultDiscountAmount,
  defaultNotes,
}: {
  requestId: string;
  parts: Array<{
    id: string;
    partName: string;
    description: string | null;
    quantity: number;
    unit: string | null;
    unitPrice: string | null;
  }>;
  products: Array<{
    id: string;
    partName: string;
    partNumber: string;
    sellingPrice: string;
    taxRate: string;
  }>;
  defaultGstPercent: string;
  defaultDiscountAmount: string;
  defaultNotes: string;
}) {
  const [gstPercent, setGstPercent] = useState(defaultGstPercent);
  const [discountAmount, setDiscountAmount] = useState(defaultDiscountAmount);
  const [notes, setNotes] = useState(defaultNotes);

  const [priceMap, setPriceMap] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const p of parts) out[p.id] = p.unitPrice ?? "";
    return out;
  });

  const [productPick, setProductPick] = useState<Record<string, string>>({});

  const partPricesJson = useMemo(() => {
    const obj: Record<string, number> = {};
    for (const [id, v] of Object.entries(priceMap)) {
      obj[id] = Number(v || 0);
    }
    return JSON.stringify(obj);
  }, [priceMap]);

  const [state, formAction, pending] = useActionState<AdminQuoteState, FormData>(
    generateQuotation,
    { ok: true }
  );

  return (
    <form className={styles.grid} action={formAction}>
      <input type="hidden" name="requestId" value={requestId} readOnly />
      <input type="hidden" name="partPricesJson" value={partPricesJson} readOnly />

      {state.ok === false ? <div className={styles.notice}>{state.formError}</div> : null}
      {state.ok === true && state.saved && !pending ? (
        <div className={styles.notice + " " + styles.success}>
          Quotation saved and user notified.
        </div>
      ) : null}

      <div className={styles.sectionTitle}>Part pricing</div>
      {parts.map((p) => (
        <div key={p.id} className={styles.partRow}>
          <InputField
            label="Part"
            value={p.description ? `${p.partName} — ${p.description}` : p.partName}
            readOnly
          />
          <SelectField
            label="My Products (optional)"
            value={productPick[p.id] ?? ""}
            onChange={(e) => {
              const nextId = e.target.value;
              setProductPick((m) => ({ ...m, [p.id]: nextId }));
              const hit = products.find((x) => x.id === nextId);
              if (hit) {
                setPriceMap((m) => ({ ...m, [p.id]: hit.sellingPrice }));
                setGstPercent(hit.taxRate);
              }
            }}
          >
            <option value="">Select product…</option>
            {products.map((prod) => (
              <option key={prod.id} value={prod.id}>
                {prod.partName} ({prod.partNumber})
              </option>
            ))}
          </SelectField>
          <InputField
            label="Qty / Unit"
            value={p.unit ? `${p.quantity} ${p.unit}` : String(p.quantity)}
            readOnly
          />
          <InputField
            label="Unit Price (₹)"
            inputMode="decimal"
            value={priceMap[p.id] ?? ""}
            onChange={(e) =>
              setPriceMap((m) => ({ ...m, [p.id]: e.target.value }))
            }
            placeholder="0"
            required
          />
        </div>
      ))}

      <div className={styles.split}>
        <InputField
          label="GST %"
          name="gstPercent"
          inputMode="decimal"
          value={gstPercent}
          onChange={(e) => setGstPercent(e.target.value)}
          placeholder="0"
          required
        />
        <InputField
          label="Discount Amount (₹)"
          name="discountAmount"
          inputMode="decimal"
          value={discountAmount}
          onChange={(e) => setDiscountAmount(e.target.value)}
          placeholder="0"
          required
        />
      </div>

      <TextAreaField
        label="Notes"
        name="notes"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Optional notes for the customer"
      />

      <div className={styles.actions}>
        <Button variant="primary" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Generate quotation"}
        </Button>
      </div>
    </form>
  );
}
