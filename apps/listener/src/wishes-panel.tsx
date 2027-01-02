import { useContext, useEffect, useState, useSyncExternalStore } from "react";
import { ActivityIndicator, Linking, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Label, Look, Words } from "./look";
import { Press } from "./press";
import { Privacy } from "./privacy";
import { Sheet } from "./sheet";
import { shownStart, turnedOver } from "./wishes";
import type { createWishes, Offer, Outcome, Wishes } from "./wishes";
import type { Phrase, Translate } from "./words";

type Keeper = ReturnType<typeof createWishes>;

/** Which shows and RJs the phone tells about when they start. */
export function WishesPanel({
  open,
  onClose,
  wishes,
}: {
  open: boolean;
  onClose: () => void;
  wishes: Keeper;
}) {
  const { t } = useContext(Look);
  return (
    <Sheet title={t("Notifications")} open={open} onClose={onClose}>
      <Choices keeper={wishes} />
    </Sheet>
  );
}

const problems: Partial<Record<Outcome, Phrase>> = {
  later:
    "There is no connection now. Your choice is kept and sent the next time you open the app.",
  refused:
    "Your phone does not allow notifications from TCafe Live. You can change that in its settings.",
  "no-address":
    "Your phone could not turn on notifications now. Please check the internet and try again.",
};

function Choices({ keeper }: { keeper: Keeper }) {
  const { theme, styles, t } = useContext(Look);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [missing, setMissing] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>("saved");
  const wishes = useSyncExternalStore(keeper.watch, keeper.current);
  const code = useSyncExternalStore(keeper.watch, keeper.code);
  useEffect(() => {
    let here = true;
    keeper.offer().then(
      (found) => here && setOffer(found),
      () => here && setMissing(true),
    );
    return () => {
      here = false;
    };
  }, [keeper]);
  const choose = (next: Wishes) => void keeper.choose(next).then(setOutcome);
  const problem = problems[outcome];
  return (
    <>
      <Label
        style={styles.sheetNote}
        live
        text={t(
          missing
            ? "The shows could not be loaded. Please try again later."
            : "Choose what you like and your phone tells you when it starts: at most once a day, and never between 10 PM and 6 AM.",
        )}
      />
      {offer && !offer.on ? (
        <Label
          style={styles.sheetNote}
          text={t("Notifications start soon. What you choose is kept.")}
        />
      ) : null}
      {problem ? <Label style={styles.problem} text={t(problem)} live /> : null}
      {outcome === "refused" ? (
        <Press
          accessibilityRole="button"
          onPress={() => void Linking.openSettings()}
          style={styles.second}
        >
          <Label
            style={styles.sheetCloseText}
            text={t("Open the phone’s settings")}
          />
        </Press>
      ) : null}
      {offer ? (
        <>
          <Row
            title={t("Festivals and special shows")}
            more={t(
              "Sankranti, Ugadi and days like these, and now and then news from us",
            )}
            on={wishes.special}
            onPress={() => choose({ ...wishes, special: !wishes.special })}
          />
          <Heading text={t("Shows")} />
          {offer.shows.map(({ title, days, startHour, hosts }) => (
            <Row
              key={title}
              title={title}
              more={[daysText(days, t), shownStart(startHour), hosts.join(", ")]
                .filter(Boolean)
                .join(" · ")}
              on={wishes.shows.includes(title)}
              onPress={() =>
                choose({ ...wishes, shows: turnedOver(wishes.shows, title) })
              }
            />
          ))}
          <Heading text={t("RJs")} />
          <View style={styles.kinds}>
            {offer.hosts.map((name) => {
              const on = wishes.hosts.includes(name);
              return (
                <Press
                  key={name}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: on }}
                  style={[styles.kind, on && styles.kindOn]}
                  onPress={() =>
                    choose({ ...wishes, hosts: turnedOver(wishes.hosts, name) })
                  }
                >
                  <Label
                    style={[styles.kindText, on && styles.kindTextOn]}
                    text={name}
                  />
                </Press>
              );
            })}
          </View>
        </>
      ) : missing ? null : (
        <ActivityIndicator color={theme.accent} />
      )}
      {code ? (
        <Label style={styles.small} text={t("This phone: {code}", { code })} />
      ) : null}
      <Privacy />
    </>
  );
}

const dayNames = [
  ...(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const),
];
function daysText(days: number[], t: Translate) {
  if (days.length === 7) return t("Every day");
  const week = [1, 2, 3, 4, 5].every((day) => days.includes(day));
  const others = days.filter((day) => !week || day === 0 || day === 6);
  const said = others.map((day) => t(dayNames[day] ?? "Sun"));
  return [...(week ? [t("Mon–Fri")] : []), ...said].join(", ");
}

function Heading({ text }: { text: string }) {
  const { styles } = useContext(Look);
  return (
    <Label
      accessibilityRole="header"
      style={[styles.sectionTitle, styles.wishHeading]}
      text={text}
    />
  );
}

/** One show with a tick that says whether it is chosen. */
function Row({
  title,
  more,
  on,
  onPress,
}: {
  title: string;
  more: string;
  on: boolean;
  onPress: () => void;
}) {
  const { theme, styles } = useContext(Look);
  return (
    <Press
      accessibilityRole="switch"
      accessibilityLabel={`${title}. ${more}`}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={styles.talk}
    >
      <View style={styles.talkWords}>
        <Words text={title} lines={2} style={styles.talkTitle} />
        <Words text={more} lines={2} style={styles.talkMore} />
      </View>
      <View style={[styles.tick, on && styles.tickOn]}>
        {on ? (
          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
            <Path
              d="M4.5 12.5l5 5 10-11"
              stroke={theme.base}
              strokeWidth={3.4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        ) : null}
      </View>
    </Press>
  );
}
