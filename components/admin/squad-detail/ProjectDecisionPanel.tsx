"use client";

import { useState } from "react";
import { CheckCircle2, LoaderCircle, RotateCcw } from "lucide-react";
import { reviewAdminProject } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api-client";
import { useT } from "@/lib/i18n/client";
import { FIELD } from "../AdminPageFrame";
import { BTN_PRIMARY, BTN_SECONDARY, PANEL } from "../page-parts";

/**
 * 3 Dec 2026: a project every member submitted waits for a decision. The admin can approve it (the project is
 * completed and the students move up) or send it back with what to change, as the squad's mentor does.
 */
export function ProjectDecisionPanel({ squadId, onDecided }: { squadId: string; onDecided: () => void }) {
  const t = useT();
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState<"Approved" | "ChangesRequested" | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const decide = (decision: "Approved" | "ChangesRequested") => {
    if (!feedback.trim()) return setError(t("Write your feedback to the squad first."));
    setBusy(decision);
    setError(null);
    reviewAdminProject(squadId, decision, feedback.trim()).then(onDecided, (e) => {
      setError(errorMessage(e));
      setBusy(null);
      setConfirm(false);
    });
  };

  return (
    <section className={`${PANEL} border-[#0b89a6] p-[1.1em]`}>
      <h3 className="text-[1em] font-bold text-[#0b1b2b]">{t("Project waiting for a decision")}</h3>
      <p className="mt-[0.3em] text-[0.75em] text-[#5b6b7c]">
        {t("Every member submitted. Approve to complete the project, or send it back with what to change. The students and the mentor are told.")}
      </p>
      <textarea
        rows={3}
        maxLength={2000}
        value={feedback}
        onChange={(e) => setFeedback(e.target.value)}
        placeholder={t("Feedback to the squad")}
        className={`${FIELD} mt-[0.7em] h-auto py-2 text-[0.8em]`}
      />
      {error && <p role="alert" className="mt-[0.5em] rounded-lg bg-[#fdecec] px-3 py-2 text-[0.75em] font-semibold text-[#b83232]">{error}</p>}
      {confirm ? (
        <div className="mt-[0.7em] grid gap-[0.5em] text-[0.75em]">
          <p className="font-semibold text-[#0b1b2b]">{t("Approve and complete this project? This cannot be undone.")}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!!busy} onClick={() => decide("Approved")} className={BTN_PRIMARY}>
              {busy === "Approved" ? <LoaderCircle className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />} {t("Yes, approve")}
            </button>
            <button type="button" disabled={!!busy} onClick={() => setConfirm(false)} className={BTN_SECONDARY}>
              {t("Cancel")}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-[0.7em] flex flex-wrap gap-2">
          <button type="button" disabled={!!busy} onClick={() => (feedback.trim() ? setConfirm(true) : decide("Approved"))} className={BTN_PRIMARY}>
            <CheckCircle2 className="size-4" /> {t("Approve project")}
          </button>
          <button type="button" disabled={!!busy} onClick={() => decide("ChangesRequested")} className={BTN_SECONDARY}>
            {busy === "ChangesRequested" ? <LoaderCircle className="size-4 animate-spin" /> : <RotateCcw className="size-4" />} {t("Request changes")}
          </button>
        </div>
      )}
    </section>
  );
}
