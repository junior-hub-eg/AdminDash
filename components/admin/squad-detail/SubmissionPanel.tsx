"use client";

import { useCallback } from "react";
import { ExternalLink, Lock, PlayCircle, Star } from "lucide-react";
import { getAdminSubmissionExtras, type AdminPeerSummary } from "@/lib/admin-api";
import { useT } from "@/lib/i18n/client";
import { tk } from "@/lib/i18n/translate";
import { useAdminData } from "../admin-data";
import { PANEL } from "../page-parts";

function Score({ label, value }: { label: string; value: number | null }) {
  return (
    <span className="flex items-center justify-between gap-[0.5em]">
      <span className="text-[#5b6b7c]">{label}</span>
      <span className="flex items-center gap-[0.2em] font-semibold text-[#0b1b2b]">
        <Star className="size-[0.95em] fill-[#f5b400] text-[#f5b400]" /> {value?.toFixed(1) ?? "—"}
      </span>
    </span>
  );
}

function Peer({ peer }: { peer: AdminPeerSummary }) {
  const t = useT();
  return (
    <li className="rounded-[0.8em] border border-[#e3ebf3] px-[0.8em] py-[0.6em] text-[0.75em]">
      <p className="flex items-center justify-between gap-[0.4em]">
        <span className="truncate font-semibold text-[#0b1b2b]">{peer.fullName}</span>
        <span className="text-[#8a97a6]">{peer.count === 1 ? t("1 rating") : t("{n} ratings", { n: peer.count })}</span>
      </p>
      {peer.count > 0 && (
        <div className="mt-[0.3em] grid gap-[0.15em]">
          <Score label={t("Teamwork")} value={peer.teamwork} />
          <Score label={t("Communication")} value={peer.communication} />
          <Score label={t("Delivery")} value={peer.delivery} />
        </div>
      )}
      {peer.comments.map((c, i) => (
        <p key={i} className="mt-[0.3em] rounded-[0.5em] bg-[#f3f6fb] px-[0.5em] py-[0.25em] text-[#3d4f61]">“{c}”</p>
      ))}
    </li>
  );
}

/** Phase E (3 Dec 2026): the squad's demo video and its members' anonymous peer evaluations. */
export function SubmissionPanel({ squadId }: { squadId: string }) {
  const t = useT();
  const load = useCallback(() => getAdminSubmissionExtras(squadId), [squadId]);
  const { data } = useAdminData(load, tk("We couldn't load the demo and peer evaluation."));
  if (!data) return null;
  return (
    <section className={`${PANEL} p-[1.1em]`}>
      <h3 className="mb-[0.7em] flex items-center gap-[0.5em] text-[1em] font-bold text-[#0b1b2b]">
        <PlayCircle className="size-[1.1em] text-[#0b89a6]" /> {t("Demo and peer evaluation")}
      </h3>
      {data.demoVideoUrl ? (
        <a href={data.demoVideoUrl} target="_blank" rel="noopener noreferrer" dir="ltr"
          className="flex items-center gap-[0.4em] rounded-[0.7em] bg-[#e0f6fc] px-[0.8em] py-[0.5em] text-[0.78em] font-semibold text-[#0b6f86] hover:underline">
          <span className="min-w-0 flex-1 truncate">{data.demoVideoUrl}</span> <ExternalLink className="size-[1em] shrink-0" />
        </a>
      ) : (
        <p className="rounded-[0.7em] bg-[#fff4e0] px-[0.8em] py-[0.5em] text-[0.78em] font-semibold text-[#a35f00]">{t("No demo video yet.")}</p>
      )}
      {data.demoSetByName && <p className="mt-[0.3em] text-[0.7em] text-[#8a97a6]">{t("Added by {name}", { name: data.demoSetByName })}</p>}
      <p className="mt-[0.9em] flex items-center gap-[0.35em] text-[0.75em] font-semibold text-[#3d4f61]">
        <Lock className="size-[0.95em]" /> {t("{a} of {b} members rated", { a: data.reviewersDone, b: data.reviewersTotal })}
      </p>
      <p className="mb-[0.5em] text-[0.68em] text-[#8a97a6]">{t("Anonymous: you see the averages and comments, never who wrote them. Students never see theirs.")}</p>
      <ul className="grid gap-[0.5em]">
        {data.peerReviews.map((p) => (
          <Peer key={p.studentId} peer={p} />
        ))}
      </ul>
    </section>
  );
}
