"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock3,
  ExternalLink,
  PenTool,
  GitCommitHorizontal,
  GitMerge,
  LoaderCircle,
  RotateCcw,
  Sparkles,
  Star,
  TimerReset,
} from "lucide-react";
import { errorMessage } from "@/lib/api-client";
import { avatarOrDefault } from "@/lib/avatars";
import type { ClockSprint, MemberSprint, ProjectClock as Clock, SprintReport } from "@/lib/admin-api";
import { useI18n } from "@/lib/i18n/client";
import { tk } from "@/lib/i18n/translate";

const SPRINT_STATUS: Record<ClockSprint["status"], string> = { Planned: tk("Planned"), Active: tk("Current sprint"), Closed: tk("Closed") };
const PROJECT_STATUS: Record<Clock["status"], string> = { InProgress: tk("In progress"), InReview: tk("In review"), Completed: tk("Completed") };
const TASK_STATUS: Record<string, string> = { ToDo: tk("To do"), InProgress: tk("In progress"), Review: tk("In review"), Done: tk("Done") };
const DECISION: Record<string, string> = { Approved: tk("Approved"), ChangesRequested: tk("Changes requested") };

const FILL: Record<ClockSprint["status"], string> = { Closed: "#12939b", Active: "#f0a020", Planned: "#9fb3c8" };

/** An arc of the ring from one angle to another (degrees, clockwise from the top). */
function arc(cx: number, cy: number, r: number, from: number, to: number) {
  const point = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return `${(cx + r * Math.cos(rad)).toFixed(2)} ${(cy + r * Math.sin(rad)).toFixed(2)}`;
  };
  return `M ${point(from)} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to)}`;
}

/** The ring: a segment per sprint, filled by its tasks done; a segment opens its sprint. */
function Ring({ clock, selected, onSelect }: { clock: Clock; selected: string | null; onSelect: (id: string) => void }) {
  const { t } = useI18n();
  const n = clock.sprints.length;
  const gap = n > 1 ? 4 : 0;
  const size = 360 / Math.max(n, 1);
  return (
    <svg viewBox="0 0 200 200" className="mx-auto block size-[13em] shrink-0" role="group" aria-label={t("Project clock")}>
      {clock.sprints.map((s, i) => {
        const from = i * size + gap / 2;
        const to = (i + 1) * size - gap / 2 - (n === 1 ? 0.01 : 0);
        const filled = from + ((to - from) * s.progress) / 100;
        const active = selected === s.id;
        return (
          <g
            key={s.id}
            role="button"
            tabIndex={0}
            aria-pressed={active}
            aria-label={t("{name}: {n}% done", { name: s.name, n: s.progress })}
            className="cursor-pointer outline-none [&:focus-visible>path:first-child]:stroke-[#14365a]"
            onClick={() => onSelect(s.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(s.id);
              }
            }}
          >
            <title>{`${s.name} · ${s.progress}%`}</title>
            <path d={arc(100, 100, 78, from, to)} fill="none" stroke="#e4ecf4" strokeWidth={active ? 26 : 20} strokeLinecap="butt" />
            {s.progress > 0 && (
              <path d={arc(100, 100, 78, from, filled)} fill="none" stroke={FILL[s.status]} strokeWidth={active ? 26 : 20} strokeLinecap="butt" />
            )}
          </g>
        );
      })}
      <text x="100" y="98" textAnchor="middle" className="fill-[#14365a] text-[30px] font-extrabold" direction="ltr">
        {clock.progress}%
      </text>
      <text x="100" y="120" textAnchor="middle" className="fill-[#14365a]/70 text-[11px] font-semibold">
        {t(PROJECT_STATUS[clock.status])}
      </text>
    </svg>
  );
}

function Stat({ icon: Icon, label, value, tone = "#14365a" }: { icon: typeof Star; label: string; value: React.ReactNode; tone?: string }) {
  return (
    <span className="inline-flex items-center gap-[0.3em] rounded-full bg-[#f2f6fa] px-[0.6em] py-[0.2em] text-[0.8em] font-semibold" style={{ color: tone }} title={label}>
      <Icon className="size-[1em]" aria-hidden />
      <span className="sr-only">{label}: </span>
      <span dir="ltr">{value}</span>
    </span>
  );
}

