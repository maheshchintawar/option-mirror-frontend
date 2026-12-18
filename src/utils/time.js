/**
 * Formats a timestamp explicitly in India Standard Time (IST), no
 * matter what timezone the viewer's browser is set to.
 *
 * Backend timestamps are stored in UTC, but sometimes get serialized
 * without an explicit "Z"/offset suffix (a known quirk of datetimes
 * round-tripping through SQLite) -- when that happens, JavaScript's
 * Date constructor silently misinterprets the string as already being
 * in the browser's LOCAL time, which can be off by 5.5 hours. This
 * function always treats the incoming string as UTC first (appending
 * "Z" if it's missing), then explicitly converts to IST for display,
 * removing that ambiguity entirely.
 */
export function formatIST(isoString, options = {}) {
  if (!isoString) return "—";

  // If the string has no timezone marker (no "Z", no "+HH:MM"), treat
  // it as UTC by appending "Z" before parsing.
  const hasTimezone = /Z$|[+-]\d{2}:\d{2}$/.test(isoString);
  const normalized = hasTimezone ? isoString : `${isoString}Z`;

  const date = new Date(normalized);
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    ...options,
  });
}

export function formatISTTimeOnly(isoString) {
  if (!isoString) return "—";
  const hasTimezone = /Z$|[+-]\d{2}:\d{2}$/.test(isoString);
  const normalized = hasTimezone ? isoString : `${isoString}Z`;
  const date = new Date(normalized);
  return date.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
