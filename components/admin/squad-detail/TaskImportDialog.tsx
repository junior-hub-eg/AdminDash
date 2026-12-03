"use client";

import { useRef, useState } from "react";
import { Download, FileSpreadsheet, LoaderCircle } from "lucide-react";
import { importSquadTasks, type AdminSquadFull, type TaskImport } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api-client";
import { useT } from "@/lib/i18n/client";
import { AdminDialog } from "../AdminPageFrame";
import { BTN_PRIMARY, BTN_SECONDARY } from "../page-parts";

/** A CSV the sheet starts from: the headers and one example row per member (Excel opens it with Arabic intact). */
function downloadTemplate(squad: AdminSquadFull, sprintEnd?: string) {
  const quote = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = [
    ["Title", "Description", "Assignee", "Story points", "Deadline"],
    ...squad.members.map((m) => ["", "", m.fullName, "2", sprintEnd ?? ""]),
  ].map((row) => row.map(quote).join(","));
  const blob = new Blob(["﻿" + lines.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${squad.name} tasks.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

/**
 * Adds a sprint's tasks from an Excel or CSV sheet (3 Dec 2026): the sheet is read and shown row by row first, and the
 * tasks are added only when every row is right.
 */
export function TaskImportDialog({
  squad,
  sprintEnd,
  onClose,
  onSaved,
}: {
  squad: AdminSquadFull;
  sprintEnd?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<TaskImport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const read = (chosen: File) => {
    setFile(chosen);
    setPreview(null);
    setError(null);
    setBusy(true);
    importSquadTasks(squad.id, chosen, false).then(
      (p) => { setPreview(p); setBusy(false); },
      (e) => { setError(errorMessage(e)); setBusy(false); },
    );
  };
  const save = () => {
    if (!file) return;
    setBusy(true);
    importSquadTasks(squad.id, file, true).then(
      (p) => {
        if (p.created > 0) {
          onSaved();
          onClose();
        } else {
          setPreview(p);
          setBusy(false);
        }
      },
      (e) => { setError(errorMessage(e)); setBusy(false); },
    );
  };

  return (
    <AdminDialog open title="Import tasks from a sheet" onClose={onClose}>
      <div className="grid gap-3 text-[0.8rem]">
        <p className="text-[#5b6b7c]">
          {t("Upload an Excel (.xlsx) or CSV file. The first row holds the headers: Title, Description, Assignee (name or e-mail), Story points, Deadline (empty = end of the sprint).")}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className={BTN_PRIMARY}>
            <FileSpreadsheet className="size-4" /> {file ? t("Choose another file") : t("Choose a file")}
          </button>
          <button type="button" onClick={() => downloadTemplate(squad, sprintEnd)} className={BTN_SECONDARY}>
            <Download className="size-4" /> {t("Download the template")}
          </button>
          <input
            ref={input}
            type="file"
            hidden
            accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) read(f);
            }}
          />
        </div>
        {file && (
          <p className="flex items-center gap-1 text-[#5b6b7c]">
            {busy && <LoaderCircle className="size-3.5 animate-spin" />} {file.name}
          </p>
        )}

        {preview && (
          <>
            <p className={`font-semibold ${preview.hasErrors ? "text-[#b83232]" : "text-[#067647]"}`}>
              {preview.hasErrors
                ? t("Fix the rows in red in the sheet and choose it again. Nothing was added.")
                : t("{n} tasks are ready for {sprint}.", { n: preview.rows.length, sprint: preview.sprintName })}
            </p>
            <ul className="grid max-h-[18rem] gap-1.5 overflow-y-auto pe-1">
              {preview.rows.map((r) => (
                <li
                  key={r.line}
                  className={`rounded-lg border p-2 ${r.errors.length ? "border-[#f5c2c2] bg-[#fdf2f2]" : "border-[#e6ebf1] bg-[#f7fafc]"}`}
                >
                  <div className="flex items-start gap-2">
                    <span className="shrink-0 text-[#94a3b8]">{t("Row {n}", { n: r.line })}</span>
                    <span className="min-w-0 flex-1 font-semibold text-[#14365a]">{r.title || "—"}</span>
                  </div>
                  <p className="mt-0.5 text-[#5b6b7c]">
                    {r.assigneeName ?? t("Whole Squad")} · {t("{n} pts", { n: r.storyPoints })} · {r.dueDate}
                  </p>
                  {r.errors.map((e) => (
                    <p key={e} className="mt-0.5 text-[#b83232]">{t(e)}</p>
                  ))}
                </li>
              ))}
            </ul>
          </>
        )}
        {error && <p role="alert" className="rounded-lg bg-[#fdecec] px-3 py-2 font-semibold text-[#b83232]">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={BTN_SECONDARY}>
            {t("Cancel")}
          </button>
          <button type="button" disabled={busy || !preview || preview.hasErrors} onClick={save} className={BTN_PRIMARY}>
            {preview ? t("Add {n} tasks", { n: preview.rows.length }) : t("Add tasks")}
          </button>
        </div>
      </div>
    </AdminDialog>
  );
}
