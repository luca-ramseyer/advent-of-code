import { notFound } from "next/navigation";
import { DevRunner } from "./DevRunner";

// Test-only page that exposes the in-browser runners without auth (used by Playwright).
// Disabled in production unless ENABLE_DEV_RUNNER=1 is set at runtime. Never set it on Vercel.
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: PageProps<"/dev/runner">) {
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_DEV_RUNNER !== "1") notFound();
  const timeout = Number((await searchParams).timeout) || undefined;
  return (
    <main className="container page">
      <h1>Runner test page</h1>
      <p className="lede">Development and E2E only. Not available in production.</p>
      <DevRunner timeoutMs={timeout} />
    </main>
  );
}