function MemberRow({ member, index }: { member: MemberSprint; index: number }) {
  const { t, intl } = useI18n();
  const [open, setOpen] = useState(false);
  const avatar = avatarOrDefault(member.photoUrl, index);
  const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(intl, { day: "numeric", month: "short" }) : "—");
  return (
    <li className="rounded-[1em] border border-[#e1e9f1] bg-white">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full flex-wrap items-center gap-[0.7em] p-[0.7em] text-start">
        <span className="relative block size-[2.4em] shrink-0 overflow-hidden rounded-full" style={{ backgroundColor: avatar.bg }}>
          <Image src={avatar.src} alt="" fill sizes="40px" className="object-cover" />
        </span>
        <span className="grid min-w-[8em] flex-1">
          <b className="text-[0.92em] text-[#14365a]">{member.fullName}</b>
          <span className="text-[0.78em] text-[#14365a]/60">{t(member.role)}</span>
        </span>
        <span className="flex flex-wrap gap-[0.35em]">
          <Stat icon={CheckCircle2} label={t("Tasks done")} value={`${member.tasksDone}/${member.tasksTotal}`} tone="#0f7a81" />
          {member.late > 0 && <Stat icon={AlertTriangle} label={t("Late tasks")} value={member.late} tone="#b83232" />}
          {member.extended > 0 && <Stat icon={TimerReset} label={t("Extended")} value={member.extended} tone="#a86a00" />}
          {member.returned > 0 && <Stat icon={RotateCcw} label={t("Returned")} value={member.returned} tone="#a86a00" />}
          {member.commits > 0 && <Stat icon={GitCommitHorizontal} label={t("Commits")} value={member.commits} />}
          {member.pullRequests > 0 && <Stat icon={GitMerge} label={t("Merged pull requests")} value={member.pullRequests} />}
          {member.figmaVersions > 0 && <Stat icon={PenTool} label={t("Figma versions")} value={member.figmaVersions} />}
          <Stat icon={Sparkles} label={t("XP")} value={`${member.xp} ${t("XP")}`} tone="#a86a00" />
          {member.mentorScore != null && <Stat icon={Star} label={t("Monitor's score")} value={`${member.mentorScore}/5`} tone="#6b3fb8" />}
        </span>
        <ChevronDown className={`size-[1.1em] shrink-0 text-[#14365a]/60 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="border-t border-[#e1e9f1] p-[0.7em]">
          {member.tasks.length === 0 ? (
            <p className="text-[0.82em] text-[#14365a]/60">{t("No tasks in this sprint.")}</p>
          ) : (
            <ul className="grid gap-[0.4em]">
              {member.tasks.map((task) => (
                <li key={task.id} className="flex flex-wrap items-center gap-[0.5em] rounded-[0.7em] bg-[#f7fafc] px-[0.7em] py-[0.45em] text-[0.82em]">
                  <span className="min-w-[10em] flex-1 font-semibold text-[#14365a]">{task.title}</span>
                  <span className={`rounded-full px-[0.6em] py-[0.1em] font-semibold ${task.status === "Done" ? "bg-[#e3f6ea] text-[#167a3e]" : "bg-[#eef3fb] text-[#14365a]"}`}>
                    {t(TASK_STATUS[task.status])}
                  </span>
                  <span className="text-[#14365a]/60" dir="ltr">{task.storyPoints} {t("pts")}</span>
                  <span className="text-[#14365a]/60">{t("Due")}: {date(task.dueDate)}</span>
                  {task.late && <span className="font-semibold text-[#b83232]">{t("Late")}</span>}
                  {task.extended && <span className="font-semibold text-[#a86a00]">{t("Extended")}</span>}
                  {task.returned > 0 && <span className="font-semibold text-[#a86a00]">{t("Returned {n}×", { n: task.returned })}</span>}
                  {task.evidenceUrl && (
                    <a href={task.evidenceUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-[0.25em] font-semibold text-[#0f7a81] hover:underline">
                      {t("Evidence")} <ExternalLink className="size-[0.9em]" />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

function SprintDetails({ report }: { report: SprintReport }) {
  const { t, intl } = useI18n();
  const day = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(intl, { day: "numeric", month: "short" });
  return (
    <div className="mt-[1em] grid gap-[0.8em]">
      <div className="flex flex-wrap items-baseline justify-between gap-[0.5em]">
        <h4 className="text-[1.05em] font-extrabold text-[#14365a]">
          {report.name} <span className="text-[0.8em] font-semibold text-[#14365a]/60">· {day(report.startDate)} – {day(report.endDate)}</span>
        </h4>
        <span className="flex flex-wrap gap-[0.35em]">
          <Stat icon={CheckCircle2} label={t("Tasks done")} value={`${report.tasksDone}/${report.tasksTotal}`} tone="#0f7a81" />
          <Stat icon={Sparkles} label={t("Story points")} value={`${report.pointsDone}/${report.pointsTotal} ${t("pts")}`} />
          {report.delays > 0 && <Stat icon={Clock3} label={t("Delays")} value={t("{n} delays", { n: report.delays })} tone="#b83232" />}
        </span>
      </div>
      <ul className="grid gap-[0.5em]">
        {report.members.map((m, i) => (
          <MemberRow key={m.studentId} member={m} index={i} />
        ))}
      </ul>
      {report.reviews.length > 0 && (
        <div className="grid gap-[0.4em]">
          <h5 className="text-[0.9em] font-bold text-[#14365a]">{t("Project reviews")}</h5>
          {report.reviews.map((r) => (
            <div key={`${r.round}-${r.createdUtc}`} className="rounded-[0.8em] bg-[#f7fafc] px-[0.8em] py-[0.5em] text-[0.85em] text-[#14365a]">
              <b>{t("Round {n}", { n: r.round })}</b> ·{" "}
              <span className={r.decision === "Approved" ? "font-semibold text-[#167a3e]" : "font-semibold text-[#a86a00]"}>{t(DECISION[r.decision])}</span>
              {r.averageScore != null && <span dir="ltr"> · {r.averageScore}/5</span>}
              {r.feedback && <p className="mt-[0.2em] text-[#14365a]/80">{r.feedback}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * The project clock (phase F, 3 Dec 2026): a ring split into the project's sprints, each segment filled by its tasks
 * done. A segment opens that sprint: what each member did and the project reviews. Ported from the Frontend for the admin; the
 * loaders read the admin endpoints.
 */
export function ProjectClock({
  squadId,
  loadClock,
  loadSprint,
  className = "",
  header,
}: {
  squadId: string;
  loadClock: (squadId: string) => Promise<Clock>;
  loadSprint: (squadId: string, sprintId: string) => Promise<SprintReport>;
  className?: string;
  header?: React.ReactNode;
}) {
  const { t, intl } = useI18n();
  const [clock, setClock] = useState<Clock | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [report, setReport] = useState<SprintReport | null>(null);

  useEffect(() => {
    let active = true;
    loadClock(squadId).then(
      (c) => {
        if (!active) return;
        setClock(c);
        setError(null);
        // Open the current sprint, or the last one once the project ended.
        setSelected((c.sprints.find((s) => s.status === "Active") ?? c.sprints[c.sprints.length - 1])?.id ?? null);
      },
      (e) => active && setError(errorMessage(e)),
    );
    return () => {
      active = false;
    };
  }, [squadId, loadClock]);

  const open = useCallback((id: string) => setSelected((cur) => (cur === id ? cur : id)), []);

  useEffect(() => {
    if (!selected) return;
    let active = true;
    loadSprint(squadId, selected).then(
      (r) => active && setReport(r),
      (e) => active && setError(errorMessage(e)),
    );
    return () => {
      active = false;
    };
  }, [squadId, selected, loadSprint]);

  const day = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(intl, { day: "numeric", month: "short" });

  return (
    <section className={`p-[1em] ${className}`} aria-label={t("Project clock")}>
      <div className="flex flex-wrap items-center justify-between gap-[0.5em]">
        <h3 className="flex items-center gap-[0.4em] text-[1.05em] font-extrabold text-[#14365a]">
          <Clock3 className="size-[1.1em] text-[#12939b]" /> {t("Project clock")}
        </h3>
        {header}
      </div>
      {error && !clock && <p role="alert" className="mt-[0.6em] text-[0.85em] text-[#b83232]">{error}</p>}
      {!clock && !error && <LoaderCircle className="mx-auto my-[2em] size-[1.6em] animate-spin text-[#12939b]" aria-label={t("Loading")} />}
      {clock && clock.sprints.length === 0 && <p className="mt-[0.6em] text-[0.85em] text-[#14365a]/70">{t("No sprints yet.")}</p>}
      {clock && clock.sprints.length > 0 && (
        <>
          <div className="mt-[0.6em] flex flex-wrap items-center justify-center gap-[1.2em]">
            <Ring clock={clock} selected={selected} onSelect={open} />
            <ul className="grid min-w-[12em] flex-1 gap-[0.35em]">
              {clock.sprints.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => open(s.id)}
                    aria-pressed={selected === s.id}
                    className={`flex w-full items-center gap-[0.6em] rounded-[0.8em] px-[0.7em] py-[0.4em] text-start text-[0.85em] ${selected === s.id ? "bg-[#e4f4f5] ring-1 ring-[#12939b]" : "hover:bg-[#f2f6fa]"}`}
                  >
                    <span className="size-[0.75em] shrink-0 rounded-full" style={{ backgroundColor: FILL[s.status] }} aria-hidden />
                    <span className="grid flex-1">
                      <b className="text-[#14365a]">{s.name}</b>
                      <span className="text-[0.85em] text-[#14365a]/60">
                        {day(s.startDate)} – {day(s.endDate)} · {t(SPRINT_STATUS[s.status])}
                      </span>
                    </span>
                    <span className="text-end font-bold text-[#14365a]" dir="ltr">
                      {s.progress}%<span className="block text-[0.8em] font-medium text-[#14365a]/60">{s.tasksDone}/{s.tasksTotal}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {report && report.sprintId === selected ? (
            <SprintDetails report={report} />
          ) : error ? (
            <p role="alert" className="mt-[0.8em] text-[0.85em] text-[#b83232]">{error}</p>
          ) : (
            <LoaderCircle className="mx-auto my-[1.5em] size-[1.4em] animate-spin text-[#12939b]" aria-label={t("Loading")} />
          )}
        </>
      )}
    </section>
  );
}
