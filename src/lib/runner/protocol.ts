// Messages between the runner client (main thread) and the language workers.
export type RunRequest = { code: string; input: string };

export type PartName = "part1" | "part2";
export type PartResult = { value: string; ms: number } | { error: string } | { missing: true };

export type WorkerEvent =
  | { type: "status"; text: string }
  | { type: "started" }
  | { type: "log"; text: string }
  | { type: "result"; part: PartName; result: PartResult }
  | { type: "error"; message: string }
  | { type: "done" };
