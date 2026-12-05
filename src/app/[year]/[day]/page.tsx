import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import { CodeTabs } from "@/components/CodeTabs";
import { OwnerOnly } from "@/components/OwnerOnly";
import { getDay, getHistory, getListing } from "@/lib/content";
import { LANGS, LANG_LABEL, aocUrl, fmtMs, pad, parseDay, parseYear } from "@/lib/days";
import { highlight } from "@/lib/highlight";

export const revalidate = 60;

export async function generateStaticParams() {
  const { days } = await getListing();
  return days.map((d) => ({ year: String(d.year), day: String(d.day) }));
}

export async function generateMetadata({ params }: PageProps<"/[year]/[day]">): Promise<Metadata> {
  const { year, day } = await params;
  return { title: `${year} day ${pad(Number(day) || 0)}` };
}

export default async function DayPage({ params }: PageProps<"/[year]/[day]">) {
  const p = await params;
  const year = parseYear(p.year);
  const day = parseDay(p.day);
  if (year === null || day === null) notFound();

  const { source, content } = await getDay(year, day);
  const history = content ? await getHistory(year, day, source) : null;
  const tabs = content
    ? await Promise.all(LANGS.filter((l) => content.code[l] !== undefined).map(async (lang) => ({ lang, html: await highlight(content.code[lang]!, lang) })))
    : [];
  const timings = content?.timings;

  return (
    <main className="container page">
      <div className="crumbs">
        <Link href="/">All days</Link> / <span className="mono">{year}</span>
      </div>
      <div className="day-head">
        <h1 className="mono">day{pad(day)}</h1>
        {day > 0 ? (
          <a className="link small" href={aocUrl(year, day)} target="_blank" rel="noreferrer">
            Puzzle on adventofcode.com
          </a>
        ) : (
          <span className="muted small">Template, not a puzzle</span>
        )}
        <div className="header-spacer" />
        <OwnerOnly>
          <Link className="btn btn-primary" href={`/${year}/${day}/edit`}>
            Open editor
          </Link>
        </OwnerOnly>
      </div>

      {!content ? (
        <p className="muted">Not solved yet.</p>
      ) : (
        <div className="cols">
          <div>
            {tabs.length > 0 && <CodeTabs tabs={tabs} />}
            {content.notes && (
              <article className="notes">
                <Markdown>{content.notes}</Markdown>
              </article>
            )}
          </div>
          <aside>
            {timings && Object.keys(timings).length > 0 && (
              <div className="card">
                <h2 className="section-title">Last run</h2>
                <div className="kv">
                  {LANGS.flatMap((l) =>
                    (["part1", "part2"] as const).map((part) => {
                      const t = timings[l]?.[part];
                      return t ? (
                        <div key={l + part} style={{ display: "contents" }}>
                          <span className="muted">{LANG_LABEL[l]}</span>
                          <span>{part === "part1" ? "Part 1" : "Part 2"}</span>
                          <span className="num mono">{fmtMs(t.ms)}</span>
                        </div>
                      ) : null;
                    }),
                  )}
                </div>
                <p className="muted small" style={{ margin: "8px 0 0" }}>
                  Measured in the browser on the owner&apos;s machine
                </p>
              </div>
            )}
            <div className="card">
              <h2 className="section-title">History</h2>
              {history?.ok ? (
                history.commits.length ? (
                  <ul className="history">
                    {history.commits.map((c) => (
                      <li key={c.sha}>
                        <a href={c.url} target="_blank" rel="noreferrer">
                          {c.message}
                        </a>
                        <div className="muted mono">
                          {c.sha.slice(0, 7)} · {c.date.slice(0, 10)}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted small">No commits yet.</p>
                )
              ) : (
                <p className="muted small">{history?.reason}</p>
              )}
              {source.kind === "github" && <p className="muted small" style={{ margin: "8px 0 0" }}>Branch <span className="mono">{source.branch}</span></p>}
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
