"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import {
  addSquadTask,
  finishSquadProject,
  completeSquadSprint,
  setSquadMonitor,
  updateAdminSprint,
  updateAdminTask,
  type AdminMentor,
  type AdminSprint,
  type AdminSquadTask,
  addStudentToSquad,
  getSquadAvailableStudents,
  SQUAD_ROLES,
  squadRoleForTrack,
  updateSquadProject,
  type AdminSquadFull,
  type AvailableSquadStudent,
  type SquadRole,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api-client";
import { useT } from "@/lib/i18n/client";
import { tk } from "@/lib/i18n/translate";
import { AdminDialog, FIELD } from "../AdminPageFrame";
import { BTN_PRIMARY, BTN_SECONDARY } from "../page-parts";

/** Runs a save, shows its error, and closes the dialog when it worked. */
function useSave(onClose: () => void) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(work: () => Promise<void>, fail: string) {
    setSaving(true);
    setError(null);
    try {
      await work();
      onClose();
    } catch (e) {
      setError(errorMessage(e, fail));
    } finally {
      setSaving(false);
    }
  }
  return { saving, error, run };
}

function Footer({ saving, error, onClose, label }: { saving: boolean; error: string | null; onClose: () => void; label: string }) {
  const t = useT();
  return (
    <>
      {error && <p role="alert" className="rounded-lg bg-[#fdecec] px-3 py-2 font-semibold text-[#b83232]">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={BTN_SECONDARY}>
          {t("Cancel")}
        </button>
        <button type="submit" disabled={saving} className={BTN_PRIMARY}>
          {saving && <LoaderCircle className="size-4 animate-spin" />} {t(label)}
        </button>
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  const t = useT();
  return (
    <label className="grid gap-1 font-semibold">
      {t(label)}
      {children}
    </label>
  );
}

/** "Squad Settings": the squad's name and its project (PUT admin/squads/{id}/project). */
export function SquadSettingsDialog({
  open,
  onClose,
  squad,
  onSaved,
  mentors,
}: {
  open: boolean;
  onClose: () => void;
  squad: AdminSquadFull;
  onSaved: (squad: AdminSquadFull) => void;
  /** Active mentors the admin can make the squad's monitor (2 Dec 2026: the admin may change the mentor). */
  mentors?: AdminMentor[] | null;
}) {
  const [name, setName] = useState(squad.name);
  const [title, setTitle] = useState(squad.projectTitle);
  const [description, setDescription] = useState(squad.projectDescription);
  const [monitor, setMonitor] = useState(squad.monitor?.id ?? "");
  const { saving, error, run } = useSave(onClose);
  const t = useT();
  const choices = (mentors ?? []).filter((m) => m.isActive || m.id === squad.monitor?.id);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(
      async () => {
        if (monitor && monitor !== (squad.monitor?.id ?? "")) await setSquadMonitor(squad.id, monitor);
        // Only changed fields: the project is locked after it was submitted, the name never is.
        onSaved(
          await updateSquadProject(squad.id, {
            name,
            projectTitle: title !== squad.projectTitle ? title : undefined,
            projectDescription: description !== squad.projectDescription ? description : undefined,
          }),
        );
      },
      tk("We couldn't save the squad. Please try again."),
    );
  };

  return (
    <AdminDialog open={open} title="Squad Settings" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-3 text-[0.8rem]">
        <Field label="Squad name">
          <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className={FIELD} />
        </Field>
        <Field label="Project title">
          <input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className={FIELD} />
        </Field>
        <Field label="Project description">
          <textarea
            required
            maxLength={1000}
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`${FIELD} h-auto py-2`}
          />
        </Field>
        <Field label="Mentor (monitor)">
          <select value={monitor} onChange={(e) => setMonitor(e.target.value)} className={FIELD}>
            {!squad.monitor && <option value="">{t("No monitor yet")}</option>}
            {choices.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} · {m.trackName}
              </option>
            ))}
          </select>
        </Field>
        <Footer saving={saving} error={error} onClose={onClose} label="Save" />
      </form>
    </AdminDialog>
  );
}

