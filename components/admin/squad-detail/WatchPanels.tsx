"use client";

import { useCallback, useState } from "react";
import { AlertTriangle, CalendarOff, Check, X } from "lucide-react";
import { errorMessage } from "@/lib/api-client";
import { decideAdminLeave, getAdminLeaveRequests, type AdminLeaveRequest, type AdminSquadFull, type RiskReason } from "@/lib/admin-api";
import { useT } from "@/lib/i18n/client";
import { tk } from "@/lib/i18n/translate";
import { useAdminData } from "../admin-data";
import { PANEL } from "../page-parts";

const RISK_TEXT: Record<RiskReason, string> = {
  BehindSchedule: tk("Behind the sprint schedule"),
  LateTasks: tk("Two or more late tasks"),
  BlockedTasks: tk("A task has been blocked for 2 days"),
  InactiveMembers: tk("Half the members have been inactive for 5 days"),
};

/** The hourly watch flagged the squad (phase D): why, so the admin can step in. */
export function RiskBanner({ squad }: { squad: AdminSquadFull }) {
  const t = useT();
  if (!squad.atRiskSinceUtc || !squad.riskReasons?.length) return null;
  return (
    <div role="alert" className="relative flex items-start gap-[0.7em] rounded-[0.9em] border border-[#f5c2c2] bg-[#fdecec] px-[1em] py-[0.75em] text-[0.85em] text-[#9b1c1c]">
      <AlertTriangle className="mt-[0.1em] size-[1.2em] shrink-0" aria-hidden="true" />
      <div>
        <p className="font-bold">{t("This squad is at risk")}</p>
        <ul className="mt-[0.3em] list-disc space-y-[0.15em] ps-[1.2em]">
          {squad.riskReasons.map((r) => (
            <li key={r}>{t(RISK_TEXT[r] ?? r)}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const STATUS: Record<AdminLeaveRequest["status"], { label: string; tone: string }> = {
  Pending: { label: tk("Waiting for a decision"), tone: "bg-[#fff4e0] text-[#a35f00]" },
  Approved: { label: tk("Approved"), tone: "bg-[#dff7ea] text-[#17935f]" },
  Rejected: { label: tk("Not approved"), tone: "bg-[#fdecec] text-[#b83232]" },
  Cancelled: { label: tk("Withdrawn"), tone: "bg-[#eef3fb] text-[#3d4f61]" },
};

/** One squad's leave requests: the admin approves (deadlines move later) or rejects, like the monitor. */
export function LeaveRequestsPanel({ squadId, onChanged }: { squadId: string; onChanged: () => void }) {
  const t = useT();
  const load = useCallback(() => getAdminLeaveRequests(), []);
  const { data, reload } = useAdminData(load, tk("We couldn't load the leave requests."));
  const rows = (data ?? []).filter((r) => r.squadId === squadId && r.status !== "Cancelled");
  if (rows.length === 0) return null;
  const shown = [...rows.filter((r) => r.status === "Pending"), ...rows.filter((r) => r.status !== "Pending").slice(0, 3)];
  return (
    <section className={`${PANEL} p-[1.1em]`}>
      <h3 className="mb-[0.3em] flex items-center gap-[0.5em] text-[1em] font-bold text-[#0b1b2b]">
        <CalendarOff className="size-[1.1em] text-[#0b89a6]" /> {t("Leave requests")}
      </h3>
      <p className="mb-[0.8em] text-[0.72em] text-[#5b6b7c]">{t("An approved leave moves the student's open deadlines later by its length.")}</p>
      <ul className="grid gap-[0.6em]">
        {shown.map((r) => (
          <LeaveRow
            key={r.id}
            row={r}
            onDone={() => {
              void reload();
              onChanged();
            }}
          />
        ))}
      </ul>
    </section>
  );
}

function LeaveRow({ row, onDone }: { row: AdminLeaveRequest; onDone: () => void }) {
  const t = useT();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const decide = (approve: boolean) => {
    setBusy(true);
    setErr(null);
    decideAdminLeave(row.id, approve, note.trim()).then(onDone, (e) => {
      setErr(errorMessage(e, t("Something went wrong. Please try again.")));
      setBusy(false);
    });
  };
  const status = STATUS[row.status];
  return (
    <li className="rounded-[0.8em] border border-[#e3ebf3] px-[0.8em] py-[0.65em] text-[0.78em]">
      <div className="flex flex-wrap items-center justify-between gap-[0.4em]">
        <p className="font-semibold text-[#0b1b2b]">{row.studentName}</p>
        <span className={`rounded-full px-[0.7em] py-[0.15em] text-[0.85em] font-semibold ${status.tone}`}>{t(status.label)}</span>
      </div>
      <p className="mt-[0.2em] text-[#3d4f61]" dir="ltr">
        {row.startDate} → {row.endDate}
      </p>
      <p className="mt-[0.2em] text-[#5b6b7c]">{row.reason}</p>
      {row.decisionNote && <p className="mt-[0.2em] text-[#8a97a6]">{row.decisionNote}</p>}
      {row.status === "Pending" && !rejecting && (
        <div className="mt-[0.5em] flex gap-[0.35em]">
          <button type="button" disabled={busy} onClick={() => decide(true)} className="inline-flex items-center gap-[0.3em] rounded-full bg-[#17935f] px-[0.8em] py-[0.3em] font-semibold text-white disabled:opacity-50">
            <Check className="size-[1em]" /> {t("Approve")}
          </button>
          <button type="button" disabled={busy} onClick={() => setRejecting(true)} className="inline-flex items-center gap-[0.3em] rounded-full border border-[#e3ebf3] px-[0.8em] py-[0.3em] font-semibold text-[#3d4f61]">
            <X className="size-[1em]" /> {t("Reject")}
          </button>
        </div>
      )}
      {rejecting && (
        <div className="mt-[0.5em] grid gap-[0.4em]">
          <textarea
            value={note}
            maxLength={500}
            rows={2}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("Why not? (optional)")}
            className="w-full rounded-[0.6em] border border-[#d6dde6] px-[0.6em] py-[0.4em] text-[1em] outline-none focus:border-[#0b89a6]"
          />
          <div className="flex gap-[0.35em]">
            <button type="button" disabled={busy} onClick={() => decide(false)} className="rounded-full bg-[#b83232] px-[0.8em] py-[0.3em] font-semibold text-white disabled:opacity-50">
              {t("Reject")}
            </button>
            <button type="button" onClick={() => setRejecting(false)} className="px-[0.5em] font-semibold text-[#3d4f61]">
              {t("Cancel")}
            </button>
          </div>
        </div>
      )}
      {err && <p className="mt-[0.3em] text-[#b83232]">{err}</p>}
    </li>
  );
}
