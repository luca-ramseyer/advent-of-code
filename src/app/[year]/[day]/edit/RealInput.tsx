"use client";

import { FileUp, X } from "lucide-react";
import { useRef, useState } from "react";
import { fmtBytes, inputStats, previewLines, readInputFile } from "@/lib/inputText";

type Props = { value: string; onChange: (text: string) => void; onLoaded: () => void };

/** Real puzzle input: paste into the textarea, or pick / drop the downloaded input.txt. */
export function RealInput({ value, onChange, onLoaded }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [note, setNote] = useState("");
  const stats = inputStats(value);

  const load = async (file: File | undefined) => {
    if (!file) return;
    const res = await readInputFile(file);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError("");
    setFileName(file.name);
    setNote(res.fromWebArchive ? "Safari web archive unwrapped to plain text" : "");
    onChange(res.text);
    onLoaded();
  };

  return (
    <div
      className={`dropzone${dragging ? " dragging" : ""}`}
      data-testid="input-dropzone"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void load(e.dataTransfer.files[0]);
      }}
    >
      <div className="toolbar" style={{ margin: "12px 0 4px" }}>
        <label className="label" htmlFor="realinput" style={{ margin: 0 }}>
          Real input (private)
        </label>
        <div className="header-spacer" />
        <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
          <FileUp size={16} strokeWidth={1.5} aria-hidden /> {value ? "Replace" : "Upload file"}
        </button>
        {value && (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              onChange("");
              setFileName("");
              setError("");
            }}
          >
            <X size={16} strokeWidth={1.5} aria-hidden /> Clear
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.webarchive,text/plain,text/*,application/x-webarchive"
          hidden
          data-testid="input-file"
          onChange={(e) => {
            void load(e.target.files?.[0]);
            e.target.value = ""; // allow re-selecting the same file
          }}
        />
      </div>
      <textarea
        spellCheck={false}
        autoComplete="off"
        id="realinput"
        className="input"
        placeholder="Paste your input, or drop input.txt / input.webarchive here…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <p className="muted small" data-testid="input-hint" style={{ margin: "4px 0 0" }}>
        Your code gets the whole input as <strong>one string</strong>: <code>part1(input)</code>, then <code>input.strip().splitlines()</code> (Python) or <code>{`input.trim().split("\\n")`}</code> (TS). Safari saves a .webarchive; uploading it works, the HTML wrapper is removed.
      </p>
      <p className="muted small mono" data-testid="input-stats" style={{ margin: "4px 0 0" }}>
        {fileName && `${fileName} · `}
        {note && `${note} · `}
        {stats.lines} lines · {fmtBytes(stats.bytes)}
      </p>
      {value && (
        <pre className="log mono" data-testid="input-preview" aria-label="First lines of the input">
          {previewLines(value).map((l) => (l.length > 80 ? l.slice(0, 80) + "…" : l)).join("\n")}
          {stats.lines > 5 ? "\n…" : ""}
        </pre>
      )}
      {error && (
        <p className="error" role="alert" data-testid="input-error">
          {error}
        </p>
      )}
    </div>
  );
}
