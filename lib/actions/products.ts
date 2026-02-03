"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";

const db = prisma as unknown as {
  product: {
    create: (args: unknown) => Promise<unknown>;
    update: (args: unknown) => Promise<unknown>;
    upsert: (args: unknown) => Promise<unknown>;
  };
  $transaction: (args: unknown[]) => Promise<unknown>;
};

const upsertProductSchema = z.object({
  id: z.string().optional(),
  partName: z.string().min(1).max(255),
  partDescription: z.string().max(2000).optional().or(z.literal("")),
  partNumber: z.string().min(1).max(64),
  partCategory: z.string().max(255).optional().or(z.literal("")),
  hsnCode: z.string().max(64).optional().or(z.literal("")),
  uom: z.string().max(64).optional().or(z.literal("")),
  quantity: z.coerce.number().int().min(0).max(1_000_000),
  taxRate: z.coerce.number().min(0).max(100),
  buyingPrice: z.coerce.number().min(0).max(1_000_000_000),
  sellingPrice: z.coerce.number().min(0).max(1_000_000_000),
});

const importSchema = z.object({
  products: z
    .array(
      z.object({
        partName: z.string().min(1).max(255),
        partDescription: z.string().max(2000).optional(),
        partNumber: z.string().min(1).max(64),
        partCategory: z.string().max(255).optional(),
        hsnCode: z.string().max(64).optional(),
        uom: z.string().max(64).optional(),
        quantity: z.number().int().min(0).max(1_000_000).optional(),
        taxRate: z.number().min(0).max(100).optional(),
        buyingPrice: z.number().min(0).max(1_000_000_000).optional(),
        sellingPrice: z.number().min(0).max(1_000_000_000).optional(),
      })
    )
    .min(1),
});

export type ProductActionState =
  | { ok: true; saved?: true; imported?: true; count?: number }
  | { ok: false; formError: string };

export async function upsertProduct(
  _prev: ProductActionState,
  formData: FormData
): Promise<ProductActionState> {
  await requireAdmin();

  const parsed = upsertProductSchema.safeParse({
    id: String(formData.get("id") ?? "").trim() || undefined,
    partName: String(formData.get("partName") ?? "").trim(),
    partDescription: String(formData.get("partDescription") ?? "").trim(),
    partNumber: String(formData.get("partNumber") ?? "").trim(),
    partCategory: String(formData.get("partCategory") ?? "").trim(),
    hsnCode: String(formData.get("hsnCode") ?? "").trim(),
    uom: String(formData.get("uom") ?? "").trim(),
    quantity: formData.get("quantity"),
    taxRate: formData.get("taxRate"),
    buyingPrice: formData.get("buyingPrice"),
    sellingPrice: formData.get("sellingPrice"),
  });

  if (!parsed.success) {
    return { ok: false, formError: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const data = parsed.data;

  try {
    if (data.id) {
      await db.product.update({
        where: { id: data.id },
        data: {
          partName: data.partName,
          partDescription: data.partDescription?.trim() ? data.partDescription.trim() : null,
          partNumber: data.partNumber,
          partCategory: data.partCategory?.trim() ? data.partCategory.trim() : null,
          hsnCode: data.hsnCode?.trim() ? data.hsnCode.trim() : null,
          uom: data.uom?.trim() ? data.uom.trim() : null,
          quantity: data.quantity,
          taxRate: data.taxRate,
          buyingPrice: data.buyingPrice,
          sellingPrice: data.sellingPrice,
        },
      });
    } else {
      await db.product.create({
        data: {
          partName: data.partName,
          partDescription: data.partDescription?.trim() ? data.partDescription.trim() : null,
          partNumber: data.partNumber,
          partCategory: data.partCategory?.trim() ? data.partCategory.trim() : null,
          hsnCode: data.hsnCode?.trim() ? data.hsnCode.trim() : null,
          uom: data.uom?.trim() ? data.uom.trim() : null,
          quantity: data.quantity,
          taxRate: data.taxRate,
          buyingPrice: data.buyingPrice,
          sellingPrice: data.sellingPrice,
        },
      });
    }
  } catch (e: unknown) {
    return { ok: false, formError: "Failed to save product (check Part Number uniqueness)." };
  }

  return { ok: true, saved: true };
}

export async function importProducts(
  _prev: ProductActionState,
  formData: FormData
): Promise<ProductActionState> {
  await requireAdmin();

  let products: unknown;
  try {
    products = JSON.parse(String(formData.get("productsJson") ?? "[]"));
  } catch {
    return { ok: false, formError: "Invalid products payload." };
  }

  const parsed = importSchema.safeParse({ products });
  if (!parsed.success) {
    return { ok: false, formError: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const ops = parsed.data.products.map((p) =>
    db.product.upsert({
      where: { partNumber: p.partNumber },
      create: {
        partName: p.partName,
        partDescription: p.partDescription?.trim() ? p.partDescription.trim() : null,
        partNumber: p.partNumber,
        partCategory: p.partCategory?.trim() ? p.partCategory.trim() : null,
        hsnCode: p.hsnCode?.trim() ? p.hsnCode.trim() : null,
        uom: p.uom?.trim() ? p.uom.trim() : null,
        quantity: p.quantity ?? 0,
        taxRate: p.taxRate ?? 0,
        buyingPrice: p.buyingPrice ?? 0,
        sellingPrice: p.sellingPrice ?? 0,
      },
      update: {
        partName: p.partName,
        partDescription: p.partDescription?.trim() ? p.partDescription.trim() : null,
        partCategory: p.partCategory?.trim() ? p.partCategory.trim() : null,
        hsnCode: p.hsnCode?.trim() ? p.hsnCode.trim() : null,
        uom: p.uom?.trim() ? p.uom.trim() : null,
        quantity: p.quantity ?? 0,
        taxRate: p.taxRate ?? 0,
        buyingPrice: p.buyingPrice ?? 0,
        sellingPrice: p.sellingPrice ?? 0,
      },
    })
  );

  await db.$transaction(ops as unknown as unknown[]);

  return { ok: true, imported: true, count: parsed.data.products.length };
}
