import Link from "next/link";
import { getListing } from "@/lib/content";
import { DEFAULT_YEAR, LANG_LABEL, daysInYear, pad } from "@/lib/days";

export const revalidate = 60;

export default async function Home() {
  const { days } = await getListing();
  const years = [...new Set([DEFAULT_YEAR, ...days.map((d) => d.year)])].sort((a, b) => b - a);

  return (
    <main className="container page">
      <h1>Advent of Code</h1>
      <p className="lede">
        Puzzle solutions in Python and TypeScript, written and run in the browser. Puzzles and inputs belong to{" "}
        <a className="link" href="https://adventofcode.com">
          adventofcode.com
        </a>
        ; only the code lives here.
      </p>

      {years.map((year) => {
        const byDay = new Map(days.filter((d) => d.year === year).map((d) => [d.day, d]));
        const template = byDay.get(0);
        const solved = [...byDay.keys()].filter((d) => d > 0).length;
        return (
          <section key={year} className="year">
            <div className="year-head">
              <h2 className="mono">{year}</h2>
              <span className="muted small">
                {solved} of {daysInYear(year)} days
              </span>
              {template && (
                <Link className="link small" href={`/${year}/0`}>
                  Template day
                </Link>
              )}
            </div>
            <div className="grid">
              {Array.from({ length: daysInYear(year) }, (_, i) => i + 1).map((day) => {
                const info = byDay.get(day);
                return (
                  <Link key={day} href={`/${year}/${day}`} className={`day ${info ? "solved" : "empty"}`}>
                    <span className="day-num mono">day{pad(day)}</span>
                    <span className="day-langs">{info ? info.langs.map((l) => LANG_LABEL[l]).join(" · ") || "Notes" : ""}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </main>
  );
}
