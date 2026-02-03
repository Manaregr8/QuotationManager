import { NextResponse } from "next/server";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const MAX_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(req: Request) {
  const apiKey = process.env.IMGBB_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { ok: false, error: "IMGBB_API_KEY is not configured." },
      { status: 500 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid multipart form data." },
      { status: 400 }
    );
  }

  const file = formData.get("image");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: "Missing image file." },
      { status: 400 }
    );
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Only JPG, PNG, WebP, and GIF images are allowed.",
      },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Image is too large (max 5MB)." },
      { status: 400 }
    );
  }

  const imgbbForm = new FormData();
  imgbbForm.set("key", apiKey);
  imgbbForm.set("image", file);

  const upstream = await fetch("https://api.imgbb.com/1/upload", {
    method: "POST",
    body: imgbbForm,
  });

  if (!upstream.ok) {
    const text = await upstream.text().catch(() => "");
    return NextResponse.json(
      { ok: false, error: "ImgBB upload failed.", details: text || null },
      { status: 502 }
    );
  }

  const json = (await upstream.json()) as any;
  const url: string | undefined = json?.data?.url || json?.data?.display_url;

  if (!url) {
    return NextResponse.json(
      { ok: false, error: "ImgBB response missing URL." },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, url });
}
