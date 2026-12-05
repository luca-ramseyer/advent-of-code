"use client";

import { useState } from "react";
import { LANG_LABEL, type Lang } from "@/lib/days";

export function CodeTabs({ tabs }: { tabs: { lang: Lang; html: string }[] }) {
  const [active, setActive] = useState(tabs[0]?.lang);
  return (
    <div>
      <div className="tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.lang}
            role="tab"
            id={`tab-${t.lang}`}
            aria-selected={t.lang === active}
            aria-controls={`panel-${t.lang}`}
            className="tab"
            onClick={() => setActive(t.lang)}
          >
            {LANG_LABEL[t.lang]}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div
          key={t.lang}
          role="tabpanel"
          id={`panel-${t.lang}`}
          aria-labelledby={`tab-${t.lang}`}
          hidden={t.lang !== active}
          className="code"
          // Shiki output from server-side highlighting of repo content.
          dangerouslySetInnerHTML={{ __html: t.html }}
        />
      ))}
    </div>
  );
}
