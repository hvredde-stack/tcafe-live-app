import { useContext, useEffect, useState } from "react";
import { AppState, Platform, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import type { LiveAudio } from "../modules/live-audio";
import { firstAlarm, nextRing, shownHour, turned, twoDigits } from "./alarm";
import type { Alarm, Days } from "./alarm";
import { Label, Look } from "./look";
import { Press } from "./press";
import { Sheet } from "./sheet";
import { daysAgo } from "./talks";
import type { Phrase } from "./words";

/** What the phone does with the alarm. */
export interface Clock {
  alarm: Alarm | null;
  /** False if the phone did not take it. */
  set: (alarm: Alarm | null) => Promise<boolean>;
  state: () => ReturnType<LiveAudio["alarmState"]>;
  /** Opens the phone's settings. */
  allow: () => void;
}

/** Falling asleep with the radio, and waking up with it. */
export function NightPanel({
  open,
  onClose,
  onSleep,
  clock,
}: {
  open: boolean;
  onClose: () => void;
  onSleep: (minutes: number) => void;
  clock: Clock;
}) {
  const { styles, t } = useContext(Look);
  return (
    <Sheet title={t("Sleep & alarm")} open={open} onClose={onClose}>
      <Label style={styles.sheetNote} text={t("Pause the radio in…")} />
      <View style={styles.kinds}>
        {[15, 30, 45, 60, 0].map((minutes) => (
          <Press
            key={minutes}
            accessibilityRole="button"
            style={styles.kind}
            onPress={() => {
              onSleep(minutes);
              onClose();
            }}
          >
            <Label
              style={[styles.kindText, !minutes && styles.menuOff]}
              text={
                minutes ? t("{count} min", { count: minutes }) : t("Turn off")
              }
            />
          </Press>
        ))}
      </View>
      <WakeUp clock={clock} />
    </Sheet>
  );
}

const choices: [Days, Phrase][] = [
  ["every-day", "Every day"],
  ["weekdays", "Mon–Fri"],
  ["once", "Once"],
];

function WakeUp({ clock }: { clock: Clock }) {
  const { styles, t } = useContext(Look);
  const tooOld = clock.state() === "too-old";
  return (
    <View style={styles.section}>
      <Label
        accessibilityRole="header"
        style={styles.sectionTitle}
        text={t("Wake up with TCafe")}
      />
      <Label
        style={styles.sheetNote}
        text={
          tooOld
            ? t(
                "The alarm needs iOS 26 or later. This iPhone has iOS {version}. Look in Settings, General, Software Update to see if there is a newer one for it.",
                { version: String(Platform.Version) },
              )
            : t(
                Platform.OS === "ios"
                  ? "Your iPhone’s alarm rings at this time, also in silent mode. Press “Listen” on it and the radio starts."
                  : "The radio starts softly at this time. Without internet your phone’s own alarm rings.",
              )
        }
      />
      {tooOld ? null : <AlarmClock clock={clock} />}
    </View>
  );
}

function AlarmClock({ clock }: { clock: Clock }) {
  const { styles, t } = useContext(Look);
  const { alarm } = clock;
  const [draft, setDraft] = useState(alarm ?? firstAlarm);
  const [state, setState] = useState(clock.state);
  const [failed, setFailed] = useState(false);
  // Coming back from the phone's settings.
  useEffect(() => {
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") setState(clock.state());
    });
    return () => app.remove();
  }, [clock]);
  const set = (next: Alarm | null) => {
    setFailed(false);
    clock.set(next).then(
      (taken) => {
        const now = clock.state();
        setState(now);
        setFailed(!taken && now === "yes");
      },
      () => setFailed(true),
    );
  };
  const change = (next: Alarm) => {
    setDraft(next);
    // An alarm that is on follows at once.
    if (alarm) set(next);
  };
  const on = alarm !== null && state === "yes" && !failed;
  const press = () => {
    if (on) return set(null);
    set(draft);
    if (state === "no") clock.allow();
  };
  const ring = nextRing(draft, new Date());
  const ahead = -daysAgo(ring.toISOString(), new Date());
  const time = `${shownHour(draft)}:${twoDigits(draft.minute)} ${draft.hour < 12 ? "AM" : "PM"}`;
  return (
    <>
      <View style={styles.clock}>
        <Part
          name="Hour"
          shown={String(shownHour(draft))}
          onTurn={(by) => change(turned(draft, "hour", by))}
        />
        <Label style={styles.clockColon} text=":" />
        <Part
          name="Minutes"
          shown={twoDigits(draft.minute)}
          onTurn={(by) => change(turned(draft, "minute", by))}
        />
        <View style={styles.clockHalf}>
          {["AM", "PM"].map((half, index) => {
            const chosen = draft.hour >= 12 === (index === 1);
            return (
              <Press
                key={half}
                accessibilityRole="radio"
                accessibilityState={{ checked: chosen }}
                style={[styles.kind, chosen && styles.kindOn]}
                onPress={() => {
                  if (!chosen)
                    change({ ...draft, hour: (draft.hour + 12) % 24 });
                }}
              >
                <Label
                  style={[styles.kindText, chosen && styles.kindTextOn]}
                  text={half}
                />
              </Press>
            );
          })}
        </View>
      </View>
      <View style={[styles.kinds, styles.kindsMiddle]}>
        {choices.map(([days, name]) => (
          <Press
            key={days}
            accessibilityRole="radio"
            accessibilityState={{ checked: days === draft.days }}
            style={[styles.kind, days === draft.days && styles.kindOn]}
            onPress={() => change({ ...draft, days })}
          >
            <Label
              style={[
                styles.kindText,
                days === draft.days && styles.kindTextOn,
              ]}
              text={t(name)}
            />
          </Press>
        ))}
      </View>
      {on ? (
        <Label
          live
          style={styles.alarmOn}
          text={t("It rings {day} at {time}.", {
            day: t(
              ahead < 1 ? "today" : ahead === 1 ? "tomorrow" : "on Monday",
            ),
            time,
          })}
        />
      ) : failed || (alarm && state === "no") ? (
        <Label
          live
          style={styles.problem}
          text={t(
            failed
              ? "The phone did not take the alarm. Please try again."
              : "Allow alarms for TCafe Live in the phone’s settings, then press again.",
          )}
        />
      ) : null}
      <Press accessibilityRole="button" onPress={press} style={styles.send}>
        <Label
          style={styles.sendText}
          text={t(on ? "Turn the alarm off" : "Set the alarm")}
        />
      </Press>
    </>
  );
}

/** One number of the clock with an arrow above and one below. */
function Part({
  name,
  shown,
  onTurn,
}: {
  name: "Hour" | "Minutes";
  shown: string;
  onTurn: (by: 1 | -1) => void;
}) {
  const { theme, styles, t } = useContext(Look);
  const arrow = (by: 1 | -1) => (
    <Press
      accessibilityRole="button"
      accessibilityLabel={`${t(name)} ${shown}: ${t(by > 0 ? "More" : "Less")}`}
      onPress={() => onTurn(by)}
      style={styles.clockStep}
    >
      <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
        <Path
          d={by > 0 ? "M5 15l7-7 7 7" : "M5 9l7 7 7-7"}
          stroke={theme.accent}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Press>
  );
  return (
    <View style={styles.clockPart}>
      {arrow(1)}
      <Label style={styles.clockNumber} text={shown} />
      {arrow(-1)}
    </View>
  );
}
