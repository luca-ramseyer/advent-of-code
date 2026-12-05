import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isOwner, signIn } from "@/auth";
import { config } from "@/lib/config";
import { getDay } from "@/lib/content";
import { LANGS, aocUrl, pad, parseDay, parseYear, type Lang } from "@/lib/days";
import { TEMPLATES } from "@/lib/templates";
import { Editor } from "./Editor";

export const metadata: Metadata = { title: "Editor", robots: { index: false } };

export default async function EditPage({ params }: PageProps<"/[year]/[day]/edit">) {
  const p = await params;
  const year = parseYear(p.year);
  const day = parseDay(p.day);
  if (year === null || day === null) notFound();

  if (!(await isOwner())) {
    return (
      <main className="container page">
        <h1>Owner only</h1>
        <p className="lede">The editor is only available to the site owner. Everyone else can read the solutions.</p>
        <form
          action={async () => {
            "use server";
            await signIn("github", { redirectTo: `/${year}/${day}/edit` });
          }}
        >
          <button className="btn btn-primary">Sign in with GitHub</button>{" "}
          <Link className="btn btn-quiet" href={`/${year}/${day}`}>
            Back to day {pad(day)}
          </Link>
        </form>
      </main>
    );
  }

  // Fresh read (no cache) so the editor always starts from the latest saved code.
  const { content } = await getDay(year, day, { fresh: true });
  const saved = Object.fromEntries(LANGS.map((l) => [l, content?.code[l] ?? null])) as Record<Lang, string | null>;

  return (
    <main className="container">
      <div className="day-head" style={{ marginTop: 24, marginBottom: 0 }}>
        <h1 className="mono" style={{ fontSize: 20, fontWeight: 500, margin: 0 }}>
          <Link href={`/${year}/${day}`} style={{ textDecoration: "none" }}>
            {year} day{pad(day)}
          </Link>
        </h1>
        {day > 0 && (
          <a className="link small" href={aocUrl(year, day)} target="_blank" rel="noreferrer">
            Puzzle
          </a>
        )}
        <span className="muted small">
          Saves to branch <span className="mono">{config.saveBranch}</span>
        </span>
      </div>
      <Editor year={year} day={day} saved={saved} templates={TEMPLATES} />
    </main>
  );
}