/** "+ Add Task": a task in the active sprint, for one member or the whole squad. */
export function AddTaskDialog({
  open,
  onClose,
  squad,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  squad: AdminSquadFull;
  onSaved: (squad: AdminSquadFull) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignee, setAssignee] = useState("");
  const [points, setPoints] = useState(3);
  // The deadline (2 Dec 2026); empty = the sprint's last day.
  const [due, setDue] = useState("");
  const { saving, error, run } = useSave(() => {
    setTitle("");
    setDue("");
    setDescription("");
    onClose();
  });
  const t = useT();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(
      async () =>
        onSaved(
          await addSquadTask(squad.id, {
            title: title.trim(),
            description: description.trim() || undefined,
            assigneeStudentId: assignee || null,
            storyPoints: points,
            dueDate: due || undefined,
          }),
        ),
      tk("We couldn't add the task. Please try again."),
    );
  };

  return (
    <AdminDialog open={open} title="Add Task" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-3 text-[0.8rem]">
        <Field label="Title">
          <input required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} className={FIELD} />
        </Field>
        <Field label="Description">
          <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={`${FIELD} h-auto py-2`} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Assignee">
            <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className={FIELD}>
              <option value="">{t("Whole Squad")}</option>
              {squad.members.map((m) => (
                <option key={m.studentId} value={m.studentId}>
                  {m.fullName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Story points">
            <input
              type="number"
              min={1}
              max={20}
              value={points}
              onChange={(e) => setPoints(Number(e.target.value) || 1)}
              className={FIELD}
            />
          </Field>
        </div>
        <Field label="Deadline (empty = end of the sprint)">
          <input type="date" value={due} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDue(e.target.value)} className={FIELD} />
        </Field>
        <Footer saving={saving} error={error} onClose={onClose} label="Add Task" />
      </form>
    </AdminDialog>
  );
}

/**
 * "Complete Sprint": closes the active sprint today and starts the next one for 14 days. Tasks not done yet move to
 * the new sprint; done tasks stay with the closed one.
 */
export function CompleteSprintDialog({
  open,
  onClose,
  squad,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  squad: AdminSquadFull;
  onSaved: (squad: AdminSquadFull) => void;
}) {
  const t = useT();
  const { saving, error, run } = useSave(onClose);
  const sprint = squad.sprints.find((p) => p.status === "Active");
  const next = `Sprint ${String(squad.sprints.length + 1).padStart(2, "0")}`;
  const moving = sprint ? sprint.tasksTotal - sprint.tasksDone : 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => onSaved(await completeSquadSprint(squad.id)), tk("We couldn't complete the sprint. Please try again."));
  };

  return (
    <AdminDialog open={open} title="Complete Sprint" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-3 text-[0.8rem]">
        {sprint ? (
          <div className="grid gap-2 text-[#334155]">
            <p>{t("{sprint} closes today with {done} of {total} tasks done.", { sprint: sprint.name, done: sprint.tasksDone, total: sprint.tasksTotal })}</p>
            <p>{t("{next} starts today and lasts 14 days.", { next })}</p>
            <p className="font-semibold text-[#0b1b2b]">
              {moving === 0
                ? t("Every task is done, so the new sprint starts empty.")
                : t("{count} unfinished tasks move to {next}.", { count: moving, next })}
            </p>
          </div>
        ) : (
          <p className="text-[#334155]">{t("This squad has no active sprint yet.")}</p>
        )}
        <Footer saving={saving} error={error} onClose={onClose} label="Complete Sprint" />
      </form>
    </AdminDialog>
  );
}

