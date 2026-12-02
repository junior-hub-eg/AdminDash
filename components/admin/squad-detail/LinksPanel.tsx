"use client";

import { useCallback, useState } from "react";
import { Check, ExternalLink, LoaderCircle, Plus, RefreshCw, Trash2 } from "lucide-react";
import {
  getSquadLinks,
  markLinkAccess,
  saveSquadLinks,
  syncSquadLinks,
  type AdminSquadLinks,
  type LinkAccess,
  type SquadLinkKind,
} from "@/lib/admin-api";
import { ApiError, errorMessage } from "@/lib/api-client";
import { useT } from "@/lib/i18n/client";
import { tk } from "@/lib/i18n/translate";
import { LoadState, useAdminData } from "../admin-data";
import { BTN_PRIMARY, INPUT, PANEL } from "../page-parts";
import { Avatar } from "./parts";

const KINDS: { kind: SquadLinkKind; label: string }[] = [
  { kind: "GitHub", label: "GitHub" },
  { kind: "Figma", label: "Figma" },
  { kind: "LiveSite", label: tk("Live site") },
  { kind: "Api", label: tk("API / server") },
  { kind: "Demo", label: tk("Demo") },
  { kind: "TestReport", label: tk("Test report") },
  { kind: "Standup", label: tk("Standup") },
  { kind: "Grooming", label: tk("Grooming") },
  { kind: "Other", label: tk("Other") },
];
const label = (kind: SquadLinkKind) => KINDS.find((k) => k.kind === kind)?.label ?? kind;

const ACCESS: Record<LinkAccess, { label: string; tone: string }> = {
  None: { label: tk("Not shared"), tone: "bg-[#eef3fb] text-[#5b6b7c]" },
  Pending: { label: tk("Pending"), tone: "bg-[#fff4e0] text-[#a35f00]" },
  Invited: { label: tk("Invited"), tone: "bg-[#e3f3fb] text-[#0b6f86]" },
  Granted: { label: tk("Has access"), tone: "bg-[#dff7ea] text-[#17935f]" },
  ReadOnly: { label: tk("Read-only"), tone: "bg-[#eef3fb] text-[#3d4f61]" },
  Failed: { label: tk("Failed"), tone: "bg-[#fdecec] text-[#b83232]" },
};

type Row = { studentId: string; kind: SquadLinkKind; url: string };

/**
 * The squad's project links (decisions of 2 Dec 2026): the admin writes each member's links (the repository in the
 * Junior Hub organisation, the Figma file, the live site...). GitHub links send the member an invite with their GitHub
 * username; the Figma file is shared in Figma by hand and marked here.
 */
