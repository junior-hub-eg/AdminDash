"use client";

import { useState } from "react";
import { Check, Clock, ExternalLink, OctagonAlert, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { errorMessage } from "@/lib/api-client";
import {
  apiHref,
  approveAdminTask,
  deleteAdminTask,
  extendAdminTask,
  returnAdminTask,
  unblockAdminTask,
  type AdminSquadTask,
} from "@/lib/admin-api";
import { useT } from "@/lib/i18n/client";

const today = () => new Date().toISOString().slice(0, 10);

const CHIP = "inline-flex items-center gap-[0.3em] rounded-full px-[0.7em] py-[0.25em] text-[0.7em] font-semibold disabled:opacity-50";

/**
 * Deadline, evidence and the admin's controls on a board card (2 Dec 2026: the admin controls everything in a squad):
 * edit, delete, and approve / return / extend like the monitor.
 */
export function TaskCardControls({ task, onEdit, onChanged }: { task: AdminSquadTask; onEdit: () => void; onChanged: () => void }) {
  const t = useT();
  const [mode, setMode] = useState<"return" | "extend" | "delete" | null>(null);
  const [comment, setComment] = useState("");
  const [due, setDue] = useState(today());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const run = (work: Promise<unknown>) => {
    setBusy(true);
    setErr(null);
    work.then(
      () => {
        setBusy(false);
        setMode(null);
        onChanged();
      },
      (e) => {
        setBusy(false);
        setErr(errorMessage(e, t("Something went wrong. Please try again.")));
      },
    );
  };

  const open = task.status === "ToDo" || task.status === "InProgress";
  const late = !!task.isLate;
  const days = task.daysLeft;
  const label =
    days == null
      ? null
      : late
        ? t("Late")
        : days <= 0
          ? t("Last day today")
          : days === 1
            ? t("1 day left")
            : t("{n} days left", { n: days });

  return (
    <div className="mt-[0.6em] grid gap-[0.45em] text-[0.8em]">
      {task.dueDate && (
        <p className="flex flex-wrap items-center gap-[0.4em]">
          <span
            className={`${CHIP} ${
              late ? "bg-[#fdecec] text-[#b83232]" : open && (days ?? 9) <= 1 ? "bg-[#fff4e0] text-[#a35f00]" : "bg-[#eef3fb] text-[#3d4f61]"
            }`}
          >
            <Clock className="size-[1em]" aria-hidden="true" /> {open && label ? label : t("Due {date}", { date: task.dueDate })}
          </span>
          {task.extended && <span className="text-[0.7em] font-semibold text-[#a35f00]">{t("Extended once")}</span>}
        </p>
      )}
      {task.blockedReason && (
        <div className="grid gap-[0.35em] rounded-[0.6em] bg-[#fdecec] px-[0.6em] py-[0.45em] text-[0.78em] text-[#9b1c1c]">
          <p className="flex items-start gap-[0.35em]">
            <OctagonAlert className="mt-[0.15em] size-[1em] shrink-0" aria-hidden="true" />
            <span>
              <span className="font-semibold">{t("Blocked:")}</span> {task.blockedReason}
            </span>
          </p>
          <button type="button" disabled={busy} onClick={() => run(unblockAdminTask(task.id))} className={`${CHIP} w-fit bg-[#b83232] text-white`}>
            {t("Mark as unblocked")}
          </button>
        </div>
      )}
      {task.returnComment && task.status !== "Done" && (
        <p className="rounded-[0.6em] bg-[#fff4e0] px-[0.6em] py-[0.4em] text-[0.78em] text-[#8a5300]">
          {t("Changes asked:")} {task.returnComment}
        </p>
      )}
      {task.evidenceUrl && (
        <a href={task.evidenceUrl} target="_blank" rel="noreferrer" dir="ltr" className="flex min-w-0 items-center gap-[0.3em] text-[0.78em] font-semibold text-[#0b89a6] hover:underline">
          <ExternalLink className="size-[1em] shrink-0" /> <span className="truncate">{task.evidenceUrl}</span>
        </a>
      )}
      {task.evidenceImageUrl && (
        <a href={apiHref(task.evidenceImageUrl)} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element -- a signed API link */}
          <img src={apiHref(task.evidenceImageUrl)} alt={t("Screenshot of the work")} className="max-h-[7em] w-full rounded-[0.6em] border border-[#e3ebf3] object-cover" />
        </a>
      )}

      {mode === null && (
        <div className="flex flex-wrap gap-[0.35em]">
          {task.status === "Review" && (
            <>
              <button type="button" disabled={busy} onClick={() => run(approveAdminTask(task.id))} className={`${CHIP} bg-[#17935f] text-white`}>
                <Check className="size-[1em]" /> {t("Approve")}
              </button>
              <button type="button" disabled={busy} onClick={() => setMode("return")} className={`${CHIP} bg-[#eef3fb] text-[#14365a]`}>
                <RotateCcw className="size-[1em]" /> {t("Return")}
              </button>
            </>
          )}
          {task.canExtend && (
            <button type="button" disabled={busy} onClick={() => setMode("extend")} className={`${CHIP} border border-[#f59e0b] text-[#a35f00]`}>
              {t("Extend once")}
            </button>
          )}
          <button type="button" onClick={onEdit} aria-label={t("Edit Task")} className={`${CHIP} bg-[#eef3fb] text-[#14365a]`}>
            <Pencil className="size-[1em]" /> {t("Edit")}
          </button>
          <button type="button" onClick={() => setMode("delete")} aria-label={t("Delete task")} className={`${CHIP} bg-[#fdecec] text-[#b83232]`}>
            <Trash2 className="size-[1em]" />
          </button>
        </div>
      )}

      {mode === "return" && (
        <div className="grid gap-[0.4em]">
          <textarea
            value={comment}
            maxLength={1000}
            rows={2}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t("What should they change?")}
            className="rounded-[0.6em] border border-[#dfe7f1] px-[0.6em] py-[0.4em] text-[0.85em] outline-none focus:border-[#06b6d4]"
          />
          <div className="flex gap-[0.4em]">
            <button type="button" disabled={busy || !comment.trim()} onClick={() => run(returnAdminTask(task.id, comment.trim()))} className={`${CHIP} bg-[#14365a] text-white`}>
              {t("Send back")}
            </button>
            <button type="button" onClick={() => setMode(null)} className={`${CHIP} text-[#5b6b7c]`}>
              {t("Cancel")}
            </button>
          </div>
        </div>
      )}

      {mode === "extend" && (
        <div className="flex flex-wrap items-center gap-[0.4em]">
          <input type="date" value={due} min={today()} onChange={(e) => setDue(e.target.value)} className="rounded-[0.6em] border border-[#dfe7f1] px-[0.5em] py-[0.25em] text-[0.85em]" />
          <button type="button" disabled={busy} onClick={() => run(extendAdminTask(task.id, due))} className={`${CHIP} bg-[#14365a] text-white`}>
            {t("Extend")}
          </button>
          <button type="button" onClick={() => setMode(null)} className={`${CHIP} text-[#5b6b7c]`}>
            {t("Cancel")}
          </button>
        </div>
      )}

      {mode === "delete" && (
        <div className="grid gap-[0.4em] rounded-[0.6em] bg-[#fdecec] p-[0.5em]">
          <p className="text-[0.78em] font-semibold text-[#b83232]">{t("Delete this task? This cannot be undone.")}</p>
          <div className="flex gap-[0.4em]">
            <button type="button" disabled={busy} onClick={() => run(deleteAdminTask(task.id))} className={`${CHIP} bg-[#b83232] text-white`}>
              {t("Delete")}
            </button>
            <button type="button" onClick={() => setMode(null)} className={`${CHIP} text-[#5b6b7c]`}>
              {t("Cancel")}
            </button>
          </div>
        </div>
      )}

      {err && <p role="alert" className="text-[0.78em] font-semibold text-[#b83232]">{err}</p>}
    </div>
  );
}
