"use client";

import { tk } from "@/lib/i18n/translate";
import { SiteTour, type TourStop } from "@/components/shared/SiteTour";

/** The first-visit tour of the admin dashboard: the sidebar pages and the top bar (elements marked `data-tour` in AdminShell). */
const STOPS: TourStop[] = [
  {
    title: tk("Welcome to Junior Hub!"),
    body: tk("Here is a quick tour of the admin dashboard, so you know where everything is. It takes about a minute."),
  },
  { target: "nav:/admin/dashboard", title: tk("Dashboard"), body: tk("The whole platform at a glance: students, squads, mentors and what needs your attention.") },
  { target: "nav:/admin/students", title: tk("Student Management"), body: tk("Find any student, see their track and progress, and manage their account.") },
  { target: "nav:/admin/squads", title: tk("Squad Management"), body: tk("Build squads, add students to them and follow each squad's sprint.") },
  { target: "nav:/admin/mentors", title: tk("Mentors Management"), body: tk("The mentors who guide students and monitor squads.") },
  { target: "nav:/admin/teachers", title: tk("Teachers Management"), body: tk("The teachers and their school classes.") },
  { target: "nav:/admin/tracks", title: tk("Track Management"), body: tk("The learning tracks, their levels and courses.") },
  { target: "nav:/admin/projects", title: tk("Projects"), body: tk("Internship projects: add them, give them to squads and import their tasks.") },
  { target: "nav:/admin/approvals", title: tk("Pending Requests"), body: tk("New mentors and teachers waiting for your approval.") },
  { target: "nav:/admin/messages", title: tk("Messages"), body: tk("The support inbox: questions from students, mentors and teachers.") },
  { target: "nav:/admin/moderation", title: tk("Chat moderation"), body: tk("Messages flagged for phone numbers, e-mails or outside links. Review and delete them here.") },
  { target: "nav:/admin/roles", title: tk("Roles & Permissions"), body: tk("Choose which pages each role and each admin can open.") },
  { target: "nav:/admin/reports", title: tk("Analytics"), body: tk("Charts and reports on how the platform is doing.") },
  { target: "nav:/admin/certificates", title: tk("Certificates"), body: tk("The certificates students earn when they finish.") },
  { target: "nav:/admin/settings", title: tk("Settings"), body: tk("Platform settings.") },
  { target: "language", title: tk("Language"), body: tk("Switch the dashboard between Arabic and English.") },
  { target: "notifications", title: tk("Notifications"), body: tk("New requests, reports and alerts show up here.") },
  { target: "profile", title: tk("Your account"), body: tk("Your profile, and log out when you are done.") },
  { title: tk("You're all set!"), body: tk("You can find every page from the sidebar.") },
];

export function AdminTour({ enabled, storageKey }: { enabled: boolean; storageKey: string }) {
  return <SiteTour stops={STOPS} enabled={enabled} storageKey={`jh-tour-admin-v1:${storageKey}`} />;
}
