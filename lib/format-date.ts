const noteDate = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

/** "15 Apr 2026", on the Indian calendar day whatever the server's time zone. */
export function formatNoteDate(iso: string): string {
  return noteDate.format(new Date(iso));
}