/** "Finish project" (3 Dec 2026): the squad is done early, so no new sprint; the project goes straight to review. */
export function FinishProjectDialog({
  onClose,
  squad,
  onSaved,
}: {
  onClose: () => void;
  squad: AdminSquadFull;
  onSaved: (squad: AdminSquadFull) => void;
}) {
  const t = useT();
  const { saving, error, run } = useSave(onClose);
  const open = (squad.tasks ?? []).filter((task) => task.status !== "Done").length;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => onSaved(await finishSquadProject(squad.id)), tk("We couldn't finish the project. Please try again."));
  };

  return (
    <AdminDialog open title="Finish project" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-3 text-[0.8rem]">
        <div className="grid gap-2 text-[#334155]">
          <p>{t("No new sprint: the project goes straight to review, without waiting for each student to submit. Then approve it, or request changes if something is missing.")}</p>
          {open > 0 && <p className="font-semibold text-[#a35f00]">{t("{n} tasks are not done yet.", { n: open })}</p>}
        </div>
        <Footer saving={saving} error={error} onClose={onClose} label="Finish project" />
      </form>
    </AdminDialog>
  );
}

/** Adds a student who has no squad yet, in a role. */
export function AddMemberDialog({
  open,
  onClose,
  squad,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  squad: AdminSquadFull;
  onSaved: () => Promise<void>;
}) {
  const t = useT();
  const [students, setStudents] = useState<AvailableSquadStudent[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [studentId, setStudentId] = useState("");
  // Only roles with an open seat; a squad without a seat plan takes any role.
  const roles = squad.seats.length ? squad.seats.filter((s) => s.filled < s.needed).map((s) => s.role) : SQUAD_ROLES;
  const [chosenRole, setChosenRole] = useState<SquadRole>(roles[0] ?? "Frontend");
  // A student who learns a track joins in that track's role, so only students whose role has an open seat are listed.
  const roleOf = (s: AvailableSquadStudent) => (s.trackCode ? squadRoleForTrack(s.trackCode) : null);
  const fitting = students?.filter((s) => {
    const r = roleOf(s);
    return r === null ? roles.length > 0 : roles.includes(r);
  });
  const selected = students?.find((s) => s.id === studentId);
  const trackRole = selected ? roleOf(selected) : null;
  const role = trackRole ?? chosenRole;
  const { saving, error, run } = useSave(onClose);

  useEffect(() => {
    if (!open) return;
    let active = true;
    getSquadAvailableStudents(squad.id).then(
      (list) => active && setStudents(list),
      (e) => active && setLoadError(errorMessage(e, tk("We couldn't load the students. Please try again."))),
    );
    return () => {
      active = false;
    };
  }, [open, squad.id]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await addStudentToSquad(squad.id, studentId, role);
      await onSaved();
    }, tk("We couldn't add the student. Please try again."));
  };

  return (
    <AdminDialog open={open} title="Add Member" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-3 text-[0.8rem]">
        {loadError && <p className="font-semibold text-[#b83232]">{loadError}</p>}
        <Field label="Student">
          <select required value={studentId} onChange={(e) => setStudentId(e.target.value)} className={FIELD}>
            <option value="">{students ? t("Choose a student") : t("Loading")}</option>
            {fitting?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName}
                {s.trackName ? ` · ${s.trackName}` : ""}
              </option>
            ))}
          </select>
        </Field>
        {students?.length === 0 && <p className="text-[#5b6b7c]">{t("Every student is already in a squad.")}</p>}
        {!!students?.length && fitting?.length === 0 && roles.length > 0 && (
          <p className="text-[#5b6b7c]">{t("No student without a squad learns a track that has an open seat here.")}</p>
        )}
        {roles.length === 0 && <p className="font-semibold text-[#b83232]">{t("All seats in this squad have been filled.")}</p>}
        <Field label="Role">
          <select
            value={role}
            onChange={(e) => setChosenRole(e.target.value as SquadRole)}
            disabled={trackRole !== null}
            className={`${FIELD} disabled:opacity-70`}
          >
            {(trackRole ? [trackRole] : roles).map((r) => (
              <option key={r} value={r}>
                {t(r)}
              </option>
            ))}
          </select>
          {trackRole && <span className="text-[0.72rem] font-normal text-[#5b6b7c]">{t("The role follows the student's track.")}</span>}
        </Field>
        <Footer saving={saving} error={error} onClose={onClose} label="Add Member" />
      </form>
    </AdminDialog>
  );
}

