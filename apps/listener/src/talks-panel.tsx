import { useContext, useEffect, useState, useSyncExternalStore } from "react";
import { ActivityIndicator, Image, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { facesOf } from "./faces";
import { Label, Look, Words } from "./look";
import { Press } from "./press";
import { clockText } from "./radio";
import { Sheet } from "./sheet";
import type { createTalkPlayer } from "./talk-player";
import { daysAgo, parseTalks } from "./talks";
import type { Talk } from "./talks";

interface Props {
  player: ReturnType<typeof createTalkPlayer>;
  fetchTalks: () => Promise<unknown>;
}

/** The RJs' stories and jokes of the last week, to hear again. */
export function TalksPanel({
  open,
  onClose,
  ...talks
}: Props & { open: boolean; onClose: () => void }) {
  const { t } = useContext(Look);
  return (
    <Sheet title={t("Hear the RJs again")} open={open} onClose={onClose}>
      <Talks {...talks} />
    </Sheet>
  );
}

function Talks({ player, fetchTalks }: Props) {
  const { theme, styles, t } = useContext(Look);
  const [talks, setTalks] = useState<Talk[] | null>(null);
  const [missing, setMissing] = useState(false);
  const failed = useSyncExternalStore(player.watch, player.failed);
  useEffect(() => {
    let here = true;
    fetchTalks()
      .then(parseTalks)
      .then(
        (found) => here && setTalks(found),
        () => here && setMissing(true),
      );
    return () => {
      here = false;
    };
  }, [fetchTalks]);

  const note = missing
    ? t("The talks could not be loaded. Please try again later.")
    : talks && !talks.length
      ? t("No talks yet. New ones come every day.")
      : t(
          "Stories and jokes from the last week, without the songs. The live radio waits and comes back by itself.",
        );
  return (
    <>
      <Label style={styles.sheetNote} text={note} live />
      {!talks && !missing ? <ActivityIndicator color={theme.accent} /> : null}
      {failed ? (
        <Label
          style={styles.problem}
          text={t("This talk could not be played.")}
          live
        />
      ) : null}
      {talks?.map((talk) => (
        <Row key={talk.id} talk={talk} player={player} />
      ))}
    </>
  );
}

function Row({ talk, player }: { talk: Talk; player: Props["player"] }) {
  const { theme, styles, language, t } = useContext(Look);
  const hearing = useSyncExternalStore(player.watch, player.hearing);
  const mine = hearing?.talk.id === talk.id ? hearing : null;
  const playing = mine !== null && mine.phase !== "paused";
  const faces = facesOf(talk.hosts);
  const ago = daysAgo(talk.at, new Date());
  const day =
    ago < 1
      ? t("Today")
      : ago === 1
        ? t("Yesterday")
        : new Date(talk.at).toLocaleDateString(
            language === "te" ? "te-IN" : "en-US",
            { weekday: "long" },
          );
  // While it plays, how far it is takes the place of the day.
  const more = [
    talk.hosts,
    talk.part ? t("part {part}", { part: talk.part }) : "",
    mine
      ? `${clockText(mine.positionMs / 1000)} / ${clockText(mine.durationMs / 1000)}`
      : `${day} · ${clockText(talk.seconds)}`,
  ];
  return (
    <View style={styles.talk}>
      {faces.length ? (
        <View style={styles.talkFaces}>
          {faces.map(({ name, picture }, index) => (
            <Image
              key={name}
              source={picture}
              accessible={false}
              style={[
                styles.talkFace,
                faces.length > 1 && { left: index * 12, top: index * 8 },
              ]}
            />
          ))}
        </View>
      ) : null}
      <View style={styles.talkWords}>
        <Words text={talk.title} lines={2} style={styles.talkTitle} />
        <Words
          text={more.filter(Boolean).join(" · ")}
          lines={2}
          style={styles.talkMore}
        />
      </View>
      <Press
        accessibilityRole="button"
        accessibilityLabel={
          playing
            ? t("Pause the talk")
            : t("Play {title}", { title: talk.title })
        }
        accessibilityState={{ busy: mine?.phase === "loading" }}
        onPress={() => player.play(talk)}
        style={styles.talkPlay}
      >
        {mine?.phase === "loading" ? (
          <ActivityIndicator color={theme.base} />
        ) : (
          <Svg width={20} height={20} viewBox="0 0 24 24" fill={theme.base}>
            <Path
              d={
                playing
                  ? "M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"
                  : "M7 4.5Q7 3 8.4 3.8L19.4 11Q20.6 12 19.4 13L8.4 20.2Q7 21 7 19.5Z"
              }
            />
          </Svg>
        )}
      </Press>
    </View>
  );
}
