import "server-only";

export const config = {
  repo: process.env.GITHUB_REPO || "luca-ramseyer/advent-of-code",
  owner: (process.env.OWNER_GITHUB_USERNAME || "luca-ramseyer").toLowerCase(),
  saveBranch: process.env.SAVE_BRANCH || "solutions",
  baseBranch: "main",
  githubToken: process.env.GITHUB_TOKEN || "",
  // "local" reads solutions/ from disk only (local dev, tests). Default: GitHub API.
  contentSource: process.env.CONTENT_SOURCE === "local" ? "local" : "github",
  blobToken: process.env.BLOB_READ_WRITE_TOKEN || "",
};
