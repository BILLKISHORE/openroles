"use client";

import { useId, useState } from "react";

import { type CvGuess, guessProfileFromCv } from "@/lib/scout/cv-parse";

interface CvImportProps {
  onGuess: (guess: CvGuess) => void;
}

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_PAGES = 8;

interface PdfTextItem {
  str?: string;
  hasEOL?: boolean;
}

/** Read the text of a PDF with pdf.js, entirely in this browser. */
async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const loading = pdfjs.getDocument({ data: await file.arrayBuffer() });
  const document = await loading.promise;
  const pages: string[] = [];
  for (let number = 1; number <= Math.min(document.numPages, MAX_PAGES); number += 1) {
    const content = await (await document.getPage(number)).getTextContent();
    const text = (content.items as PdfTextItem[]).map((item) => `${item.str ?? ""}${item.hasEOL ? "\n" : " "}`).join("");
    pages.push(text);
  }
  await loading.destroy();
  return pages.join("\n");
}

type Status = { kind: "idle" } | { kind: "reading" } | { kind: "done"; found: number } | { kind: "error"; message: string };

export function CvImport({ onGuess }: CvImportProps) {
  const inputId = useId();
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  async function handleFile(file: File | undefined) {
    if (!file) {
      return;
    }
    if (file.type !== "application/pdf" || file.size > MAX_BYTES) {
      setStatus({ kind: "error", message: "Choose a PDF file under 5 MB." });
      return;
    }
    setStatus({ kind: "reading" });
    try {
      const guess = guessProfileFromCv(await extractPdfText(file));
      onGuess(guess);
      setStatus({ kind: "done", found: Object.keys(guess.shareable).length + Object.keys(guess.personal).length });
    } catch (error: unknown) {
      console.error("CV could not be read", error);
      setStatus({ kind: "error", message: "That PDF could not be read. You can type your details instead." });
    }
  }

  return (
    <section aria-labelledby={`${inputId}-heading`} className="bg-tint p-6">
      <h2 id={`${inputId}-heading`} className="font-sans text-xl font-semibold tracking-normal">Fill from your CV</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Your PDF is read in this browser. The file and its text are never uploaded, stored or sent to an
        AI model. Check every field afterwards: the reader guesses.
      </p>
      <label htmlFor={inputId} className="mt-4 inline-flex h-12 cursor-pointer items-center rounded-md border border-foreground px-5 font-medium transition-colors duration-100 hover:bg-foreground hover:text-background focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-foreground">
        Choose a PDF
        <input id={inputId} type="file" accept="application/pdf" className="sr-only" onChange={(event) => void handleFile(event.target.files?.[0])} />
      </label>
      <p role="status" className="mt-3 min-h-5 text-sm">
        {status.kind === "reading" ? "Reading your CV…" : null}
        {status.kind === "done" ? `Filled ${status.found} ${status.found === 1 ? "field" : "fields"} below. Review them, then save.` : null}
        {status.kind === "error" ? <span className="font-medium text-destructive">{status.message}</span> : null}
      </p>
    </section>
  );
}
