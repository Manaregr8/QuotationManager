"use client";

import { useActionState, useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createRequest, type CreateRequestState } from "@/lib/actions/requests";
import { parsePartsFromFile, type ParsedPart } from "@/utils/excel";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/Input";
import styles from "../Requests.module.css";

const initialState: CreateRequestState = { ok: false };

type PartDraft = {
  partName: string;
  description: string;
  unit: string;
  quantity: string;
  imageUrl: string;
  imageUploading: boolean;
  imageError: string;
};

function toDraft(p?: ParsedPart): PartDraft {
  return {
    partName: p?.partName ?? "",
    description: p?.description ?? "",
    unit: p?.unit ?? "",
    quantity: String(p?.quantity ?? 1),
    imageUrl: "",
    imageUploading: false,
    imageError: "",
  };
}

export default function NewRequestPage() {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(createRequest, initialState);

  const [parts, setParts] = useState<PartDraft[]>([toDraft()]);
  const [fileError, setFileError] = useState<string | null>(null);

  useEffect(() => {
    if (state.ok) router.push(`/dashboard/requests/${state.requestId}`);
  }, [state, router]);

  const partsJson = useMemo(() => {
    return JSON.stringify(
      parts
        .map((p) => ({
          partName: p.partName.trim(),
          description: p.description.trim(),
          unit: p.unit.trim(),
          quantity: p.quantity,
          imageUrl: p.imageUrl.trim() || undefined,
        }))
        .filter((p) => p.partName.length > 0)
    );
  }, [parts]);

  const fieldErrors = state.ok ? {} : state.fieldErrors ?? {};

  async function onFileChange(file: File | null) {
    setFileError(null);
    if (!file) return;

    try {
      const parsed = await parsePartsFromFile(file);
      if (parsed.length === 0) {
        setFileError("No parts found in the uploaded file.");
        return;
      }
      setParts(parsed.map((p) => toDraft(p)));
    } catch {
      setFileError("Failed to parse the file. Please upload a valid .xlsx or .csv.");
    }
  }

  async function uploadPartImage(partIndex: number, file: File | null) {
    if (!file) return;

    setParts((cur) => {
      const copy = [...cur];
      copy[partIndex] = {
        ...copy[partIndex],
        imageUploading: true,
        imageError: "",
      };
      return copy;
    });

    try {
      const fd = new FormData();
      fd.set("image", file);

      const res = await fetch("/api/uploads/imgbb", {
        method: "POST",
        body: fd,
      });

      const json = (await res.json().catch(() => null)) as
        | { ok: true; url: string }
        | { ok: false; error: string }
        | null;

      if (!res.ok || !json || json.ok !== true) {
        const err = (json as any)?.error || "Failed to upload image.";
        setParts((cur) => {
          const copy = [...cur];
          copy[partIndex] = {
            ...copy[partIndex],
            imageUploading: false,
            imageError: err,
          };
          return copy;
        });
        return;
      }

      setParts((cur) => {
        const copy = [...cur];
        copy[partIndex] = {
          ...copy[partIndex],
          imageUploading: false,
          imageError: "",
            imageUrl: json.url,
        };
        return copy;
      });
    } catch {
      setParts((cur) => {
        const copy = [...cur];
        copy[partIndex] = {
          ...copy[partIndex],
          imageUploading: false,
          imageError: "Failed to upload image.",
        };
        return copy;
      });
    }
  }

  return (
    <div className={styles.grid}>
      <Card>
        <CardHeader
          title="New Material / Parts Request"
          subtitle="Add parts manually or upload Excel/CSV"
        />
        <CardBody>
          <form action={formAction}>
            <input type="hidden" name="partsJson" value={partsJson} readOnly />

            <div className={styles.stack12}>
              <div className={styles.fileRow}>
                <div>
                  <div className={styles.sectionTitle}>Bulk upload</div>
                  <div className={styles.fileHint}>
                    Upload .xlsx or .csv. Columns are auto-mapped.
                  </div>
                  {fileError ? <div className={styles.notice}>{fileError}</div> : null}
                </div>
                <input
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
                />
              </div>

              <div className={styles.rowBetween}>
                <div className={styles.sectionTitle}>Parts</div>
                <Button
                  type="button"
                  variant="primary"
                  size="small"
                  onClick={() => setParts((p) => [...p, toDraft()])}
                >
                  + Add Part
                </Button>
              </div>

              {fieldErrors.parts ? (
                <div className={styles.notice}>{fieldErrors.parts}</div>
              ) : null}

              <div className={styles.parts}>
                {parts.map((p, idx) => (
                  <div key={idx} className={styles.partRow}>
                    <div className={styles.partFields}>
                      <InputField
                        label={`Part Name #${idx + 1}`}
                        value={p.partName}
                        onChange={(e) =>
                          setParts((cur) => {
                            const copy = [...cur];
                            copy[idx] = { ...copy[idx], partName: e.target.value };
                            return copy;
                          })
                        }
                        placeholder="Part name"
                      />
                      <InputField
                        label="Description (optional)"
                        value={p.description}
                        onChange={(e) =>
                          setParts((cur) => {
                            const copy = [...cur];
                            copy[idx] = { ...copy[idx], description: e.target.value };
                            return copy;
                          })
                        }
                        placeholder="Optional details"
                      />
                      <InputField
                        label="Quantity"
                        inputMode="numeric"
                        value={p.quantity}
                        onChange={(e) =>
                          setParts((cur) => {
                            const copy = [...cur];
                            copy[idx] = { ...copy[idx], quantity: e.target.value };
                            return copy;
                          })
                        }
                        placeholder="1"
                      />
                      <InputField
                        label="Unit (optional)"
                        value={p.unit}
                        onChange={(e) =>
                          setParts((cur) => {
                            const copy = [...cur];
                            copy[idx] = { ...copy[idx], unit: e.target.value };
                            return copy;
                          })
                        }
                        placeholder="pcs / kg / m"
                      />

                      <div>
                        <div className={styles.sectionTitle}>Image (optional)</div>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={(e) =>
                            uploadPartImage(idx, e.target.files?.[0] ?? null)
                          }
                          disabled={p.imageUploading}
                        />
                        {p.imageUploading ? (
                          <div className={styles.fileHint}>Uploading…</div>
                        ) : null}
                        {p.imageError ? (
                          <div className={styles.notice}>{p.imageError}</div>
                        ) : null}
                        {p.imageUrl ? (
                          <div className={styles.fileHint}>Uploaded.</div>
                        ) : null}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="danger"
                      size="small"
                      onClick={() =>
                        setParts((cur) => cur.filter((_, i) => i !== idx))
                      }
                      disabled={parts.length === 1}
                      className={styles.removeBtn}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>

              {state.ok === false && state.formError ? (
                <div className={styles.notice}>{state.formError}</div>
              ) : null}

              <div className={styles.rowEnd}>
                <Button variant="primary" type="submit" disabled={pending}>
                  {pending ? "Submitting…" : "Submit Request"}
                </Button>
              </div>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="What happens next" subtitle="Request lifecycle" />
        <CardBody>
          <div className={styles.helpList}>
            <div>
              <strong className={styles.helpStrong}>Pending:</strong> Admin reviews parts.
            </div>
            <div>
              <strong className={styles.helpStrong}>Quoted:</strong> You review quotation and accept.
            </div>
            <div>
              <strong className={styles.helpStrong}>Paid:</strong> Payment recorded and confirmed.
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
