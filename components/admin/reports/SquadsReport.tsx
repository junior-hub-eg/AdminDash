"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Download, OctagonAlert, Users, Video } from "lucide-react";
import type { SquadReportRow } from "@/lib/admin-api";
import { useI18n } from "@/lib/i18n/client";
import { tk } from "@/lib/i18n/translate";
import { DataTable, FIELD, ReportCard, StateBlock } from "@/components/report-kit";
import { CardFooter, downloadCsv, Pill } from "./ui";

const STATUS: Record<SquadReportRow["status"], { label: string; tone: "cyan" | "amber" | "green" }> = {
  InProgress: { label: tk("In progress"), tone: "cyan" },
  InReview: { label: tk("In review"), tone: "amber" },
  Completed: { label: tk("Completed"), tone: "green" },
};

const DECISION: Record<string, string> = { Approved: tk("Approved"), ChangesRequested: tk("Changes requested") };

/**
 * The squads report (phase E, 3 Dec 2026): every squad's progress, late and blocked tasks, risk, demo, peer evaluations
 * and reviews, filtered by status and downloadable as CSV.
 */
export function SquadsReport({ rows, error, onRetry }: { rows: SquadReportRow[] | null; error: string | null; onRetry: () => void }) {
  const { t, intl } = useI18n();
  const [status, setStatus] = useState<"all" | SquadReportRow["status"] | "atRisk">("all");
  const list = (rows ?? []).filter((r) => (status === "all" ? true : status === "atRisk" ? r.atRisk : r.status === status));
  const atRisk = (rows ?? []).filter((r) => r.atRisk).length;
  const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(intl, { day: "numeric", month: "short", year: "numeric" }) : "");

  const exportCsv = () =>
    downloadCsv(`squads-report-${new Date().toISOString().slice(0, 10)}.csv`, [
      [t("Squad"), t("Project"), t("Level"), t("Status"), t("Monitor"), t("Members"), t("Submitted"), t("Tasks done"), t("Tasks"),
        t("Progress"), t("Late tasks"), t("Blocked tasks"), t("At risk"), t("Demo video"), t("Peer evaluators"), t("Review rounds"),
        t("Last decision"), t("Average score"), t("Started"), t("Completed")],
      ...list.map((r) => [
        r.name, r.projectTitle, t(r.level), t(STATUS[r.status].label), r.monitorName ?? "", r.members, r.submitted, r.tasksDone, r.tasksTotal,
        `${r.progress}%`, r.lateTasks, r.blockedTasks, r.atRisk ? t("Yes") : t("No"), r.hasDemo ? t("Yes") : t("No"), r.peerReviewers,
        r.reviewRounds, r.lastDecision ? t(DECISION[r.lastDecision]) : "", r.averageScore ?? "", date(r.revealedUtc), date(r.completedUtc),
      ]),
    ]);

  return (
    <ReportCard
      icon={Users}
      title={t("Squads report")}
      description={t("Every squad's progress, late and blocked tasks, risk, demo video, peer evaluation and reviews.")}
      aside={
        rows && (
          <div className="flex flex-wrap items-center gap-[0.5em] print:hidden">
            <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={`${FIELD} w-auto py-[0.35em] text-[0.8em]`} aria-label={t("Status")}>
              <option value="all">{t("All squads")}</option>
              <option value="InProgress">{t("In progress")}</option>
              <option value="InReview">{t("In review")}</option>
              <option value="Completed">{t("Completed")}</option>
              <option value="atRisk">{t("At risk")}</option>
            </select>
            <button type="button" onClick={exportCsv} disabled={list.length === 0}
              className="inline-flex items-center gap-[0.35em] rounded-[0.7em] border border-[#d6dde6] bg-white px-[0.8em] py-[0.35em] text-[0.8em] font-semibold text-[#14365a] hover:bg-[#f3f6fb] disabled:opacity-50">
              <Download className="size-[1em]" /> {t("CSV")}
            </button>
          </div>
        )
      }
    >
      {!rows ? (
        <StateBlock error={error} onRetry={onRetry} className="mt-[1em]" />
      ) : (
        <DataTable
          label={t("Squads report")}
          rows={list}
          rowKey={(r) => r.squadId}
          defaultSort={{ key: "progress", dir: "asc" }}
          maxHeight="30em"
          empty={{ icon: Users, title: t("No squads match this filter.") }}
          columns={[
            {
              key: "name",
              header: t("Squad"),
              sort: (r) => r.name,
              cell: (r) => (
                <span className="grid">
                  <Link href={`/admin/squads/${r.squadId}`} className="font-bold text-[#0b1b2b] hover:underline">{r.name}</Link>
                  <span className="max-w-[16em] truncate text-[0.85em] text-[#5b6b7c]">{r.projectTitle}</span>
                </span>
              ),
            },
            { key: "status", header: t("Status"), sort: (r) => r.status, cell: (r) => <Pill tone={STATUS[r.status].tone}>{t(STATUS[r.status].label)}</Pill> },
            { key: "monitor", header: t("Monitor"), sort: (r) => r.monitorName ?? "", cell: (r) => r.monitorName ?? t("No monitor") },
            { key: "progress", header: t("Progress"), align: "end", sort: (r) => r.progress,
              cell: (r) => <span dir="ltr"><b className="text-[#0b89a6]">{r.progress}%</b> <span className="text-[0.85em] text-[#5b6b7c]">{r.tasksDone}/{r.tasksTotal}</span></span> },
            { key: "submitted", header: t("Submitted"), align: "end", sort: (r) => r.submitted, cell: (r) => <span dir="ltr">{r.submitted}/{r.members}</span> },
            {
              key: "flags",
              header: t("Flags"),
              sort: (r) => (r.atRisk ? 100 : 0) + r.lateTasks + r.blockedTasks,
              cell: (r) => (
                <span className="flex flex-wrap gap-[0.3em]">
                  {r.atRisk && <Pill tone="red"><AlertTriangle className="size-[1em]" /> {t("At risk")}</Pill>}
                  {r.lateTasks > 0 && <Pill tone="amber">{t("{n} late", { n: r.lateTasks })}</Pill>}
                  {r.blockedTasks > 0 && <Pill tone="red"><OctagonAlert className="size-[1em]" /> {t("{n} blocked", { n: r.blockedTasks })}</Pill>}
                  {!r.atRisk && r.lateTasks === 0 && r.blockedTasks === 0 && <span className="text-[#8a97a6]">—</span>}
                </span>
              ),
            },
            { key: "demo", header: t("Demo"), sort: (r) => (r.hasDemo ? 1 : 0),
              cell: (r) => (r.hasDemo ? <Pill tone="green"><Video className="size-[1em]" /> {t("Yes")}</Pill> : <span className="text-[#8a97a6]">—</span>) },
            { key: "peers", header: t("Peer evaluators"), align: "end", sort: (r) => r.peerReviewers, cell: (r) => <span dir="ltr">{r.peerReviewers}/{r.members}</span> },
            { key: "review", header: t("Review"), sort: (r) => r.reviewRounds,
              cell: (r) => r.lastDecision ? <span>{t(DECISION[r.lastDecision])}{r.averageScore != null && <span dir="ltr" className="text-[#5b6b7c]"> · {r.averageScore}</span>}</span> : <span className="text-[#8a97a6]">—</span> },
          ]}
        />
      )}
      {rows && (
        <CardFooter>
          <span>{t("{shown} of {total} squads", { shown: list.length, total: rows.length })}</span>
          <span>{t("At risk")}: <b className="text-[#c03d3d]">{atRisk}</b></span>
        </CardFooter>
      )}
    </ReportCard>
  );
}
