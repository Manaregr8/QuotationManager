import * as XLSX from "xlsx";

function normalizeKey(key: string) {
  return key
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function pickPartNameKey(keys: string[]) {
  const normalized = keys.map((k) => ({ key: k, n: normalizeKey(k) }));

  const candidates = [
    "part name",
    "part",
    "partname",
    "item",
    "item name",
    "material",
    "material name",
  ];

  for (const cand of candidates) {
    const hit = normalized.find((k) => k.n === cand);
    if (hit) return hit.key;
  }

  // Fallback: first column
  return keys[0];
}

export type ParsedPart = {
  partName: string;
  description?: string;
  unit?: string;
  quantity?: number;
};

export type ParsedProduct = {
  partName: string;
  partDescription?: string;
  partNumber: string;
  partCategory?: string;
  hsnCode?: string;
  uom?: string;
  quantity?: number;
  taxRate?: number;
  buyingPrice?: number;
  sellingPrice?: number;
};

function pickKey(keys: string[], candidates: string[]) {
  const normalized = keys.map((k) => ({ key: k, n: normalizeKey(k) }));
  for (const cand of candidates) {
    const hit = normalized.find((k) => k.n === cand);
    if (hit) return hit.key;
  }
  return null;
}

function coerceQuantity(v: unknown) {
  const n = Number(String(v ?? "").trim());
  if (!Number.isFinite(n)) return 1;
  const int = Math.floor(n);
  return int >= 1 ? int : 1;
}

export async function parsePartsFromFile(file: File): Promise<ParsedPart[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const sheet = wb.Sheets[wb.SheetNames[0] ?? ""]; 
  if (!sheet) return [];

  const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, {
    defval: "",
  });

  if (rows.length === 0) return [];

  const keys = Object.keys(rows[0] ?? {});
  if (keys.length === 0) return [];

  const partKey = pickPartNameKey(keys);

  const descKey = pickKey(keys, [
    "description",
    "desc",
    "part description",
    "item description",
    "details",
    "spec",
    "specification",
  ]);

  const qtyKey = pickKey(keys, [
    "qty",
    "quantity",
    "qnty",
    "count",
    "nos",
    "no of units",
  ]);

  const unitKey = pickKey(keys, [
    "unit",
    "uom",
    "units",
    "unit of measure",
  ]);

  const parts = rows
    .map((r) => {
      const partName = String(r[partKey] ?? "").trim();
      if (!partName) return null;

      const description = descKey ? String(r[descKey] ?? "").trim() : "";
      const unit = unitKey ? String(r[unitKey] ?? "").trim() : "";
      const quantity = qtyKey ? coerceQuantity(r[qtyKey]) : 1;

      const out: ParsedPart = { partName };
      if (description) out.description = description;
      if (unit) out.unit = unit;
      if (quantity && quantity !== 1) out.quantity = quantity;
      return out;
    })
    .filter((v): v is ParsedPart => Boolean(v));

  // Deduplicate but preserve order
  const seen = new Set<string>();
  const out: ParsedPart[] = [];
  for (const p of parts) {
    const k = p.partName.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
  }

  return out;
}

function coerceNumber(v: unknown) {
  const n = Number(String(v ?? "").trim());
  if (!Number.isFinite(n)) return null;
  return n;
}

export async function parseProductsFromFile(file: File): Promise<ParsedProduct[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const sheet = wb.Sheets[wb.SheetNames[0] ?? ""];
  if (!sheet) return [];

  const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, {
    defval: "",
  });
  if (rows.length === 0) return [];

  const keys = Object.keys(rows[0] ?? {});
  if (keys.length === 0) return [];

  const nameKey = pickKey(keys, [
    "part name",
    "part",
    "item",
    "item name",
    "product",
    "product name",
  ]);
  const descKey = pickKey(keys, [
    "part description",
    "description",
    "desc",
    "details",
  ]);
  const numberKey = pickKey(keys, [
    "part number",
    "part no",
    "part #",
    "item code",
    "item id",
    "sku",
    "product code",
  ]);
  const catKey = pickKey(keys, [
    "part category",
    "category",
    "group",
    "type",
  ]);
  const hsnKey = pickKey(keys, ["hsn code", "hsn", "hsn/sac", "hsn sac"]);
  const uomKey = pickKey(keys, ["uom", "unit", "unit of measure"]);
  const qtyKey = pickKey(keys, ["quantity", "qty", "qnty", "stock"]);
  const taxKey = pickKey(keys, ["tax rate", "tax", "gst", "gst %", "tax %"]);
  const buyKey = pickKey(keys, [
    "buying price",
    "purchase price",
    "cost",
    "cost price",
  ]);
  const sellKey = pickKey(keys, [
    "selling price",
    "sale price",
    "price",
    "unit price",
  ]);

  if (!nameKey || !numberKey) return [];

  const products = rows
    .map((r) => {
      const partName = String(r[nameKey] ?? "").trim();
      const partNumber = String(r[numberKey] ?? "").trim();
      if (!partName || !partNumber) return null;

      const out: ParsedProduct = { partName, partNumber };

      const partDescription = descKey ? String(r[descKey] ?? "").trim() : "";
      const partCategory = catKey ? String(r[catKey] ?? "").trim() : "";
      const hsnCode = hsnKey ? String(r[hsnKey] ?? "").trim() : "";
      const uom = uomKey ? String(r[uomKey] ?? "").trim() : "";

      if (partDescription) out.partDescription = partDescription;
      if (partCategory) out.partCategory = partCategory;
      if (hsnCode) out.hsnCode = hsnCode;
      if (uom) out.uom = uom;

      const qty = qtyKey ? coerceNumber(r[qtyKey]) : null;
      if (qty !== null) out.quantity = Math.max(0, Math.floor(qty));

      const tax = taxKey ? coerceNumber(r[taxKey]) : null;
      if (tax !== null) out.taxRate = Math.max(0, tax);

      const buying = buyKey ? coerceNumber(r[buyKey]) : null;
      if (buying !== null) out.buyingPrice = Math.max(0, buying);

      const selling = sellKey ? coerceNumber(r[sellKey]) : null;
      if (selling !== null) out.sellingPrice = Math.max(0, selling);

      return out;
    })
    .filter((v): v is ParsedProduct => Boolean(v));

  const seen = new Set<string>();
  const out: ParsedProduct[] = [];
  for (const p of products) {
    const k = p.partNumber.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
  }
  return out;
}
