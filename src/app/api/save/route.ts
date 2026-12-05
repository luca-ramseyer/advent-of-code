import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { ownerGuard } from "@/auth";
import { config } from "@/lib/config";
import { getDay } from "@/lib/content";
import { LANG_FILE, LANG_LABEL, dayDir, pad, type Lang } from "@/lib/days";
import { CONTENT_TAG, GitHubError, commitFiles } from "@/lib/github";
import { TEMPLATES } from "@/lib/templates";
import { parseSaveBody } from "@/lib/validate";

export async function POST(req: Request) {
  const denied = await ownerGuard();
  if (denied) return denied;

  const parsed = parseSaveBody(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { year, day, timings } = parsed.value;
  // Defence in depth: never create a file for a language still holding the untouched starter.
  const code = Object.fromEntries(Object.entries(parsed.value.code).filter(([l, c]) => c !== TEMPLATES[l as Lang])) as typeof parsed.value.code;
  if (!Object.keys(code).length) return NextResponse.json({ error: "Nothing to save: only untouched starter code was sent" }, { status: 400 });

  const dir = dayDir(year, day);
  const files = (Object.keys(code) as Lang[]).map((l) => ({ path: `${dir}/${LANG_FILE[l]}`, content: code[l]! }));
  if (Object.keys(timings).length) {
    const existing = (await getDay(year, day, { fresh: true })).content?.timings ?? {};
    files.push({ path: `${dir}/timings.json`, content: JSON.stringify({ ...existing, ...timings }, null, 2) + "\n" });
  }

  const langs = (Object.keys(code) as Lang[]).map((l) => LANG_LABEL[l]).join(" + ");
  try {
    const commit = await commitFiles(config.saveBranch, files, `${year} day${pad(day)}: save ${langs}`);
    revalidateTag(CONTENT_TAG, { expire: 0 });
    revalidatePath(`/${year}/${day}`);
    revalidatePath("/");
    return NextResponse.json({ ok: true, branch: config.saveBranch, commit });
  } catch (e) {
    const status = e instanceof GitHubError ? e.status : 500;
    console.error("[save]", (e as Error).message);
    return NextResponse.json({ error: `Save failed (${status}). Check GITHUB_TOKEN permissions.` }, { status: 502 });
  }
}
