import { NextRequest } from "next/server";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api"
).replace(/\/$/, "");

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[a-zA-Z0-9-]+$/.test(id)) {
    return new Response("Invalid prescription id", { status: 400 });
  }

  const upstream = await fetch(
    `${API_BASE_URL}/prescription/${encodeURIComponent(id)}/pdf`,
    { cache: "no-store" },
  );

  if (!upstream.ok) {
    const message = await upstream.text().catch(() => "");
    return new Response(message || "Prescription PDF is not available", {
      status: upstream.status,
      headers: { "Content-Type": "application/json" },
    });
  }

  const headers = new Headers();
  headers.set("Content-Type", "application/pdf");
  headers.set(
    "Content-Disposition",
    upstream.headers.get("content-disposition") ||
      `attachment; filename="prescription-${id}.pdf"`,
  );
  headers.set("Cache-Control", "private, no-store");

  return new Response(await upstream.arrayBuffer(), { headers });
}
