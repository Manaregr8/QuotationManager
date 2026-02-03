import { requireAdmin } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import ProductsClient from "./ProductsClient";

export default async function AdminProductsPage() {
  await requireAdmin();

  const db = prisma as unknown as {
    product: { findMany: (args: unknown) => Promise<unknown> };
  };

  const products = (await db.product.findMany({
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      partName: true,
      partDescription: true,
      partNumber: true,
      partCategory: true,
      hsnCode: true,
      uom: true,
      quantity: true,
      taxRate: true,
      buyingPrice: true,
      sellingPrice: true,
    },
  })) as Array<{
    id: string;
    partName: string;
    partDescription: string | null;
    partNumber: string;
    partCategory: string | null;
    hsnCode: string | null;
    uom: string | null;
    quantity: number;
    taxRate: any;
    buyingPrice: any;
    sellingPrice: any;
  }>;

  const safeProducts = products.map((p) => ({
    id: p.id,
    partName: p.partName,
    partDescription: p.partDescription,
    partNumber: p.partNumber,
    partCategory: p.partCategory,
    hsnCode: p.hsnCode,
    uom: p.uom,
    quantity: p.quantity,
    taxRate: p.taxRate?.toString?.() ?? String(p.taxRate ?? 0),
    buyingPrice: p.buyingPrice?.toString?.() ?? String(p.buyingPrice ?? 0),
    sellingPrice: p.sellingPrice?.toString?.() ?? String(p.sellingPrice ?? 0),
  }));

  return <ProductsClient products={safeProducts} />;
}