export function LinksPanel({ squadId }: { squadId: string }) {
  const t = useT();
  const load = useCallback(() => getSquadLinks(squadId), [squadId]);
  const res = useAdminData(load, tk("We couldn't load the links. Please try again."));
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const data = res.data;

  async function run(key: string, work: () => Promise<AdminSquadLinks>, fail: string) {
    setBusy(key);
    setError(null);
    try {
      res.setData(await work());
      return true;
    } catch (e) {
      const fields = e instanceof ApiError ? e.problem?.errors : undefined;
      setError(fields ? t(Object.values(fields).flat()[0]) : errorMessage(e, t(fail)));
      return false;
    } finally {
      setBusy(null);
    }
  }

  if (!data) return <LoadState error={res.error} onRetry={res.reload} />;
  const current = data.members.filter((m) => m.current);
  const startEditing = () =>
    setRows(data.members.flatMap((m) => m.links.map((l) => ({ studentId: m.studentId, kind: l.kind, url: l.url }))));
  const update = (i: number, row: Partial<Row>) => setRows((r) => r!.map((x, j) => (j === i ? { ...x, ...row } : x)));

  return (
    <section className={`${PANEL} grid gap-[1em] p-[1.3em]`}>
      <header className="flex flex-wrap items-center gap-[0.6em]">
        <div>
          <h3 className="text-[1.05em] font-bold text-[#0b1b2b]">{t("Project links & access")}</h3>
          <p className="text-[0.78em] text-[#5b6b7c]">
            {t("GitHub links invite the member with their GitHub username. Share the Figma file in Figma, then mark it here.")}
          </p>
        </div>
        <div className="ms-auto flex gap-[0.5em]">
          {!rows && (
            <>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void run("sync", () => syncSquadLinks(squadId), "We couldn't send the invites. Please try again.")}
                className="inline-flex items-center gap-[0.4em] rounded-[0.7em] bg-[#eef3fb] px-[1em] py-[0.55em] text-[0.82em] font-semibold text-[#14365a] hover:bg-[#e3ecf7] disabled:opacity-50"
              >
                {busy === "sync" ? <LoaderCircle className="size-[1em] animate-spin" /> : <RefreshCw className="size-[1em]" />} {t("Sync GitHub access")}
              </button>
              <button type="button" onClick={startEditing} className={BTN_PRIMARY}>
                {t("Edit links")}
              </button>
            </>
          )}
        </div>
      </header>

      {error && (
        <p role="alert" className="rounded-[0.6em] bg-[#fdecec] px-[0.8em] py-[0.5em] text-[0.82em] font-semibold text-[#b83232]">
          {error}
        </p>
      )}

      {rows ? (
        <form
          className="grid gap-[0.6em] text-[0.82em]"
          onSubmit={async (e) => {
            e.preventDefault();
            const sent = rows.filter((r) => r.url.trim()).map((r) => ({ ...r, url: r.url.trim() }));
            if (await run("save", () => saveSquadLinks(squadId, sent), "We couldn't save the links. Please try again.")) setRows(null);
          }}
        >
          {rows.map((row, i) => (
            <div key={i} className="grid gap-[0.5em] sm:grid-cols-[12em_9em_minmax(0,1fr)_auto]">
              <select value={row.studentId} onChange={(e) => update(i, { studentId: e.target.value })} aria-label={t("Student")} className={INPUT}>
                {current.map((m) => (
                  <option key={m.studentId} value={m.studentId}>
                    {m.fullName}
                  </option>
                ))}
              </select>
              <select value={row.kind} onChange={(e) => update(i, { kind: e.target.value as SquadLinkKind })} aria-label={t("Kind")} className={INPUT}>
                {KINDS.map((k) => (
                  <option key={k.kind} value={k.kind}>
                    {t(k.label)}
                  </option>
                ))}
              </select>
              <input
                dir="ltr"
                value={row.url}
                maxLength={500}
                onChange={(e) => update(i, { url: e.target.value })}
                placeholder={row.kind === "GitHub" ? "https://github.com/junior-hub-eg/repo" : row.kind === "Figma" ? "https://www.figma.com/design/…" : "https://…"}
                aria-label={t("Link")}
                className={INPUT}
              />
              <button
                type="button"
                onClick={() => setRows((r) => r!.filter((_, j) => j !== i))}
                aria-label={t("Remove link")}
                className="grid size-[2.4em] place-items-center rounded-[0.6em] bg-[#fdecec] text-[#b83232]"
              >
                <Trash2 className="size-[1em]" />
              </button>
            </div>
          ))}
          <button
            type="button"
            disabled={current.length === 0}
            onClick={() => setRows((r) => [...r!, { studentId: current[0]?.studentId ?? "", kind: "GitHub", url: "" }])}
            className="inline-flex items-center gap-[0.4em] justify-self-start rounded-[0.6em] border border-dashed border-[#b9c8d8] px-[0.9em] py-[0.45em] font-semibold text-[#3d4f61] hover:bg-[#f3f6fb]"
          >
            <Plus className="size-[1em]" /> {t("Add a link")}
          </button>
          <div className="flex justify-end gap-[0.5em]">
            <button type="button" onClick={() => setRows(null)} className="rounded-[0.7em] px-[1em] py-[0.55em] font-semibold text-[#3d4f61] hover:bg-[#eef3fb]">
              {t("Cancel")}
            </button>
            <button type="submit" disabled={busy !== null} className={BTN_PRIMARY}>
              {busy === "save" && <LoaderCircle className="size-[1em] animate-spin" />} {t("Save links")}
            </button>
          </div>
        </form>
      ) : (
        <ul className="grid gap-[0.8em] md:grid-cols-2">
          {data.members.map((m) => (
            <li key={m.studentId} className="grid min-w-0 gap-[0.6em] rounded-[0.9em] border border-[#e3ebf3] p-[0.9em]">
              <div className="flex items-center gap-[0.6em]">
                <Avatar name={m.fullName} photoUrl={m.photoUrl} className="size-[2.2em]" />
                <div className="min-w-0">
                  <p className="truncate text-[0.9em] font-bold text-[#0b1b2b]">
                    {m.fullName} {!m.current && <span className="text-[0.8em] font-medium text-[#8a97a6]">· {t("Left the squad")}</span>}
                  </p>
                  <p className="text-[0.74em] text-[#5b6b7c]">{t(m.role)}</p>
                </div>
              </div>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-[0.6em] gap-y-[0.2em] text-[0.76em]">
                <dt className="text-[#5b6b7c]">GitHub</dt>
                <dd dir="ltr" className="truncate font-semibold text-[#0b1b2b]">{m.githubUsername ? `@${m.githubUsername}` : <span className="text-[#a35f00]">{t("Not given yet")}</span>}</dd>
                <dt className="text-[#5b6b7c]">Figma</dt>
                <dd dir="ltr" className="truncate font-semibold text-[#0b1b2b]">{m.figmaEmail ?? <span className="text-[#a35f00]">{t("Not given yet")}</span>}</dd>
              </dl>
              {m.links.length === 0 ? (
                <p className="text-[0.76em] text-[#8a97a6]">{t("No links yet")}</p>
              ) : (
                <ul className="grid gap-[0.45em]">
                  {m.links.map((l) => {
                    const access = ACCESS[l.access] ?? ACCESS.None;
                    return (
                      <li key={l.id} className="grid gap-[0.3em] rounded-[0.7em] bg-[#f6f9fc] p-[0.55em] text-[0.78em]">
                        <div className="flex min-w-0 flex-wrap items-center gap-[0.4em]">
                          <a href={l.url} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-[0.3em] font-semibold text-[#0b89a6] hover:underline">
                            {t(label(l.kind))} <ExternalLink className="size-[0.95em] shrink-0" />
                          </a>
                          <span className={`rounded-full px-[0.6em] py-[0.1em] text-[0.9em] font-semibold ${access.tone}`}>{t(access.label)}</span>
                          {l.kind !== "GitHub" && (
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() => void run(l.id, () => markLinkAccess(l.id, l.access !== "Granted"), "We couldn't save the access. Please try again.")}
                              className="ms-auto inline-flex items-center gap-[0.3em] rounded-full bg-white px-[0.7em] py-[0.15em] font-semibold text-[#14365a] shadow-sm disabled:opacity-50"
                            >
                              {busy === l.id ? <LoaderCircle className="size-[0.9em] animate-spin" /> : <Check className="size-[0.9em]" />}
                              {l.access === "Granted" ? t("Unmark") : t("Mark as shared")}
                            </button>
                          )}
                        </div>
                        <p dir="ltr" className="truncate text-[0.92em] text-[#5b6b7c]">{l.url}</p>
                        {l.accessNote && <p className="text-[0.92em] text-[#8a5300]">{t(l.accessNote)}</p>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
