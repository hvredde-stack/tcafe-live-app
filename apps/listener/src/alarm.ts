export type Days = "every-day" | "weekdays" | "once";
export interface Alarm {
  /** 0 to 23. */
  hour: number;
  minute: number;
  days: Days;
}

export const firstAlarm: Alarm = { hour: 6, minute: 30, days: "every-day" };

/** `at` is when it rings next; one that rings once is gone after it. */
export function parseAlarm(saved: string | null, now: Date): Alarm | null {
  try {
    const kept = JSON.parse(saved ?? "") as Alarm & { at?: number };
    const { hour, minute, days, at = Infinity } = kept;
    if (![hour, minute].every(Number.isInteger)) return null;
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    if (!["every-day", "weekdays", "once"].includes(days)) return null;
    if (days === "once" && at <= now.getTime()) return null;
    return { hour, minute, days };
  } catch {
    return null;
  }
}

/** The next time it rings. The phone's clock may change to summer time. */
export function nextRing({ hour, minute, days }: Alarm, now: Date): Date {
  for (let ahead = 0; ; ahead++) {
    const day = now.getDate() + ahead;
    const at = new Date(now.getFullYear(), now.getMonth(), day, hour, minute);
    const weekend = at.getDay() === 0 || at.getDay() === 6;
    if (at > now && !(days === "weekdays" && weekend)) return at;
  }
}

/** Another hour or minute round the clock, morning and evening apart. */
export function turned(alarm: Alarm, part: "hour" | "minute", by: 1 | -1) {
  if (part === "minute")
    return { ...alarm, minute: (alarm.minute + by * 5 + 60) % 60 };
  const half = alarm.hour < 12 ? 0 : 12;
  return { ...alarm, hour: half + ((alarm.hour - half + by + 12) % 12) };
}

export const shownHour = ({ hour }: Alarm) => hour % 12 || 12;
export const twoDigits = (value: number) => String(value).padStart(2, "0");