/** The admin edits or reassigns a task; a new deadline also unlocks a late task (2 Dec 2026). */
export function EditTaskDialog({
  task,
  squad,
  onClose,
  onSaved,
}: {
  task: AdminSquadTask;
  squad: AdminSquadFull;
  onClose: () => void;
  onSaved: (squad: AdminSquadFull) => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [assignee, setAssignee] = useState(task.assigneeStudentId ?? "");
  const [points, setPoints] = useState(task.storyPoints);
  const [due, setDue] = useState(task.dueDate ?? "");
  const { saving, error, run } = useSave(onClose);
  const t = useT();
  const today = new Date().toISOString().slice(0, 10);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(
      async () =>
        onSaved(
          await updateAdminTask(task.id, {
            title: title.trim(),
            description: description.trim(),
            assigneeStudentId: assignee && assignee !== task.assigneeStudentId ? assignee : undefined,
            storyPoints: points,
            dueDate: due && due !== task.dueDate ? due : undefined,
          }),
        ),
      tk("We couldn't save the task. Please try again."),
    );
  };

  return (
    <AdminDialog open title="Edit Task" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-3 text-[0.8rem]">
        <Field label="Title">
          <input required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} className={FIELD} />
        </Field>
        <Field label="Description">
          <textarea rows={3} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} className={`${FIELD} h-auto py-2`} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Assignee">
            <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className={FIELD}>
              {!task.assigneeStudentId && <option value="">{t("Whole Squad")}</option>}
              {squad.members.map((m) => (
                <option key={m.studentId} value={m.studentId}>
                  {m.fullName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Story points">
            <input type="number" min={1} max={13} value={points} onChange={(e) => setPoints(Math.min(13, Math.max(1, Number(e.target.value) || 1)))} className={FIELD} />
          </Field>
        </div>
        <Field label="Deadline">
          {/* A past deadline stays as it is unless the admin picks a new one (today or later). */}
          <input type="date" value={due} min={due !== (task.dueDate ?? "") ? today : undefined} onChange={(e) => setDue(e.target.value)} className={FIELD} />
        </Field>
        <Footer saving={saving} error={error} onClose={onClose} label="Save" />
      </form>
    </AdminDialog>
  );
}

/** The admin renames a sprint or changes its dates. */
export function EditSprintDialog({
  sprint,
  onClose,
  onSaved,
}: {
  sprint: AdminSprint;
  onClose: () => void;
  onSaved: (squad: AdminSquadFull) => void;
}) {
  const [name, setName] = useState(sprint.name);
  const [start, setStart] = useState(sprint.startDate);
  const [end, setEnd] = useState(sprint.endDate);
  const { saving, error, run } = useSave(onClose);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(
      async () => onSaved(await updateAdminSprint(sprint.id, { name: name.trim(), startDate: start, endDate: end })),
      tk("We couldn't save the sprint. Please try again."),
    );
  };

  return (
    <AdminDialog open title="Edit Sprint" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-3 text-[0.8rem]">
        <Field label="Sprint name">
          <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className={FIELD} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date">
            <input type="date" required value={start} max={end} onChange={(e) => setStart(e.target.value)} className={FIELD} />
          </Field>
          <Field label="End date">
            <input type="date" required value={end} min={start} onChange={(e) => setEnd(e.target.value)} className={FIELD} />
          </Field>
        </div>
        <Footer saving={saving} error={error} onClose={onClose} label="Save" />
      </form>
    </AdminDialog>
  );
}
