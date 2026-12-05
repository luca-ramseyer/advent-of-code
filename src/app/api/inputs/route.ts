import { get, put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { ownerGuard } from "@/auth";
import { config } from "@/lib/config";
import { pad, parseDay, parseYear } from "@/lib/days";
import { parseInputBody, type InputKind } from "@/lib/validate";

// Private puzzle inputs live in a private Vercel Blob store, never in git. Owner only.
export const dynamic = "force-dynamic";

const pathFor = (year: number, day: number, kind: InputKind) => `inputs/${year}/day${pad(day)}/${kind === "input" ? "input.txt" : "example.txt"}`;

async function read(path: string): Promise<string> {
  const res = await get(path, { access: "private", token: config.blobToken, useCache: false });
  if (!res || res.statusCode !== 200) return "";
  return new Response(res.stream).text();
}

export async function GET(req: Request) {
  const denied = await ownerGuard();
  if (denied) return denied;
  const url = new URL(req.url);
  const year = parseYear(Number(url.searchParams.get("year")));
  const day = parseDay(Number(url.searchParams.get("day")));
  if (year === null || day === null) return NextResponse.json({ error: "Invalid year or day" }, { status: 400 });
  if (!config.blobToken) return NextResponse.json({ storage: "local" });
  try {
    const [input, example] = await Promise.all([read(pathFor(year, day, "input")), read(pathFor(year, day, "example"))]);
    return NextResponse.json({ storage: "blob", input, example });
  } catch (e) {
    console.error("[inputs:get]", (e as Error).message);
    return NextResponse.json({ storage: "local", error: "Blob storage unavailable: inputs are kept in this browser only" });
  }
}

export async function PUT(req: Request) {
  const denied = await ownerGuard();
  if (denied) return denied;
  const parsed = parseInputBody(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (!config.blobToken) return NextResponse.json({ error: "No Blob store connected" }, { status: 503 });
  const { year, day, kind, text } = parsed.value;
  try {
    await put(pathFor(year, day, kind), text, { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "text/plain; charset=utf-8", token: config.blobToken });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[inputs:put]", (e as Error).message);
    return NextResponse.json({ error: "Could not store the input" }, { status: 502 });
  }
}
