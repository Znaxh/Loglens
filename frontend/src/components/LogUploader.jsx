import { useCallback, useState } from "react";
import { Upload } from "lucide-react";

export default function LogUploader({ onSubmit, disabled }) {
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [drag, setDrag] = useState(false);

  const lineCount = text ? text.split("\n").length : 0;

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDrag(false);
    const f = e.dataTransfer.files?.[0];
    if (f) setFile(f);
  }, []);

  const hasInput = Boolean(file || text.trim());

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <div
        role="button"
        tabIndex={0}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
        className={`rounded-lg border-2 border-dashed p-12 text-center transition-colors ${
          drag ? "border-ll-accent bg-white/5" : "border-ll-muted border-opacity-40 bg-black/40"
        }`}
      >
        <Upload className="mx-auto mb-4 h-10 w-10 text-ll-muted" />
        <p className="font-sans text-lg text-ll-muted">
          Drop your log file here or paste log text below
        </p>
        {file && (
          <p className="mt-4 font-mono text-sm text-ll-accent">{file.name}</p>
        )}
      </div>

      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (e.target.value) setFile(null);
        }}
        placeholder="Paste raw logs…"
        rows={12}
        className="w-full resize-y rounded border border-white/10 bg-black/60 p-4 font-mono text-sm text-ll-accent placeholder:text-ll-muted focus:border-ll-accent focus:outline-none"
      />

      {text.trim() && (
        <p className="text-sm font-mono text-ll-accent">{lineCount} lines (paste)</p>
      )}
      <p className="text-sm text-ll-muted">.log, .txt files up to 10MB</p>

      <button
        type="button"
        disabled={!hasInput || disabled}
        onClick={() => onSubmit({ logText: text, logFile: file })}
        className="w-full rounded bg-ll-accent py-3 font-sans font-semibold text-black transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
      >
        Analyse Logs
      </button>
    </div>
  );
}
