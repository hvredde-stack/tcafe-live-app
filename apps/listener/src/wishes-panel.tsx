import { useContext, useEffect, useState, useSyncExternalStore } from "react";
import { ActivityIndicator, Animated, Linking, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Label, Look, Words } from "./look";
import { useMotion } from "./motion";
import { Press } from "./press";
import { Privacy } from "./privacy";
import { Sheet } from "./sheet";
import { shownStart, turnedOver } from "./wishes";
import type { createWishes, Offer, Outcome, Wishes } from "./wishes";
import type { Phrase, Translate } from "./words";

type Keeper = ReturnType<typeof createWishes>;

/** What the phone tells about: everything, or single shows and RJs. */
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
      <All
        on={wishes.all}
        onPress={() => choose({ ...wishes, all: !wishes.all })}
      />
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
      {offer && !offer.on ? (
        <Label
          style={styles.sheetNote}
          text={t("Notifications start soon. What you choose is kept.")}
        />
      ) : null}
      <Label
        style={styles.sheetNote}
        text={t(
          "At most one a day, and now and then news from us as well. Nothing between 10 PM and 6 AM.",
        )}
      />
      {wishes.all ? (
        <Label
          style={styles.sheetNote}
          text={t(
            "Want to hear about one show or RJ only? Turn this off and choose.",
          )}
        />
      ) : null}
      {offer ? (
        <Single {...{ wishes, choose, offer }} />
      ) : missing ? (
        <Label
          live
          style={styles.sheetNote}
          text={t("The shows could not be loaded. Please try again later.")}
        />
      ) : (
        <ActivityIndicator color={theme.accent} />
      )}
      {code ? (
        <Label style={styles.small} text={t("This phone: {code}", { code })} />
      ) : null}
      <Privacy />
    </>
  );
}

/** The one switch that most listeners need. */
function All({ on, onPress }: { on: boolean; onPress: () => void }) {
  const { theme, styles, t } = useContext(Look);
  const motion = useMotion();
  const [side] = useState(() => new Animated.Value(Number(on)));
  useEffect(() => {
    const toValue = Number(on);
    if (!motion) return side.setValue(toValue);
    Animated.timing(side, {
      ...{ toValue, duration: 160, useNativeDriver: true },
    }).start();
  }, [on, motion, side]);
  const title = t("All notifications");
  const more = t("The day’s first show, festivals and news");
  return (
    <Press
      accessibilityRole="switch"
      accessibilityLabel={`${title}. ${more}`}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={[styles.all, on && { borderColor: theme.accent }]}
    >
      <View style={styles.talkWords}>
        <Label text={title} style={styles.allTitle} />
        <Label text={more} style={styles.talkMore} />
      </View>
      <View style={[styles.switch, on && { backgroundColor: theme.accent }]}>
        <Animated.View
          style={[
            styles.knob,
            on && { backgroundColor: theme.base },
            {
              transform: [
                {
                  translateX: side.interpolate({
                    ...{ inputRange: [0, 1], outputRange: [0, 20] },
                  }),
                },
              ],
            },
          ]}
        />
      </View>
    </Press>
  );
}

/** Festivals, single shows and RJs. They rest while all of them are on. */
function Single({
  wishes,
  choose,
  offer,
}: {
  wishes: Wishes;
  choose: (next: Wishes) => void;
  offer: Offer;
}) {
  const { styles, t } = useContext(Look);
  const { all, special, shows, hosts } = wishes;
  const pick = (next: Partial<Wishes>) => choose({ ...wishes, ...next });
  return (
    <View
      style={all && styles.faint}
      pointerEvents={all ? "none" : "auto"}
      accessibilityElementsHidden={all}
      importantForAccessibility={all ? "no-hide-descendants" : "auto"}
    >
      <Row
        title={t("Festivals and special days")}
        more={t("Sankranti, Ugadi and days like these")}
        on={all || special}
        onPress={() => pick({ special: !special })}
      />
      <Heading text={t("Shows")} />
      {offer.shows.map((show) => (
        <Row
          key={show.title}
          title={show.title}
          more={[
            ...[daysText(show.days, t), shownStart(show.startHour)],
            show.hosts.join(", "),
          ]
            .filter(Boolean)
            .join(" · ")}
          on={all || shows.includes(show.title)}
          onPress={() => pick({ shows: turnedOver(shows, show.title) })}
        />
      ))}
      <Heading text={t("RJs")} />
      <View style={styles.kinds}>
        {offer.hosts.map((name) => {
          const on = all || hosts.includes(name);
          return (
            <Press
              key={name}
              accessibilityRole="switch"
              accessibilityState={{ checked: on }}
              style={[styles.kind, on && styles.kindOn]}
              onPress={() => pick({ hosts: turnedOver(hosts, name) })}
            >
              <Label
                style={[styles.kindText, on && styles.kindTextOn]}
                text={name}
              />
            </Press>
          );
        })}
      </View>
    </View>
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
