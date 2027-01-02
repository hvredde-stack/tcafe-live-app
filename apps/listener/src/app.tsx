import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";
import type { ImageSourcePropType } from "react-native";
import {
  Animated,
  AppState,
  Easing,
  Image,
  Linking,
  PermissionsAndroid,
  Platform,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import Svg, {
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Circle,
  RadialGradient,
} from "react-native-svg";
import { statusPath } from "@radio/station-contract";
import liveAudio from "../modules/live-audio";
import { SpeakerButton, SystemVolume } from "../modules/live-audio/views";
import {
  badgeFor,
  clockText,
  createRadio,
  describeStation,
  progressAt,
  opinionOn,
  talkingNow,
} from "./radio";
import type { Clock, RadioView } from "./radio";
import { nextRing, parseAlarm } from "./alarm";
import type { Alarm } from "./alarm";
import { carFor } from "./car";
import { facesOf } from "./faces";
import { isSankranti } from "./festival";
import { Header } from "./header";
import { Here, useHere } from "./here";
import { createListening } from "./listening";
import { MapPanel } from "./map-panel";
import { useMelt } from "./melt";
import { useMotion } from "./motion";
import { moodFor } from "./mood";
import { NightPanel } from "./night-panel";
import type { Clock as Bedside } from "./night-panel";
import { Press } from "./press";
import { pictures, Scene } from "./scene";
import type { Touch } from "./scene";
import { SharePanel } from "./share-panel";
import { Label, Look, looks, THUMB, Words } from "./look";
import { createSay } from "./say";
import type { Vote } from "./say";
import { SayPanel } from "./say-panel";
import { SingingChai } from "./singing-chai";
import { Song } from "./song";
import { createTalkPlayer } from "./talk-player";
import type { Hearing } from "./talk-player";
import { soundPath, talksPath } from "./talks";
import { TalksPanel } from "./talks-panel";
import { choiceNamed, themeNow } from "./themes";
import type { Choice } from "./themes";
import { levelAt, muteTarget, nudged, volumeReported } from "./volume";
import type { Volume } from "./volume";
import {
  outside,
  parsePlace,
  parseWeather,
  SHARED_PLACE,
  sharedCity,
  temperatureQuery,
} from "./weather";
import type { Found, Place } from "./weather";
import { createWishes, wantsAny } from "./wishes";
import { WishesPanel } from "./wishes-panel";
import { isPhrase, languageNamed, wordsFor } from "./words";
import type { Language, Phrase, Translate } from "./words";

const stationUrl =
  process.env.EXPO_PUBLIC_STATION_URL?.replace(/\/$/, "") ||
  "https://telugu-live-radio-api.fly.dev";

// Not `fetch`: React Native finishes it with a timer, and timers stand still
// while the phone is locked, so the song and off-air state would freeze.
function fetchFromStation(path: string, body?: object): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const fail = () => reject(new Error("Station unreachable"));
    request.open(body ? "POST" : "GET", stationUrl + path);
    if (body) request.setRequestHeader("Content-Type", "application/json");
    request.setRequestHeader("Cache-Control", "no-store");
    request.timeout = 11000;
    request.onload = () => {
      if (request.status !== 200 && request.status !== 201) return fail();
      try {
        resolve(JSON.parse(request.responseText));
      } catch {
        fail();
      }
    };
    request.onerror = fail;
    request.ontimeout = fail;
    request.onabort = fail;
    request.send(body && JSON.stringify(body));
  });
}

const fetchStation = () => fetchFromStation(statusPath);
const fetchPlaces = () => fetchFromStation("/api/listeners/places");
const fetchTalks = () => fetchFromStation(talksPath);
const fetchWeather = (place: Place) =>
  fetchFromStation(temperatureQuery(place)).then(parseWeather);

function noticeFor(view: RadioView): Phrase | "" {
  if (view.signal === "offline")
    return "Can’t reach the station. Retrying automatically.";
  if (view.signal === "reconnecting")
    return "The connection dropped. Trying again automatically.";
  if (view.signal === "interrupted")
    return "The sound is on its way to the car, or a call or another app has it. The radio returns by itself.";
  if (view.signal === "off-air" && view.wanted)
    return "The radio starts by itself when the station returns.";
  if (!view.wanted && view.pausedBy === "headphones")
    return "Paused because the headphones were disconnected.";
  if (!view.wanted && view.pausedBy === "other-app")
    return "Paused because a call or another app took over the sound.";
  return "";
}

const initial: RadioView = {
  signal: "loading",
  wanted: false,
  station: null,
  pausedBy: null,
  sleepAt: null,
};

// Not part of the screen: Android can remove the screen while the music plays
// on, and a dropped stream must still be picked up again.
let view = initial;
const screens = new Set<() => void>();
let keptStream = "";
const radio = createRadio(
  (next) => {
    view = next;
    const stream = next.station?.streamUrl;
    if (stream && stream !== keptStream) {
      // An alarm rings without the app, so it finds the stream here.
      keptStream = stream;
      liveAudio.save("stream", stream);
    }
    screens.forEach((changed) => changed());
    showInCar();
  },
  { audio: liveAudio, fetchStation },
);
liveAudio.addListener("onChange", radio.audioChanged);
liveAudio.addListener("onOnline", radio.online);
liveAudio.addListener("onPlay", radio.play);
const say = createSay({
  request: fetchFromStation,
  saved: (key) => liveAudio.saved(key),
  save: (key, value) => liveAudio.save(key, value),
  notify: (title, body) => {
    const t = wordsFor(languageNamed(liveAudio.saved("language")));
    const said = (text: string) => (isPhrase(text) ? t(text) : text);
    liveAudio.notify(said(title), said(body));
  },
});
const talks = createTalkPlayer({
  audio: liveAudio,
  soundOf: ({ id }) => stationUrl + soundPath(id),
});
liveAudio.addListener("onTalk", talks.changed);
// From before the app was reopened: nobody could stop it any more.
liveAudio.endTalk();
const reportListening = createListening(
  (report) => {
    fetchFromStation("/api/listen", report).catch(() => {});
  },
  () => sharedCity(parsePlace(liveAudio.saved(SHARED_PLACE))),
);
// Version 1.3.0 kept a place here without asking whether it may be counted.
if (liveAudio.saved("place")) liveAudio.save("place", "");
// The player reports every second while it plays, also with the screen locked.
liveAudio.addListener("onChange", () => {
  void say.check();
  reportListening({ wanted: view.wanted, heard: view.signal === "on-air" });
});

/** Asked only after a request, when the listener knows what it is for. */
async function allowNotices() {
  if (Platform.OS === "ios") return liveAudio.allowNotices();
  if (Number(Platform.Version) < 33) return true;
  const answer = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
  );
  return answer === PermissionsAndroid.RESULTS.GRANTED;
}

const wishes = createWishes({
  request: fetchFromStation,
  saved: (key) => liveAudio.saved(key),
  save: (key, value) => liveAudio.save(key, value),
  allow: allowNotices,
  address: () => liveAudio.pushAddress(),
  platform: Platform.OS,
  language: () => languageNamed(liveAudio.saved("language")),
});

/**
 * Finds the place. Only `ask`, after the listener chose to save the city, may
 * bring up a question. When the phone no longer asks, the next try opens its
 * settings, but never right after a no.
 */
async function locate(ask: boolean): Promise<Found> {
  if (Platform.OS === "android") {
    const { RESULTS, PERMISSIONS } = PermissionsAndroid;
    const permission = PERMISSIONS.ACCESS_COARSE_LOCATION;
    if (!(await PermissionsAndroid.check(permission))) {
      if (!ask) return "refused";
      const before = liveAudio.saved("asked-place");
      const answer = await PermissionsAndroid.request(permission);
      liveAudio.save("asked-place", answer);
      if (answer === before && answer === RESULTS.NEVER_ASK_AGAIN)
        await Linking.openSettings();
      if (answer !== RESULTS.GRANTED) return "refused";
    }
  }
  const place = await liveAudio.place(ask);
  if (ask && place === "refused" && Platform.OS === "ios") {
    if (liveAudio.saved("asked-place")) await Linking.openSettings();
    liveAudio.save("asked-place", "refused");
  }
  // Allowed, but the location, or its "Location Accuracy", is off.
  if (place === "off") {
    if (ask)
      await Linking.sendIntent("android.settings.LOCATION_SOURCE_SETTINGS");
    return null;
  }
  return place;
}
const savedOnPhone = (key: string) => liveAudio.saved(key);
const saveOnPhone = (key: string, value: string) => liveAudio.save(key, value);

// The music may already be playing from before the app was reopened.
void liveAudio.current().then(radio.audioChanged);

const voters = new Set<() => void>();
const voted = {
  changed: () => voters.forEach((changed) => changed()),
  watch: (changed: () => void) => {
    voters.add(changed);
    return () => voters.delete(changed);
  },
};

function castVote(title: string, vote: Vote) {
  say
    .vote(title, vote)
    .catch(() => {})
    .finally(voted.changed);
  voted.changed();
}

let inCar = "";

/** The car's screen and the lock screen have the listener's own sky. */
function showInCar() {
  const theme = themeNow(
    choiceNamed(liveAudio.saved("theme")),
    parsePlace(liveAudio.saved(SHARED_PLACE)),
    new Date(),
  );
  const { sun, ground, chai } = pictures[theme.id];
  const address = (picture: ImageSourcePropType) =>
    Image.resolveAssetSource(picture)?.uri ?? "";
  const car = carFor(view, say.voteFor);
  const details = {
    ...car,
    sky: theme.air,
    ...{ sun: address(sun), ground: address(ground), chai: address(chai) },
    faces: facesOf(car.host).map(({ picture }) => address(picture)),
  };
  const key = JSON.stringify(details);
  if (key === inCar) return;
  inCar = key;
  liveAudio.setDetails(details);
}
voted.watch(showInCar);
liveAudio.addListener("onVote", ({ vote }) => {
  const title = opinionOn(view.station);
  if (title) castVote(title, vote);
});

function useRadio() {
  return useSyncExternalStore(
    (changed) => {
      screens.add(changed);
      return () => screens.delete(changed);
    },
    () => view,
  );
}

/** The listener's theme, or the one that suits the sky over their city. */
function useTheme(place: Place | null, melt: (change: () => void) => void) {
  const [choice, setChoice] = useState(() =>
    choiceNamed(liveAudio.saved("theme")),
  );
  const [theme, setTheme] = useState(() => themeNow(choice, place, new Date()));
  const shown = useRef(theme.id);
  useEffect(() => {
    const look = () => {
      const next = themeNow(choice, place, new Date());
      if (next.id === shown.current) return;
      shown.current = next.id;
      melt(() => {
        setTheme(next);
        showInCar();
      });
    };
    look();
    const timer = setInterval(look, 60_000);
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") look();
    });
    return () => {
      clearInterval(timer);
      app.remove();
    };
  }, [choice, place]);
  const choose = (next: Choice) => {
    liveAudio.save("theme", next);
    setChoice(next);
  };
  return { theme, choice, choose };
}

export default function App() {
  const { page, melt, cover } = useMelt();
  const here = useHere({
    ...{ locate, fetchWeather, saved: savedOnPhone, save: saveOnPhone },
  });
  const { theme, choice, choose } = useTheme(here.place, (change) => {
    void melt(change);
  });
  const [language, setLanguage] = useState(() =>
    languageNamed(liveAudio.saved("language")),
  );
  const look = useMemo(
    () => ({ ...looks[theme.id], language, t: wordsFor(language) }),
    [theme, language],
  );
  const speak = (next: Language) => {
    liveAudio.save("language", next);
    void wishes.hello();
    void melt(() => setLanguage(next));
  };
  return (
    <SafeAreaProvider>
      <StatusBar style={theme.light ? "dark" : "light"} />
      <Look.Provider value={look}>
        <View ref={page} style={{ flex: 1 }} collapsable={false}>
          <Screen
            here={here}
            choice={choice}
            onChoice={choose}
            onLanguage={() => speak(language === "te" ? "en" : "te")}
          />
        </View>
      </Look.Provider>
      {cover}
    </SafeAreaProvider>
  );
}

/** The phone's alarm. */
function useAlarm(): Bedside {
  const { t } = useContext(Look);
  const kept = () => parseAlarm(liveAudio.saved("alarm"), new Date());
  const [alarm, setAlarm] = useState(kept);
  useEffect(() => {
    // An alarm for once is gone after it has rung.
    const read = () =>
      setAlarm((old) => {
        const now = kept();
        return JSON.stringify(now) === JSON.stringify(old) ? old : now;
      });
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") read();
    });
    const timer = setInterval(read, 20_000);
    return () => {
      app.remove();
      clearInterval(timer);
    };
  }, []);
  return useMemo(() => {
    const set = (next: Alarm | null) => {
      const saved = next && {
        ...{ ...next, at: nextRing(next, new Date()).getTime() },
        // An iPhone shows these on the ringing alarm.
        title: t("Wake up with TCafe"),
        ...{ listen: t("Listen"), stop: t("Stop") },
      };
      liveAudio.save("alarm", saved ? JSON.stringify(saved) : "");
      setAlarm(next);
      return liveAudio.setAlarm();
    };
    return {
      ...{ alarm, set, state: () => liveAudio.alarmState() },
      allow: () => liveAudio.allowAlarms(),
    };
  }, [alarm, t]);
}

/** What the page says: about the radio, or about a talk that is heard again. */
function wordsOn(view: RadioView, hearing: Hearing | null, t: Translate) {
  const said = (text: string) => (isPhrase(text) ? t(text) : text);
  const info = view.station ? describeStation(view.station) : null;
  const host = view.station?.live ? view.station.currentShow?.hostName : "";
  const count = info?.listeners.split(" ")[0] ?? "";
  const radio = {
    title: said(info?.title ?? "TCafe Live"),
    artist: said(info?.artist ?? ""),
    show: said(info?.show ?? "Telugu Radio"),
    host: host ? t("with {host}", { host }) : "",
    crowd: count,
    count: count ? t("{count} listening with you", { count }) : "",
    /** Who has the microphone now. */
    talking: (view.station && talkingNow(view.station)) || "",
  };
  if (!hearing) return radio;
  const { title, hosts, part } = hearing.talk;
  const artist = [hosts, part ? t("part {part}", { part }) : ""];
  return {
    ...{ ...radio, title, talking: hosts },
    artist: artist.filter(Boolean).join(" · "),
  };
}

function useVolume() {
  const [volume, setVolume] = useState<Volume>(() =>
    volumeReported(null, liveAudio.volume()),
  );
  useEffect(() => {
    const read = (level: number) =>
      setVolume((before) => volumeReported(before, level));
    const changes = liveAudio.addListener("onVolume", ({ level }) =>
      read(level),
    );
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") read(liveAudio.volume());
    });
    return () => {
      changes.remove();
      app.remove();
    };
  }, []);
  return volume;
}

function Screen({
  here,
  choice,
  onChoice,
  onLanguage,
}: {
  here: ReturnType<typeof useHere>;
  choice: Choice;
  onChoice: (choice: Choice) => void;
  onLanguage: () => void;
}) {
  const { styles, t } = useContext(Look);
  const insets = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const small = height < 700 || fontScale > 1.3;
  const view = useRadio();
  const volume = useVolume();
  const [sleepOpen, setSleepOpen] = useState(false);
  const [sayOpen, setSayOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [talksOpen, setTalksOpen] = useState(false);
  const [wishesOpen, setWishesOpen] = useState(false);
  const wished = useSyncExternalStore(wishes.watch, wishes.current);
  const hearing = useSyncExternalStore(talks.watch, talks.hearing);
  const alarm = useAlarm();

  useEffect(() => {
    const app = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      radio.online();
      void wishes.hello();
    });
    radio.online();
    void wishes.hello();
    const timer = setInterval(() => {
      radio.tick();
      void say.check();
    }, 1000);
    return () => {
      app.remove();
      clearInterval(timer);
    };
  }, []);

  const { title, artist, show, host, count, ...words } = wordsOn(
    view,
    hearing,
    t,
  );
  const badge = hearing
    ? {
        heard: hearing.phase === "playing" && volume.level > 0,
        label: "Hearing again" as const,
      }
    : badgeFor(view.signal, volume.level === 0);
  const waiting = hearing
    ? hearing.phase === "loading"
    : view.wanted &&
      (view.signal === "connecting" || view.signal === "reconnecting");
  const wanted = hearing ? hearing.phase !== "paused" : view.wanted;
  const notice = hearing ? "" : noticeFor(view);
  // Reactions go by the station's own name for what is on air.
  const onAir = view.station?.live ? view.station.currentTrack?.title : null;
  const talking = Boolean(view.station && talkingNow(view.station));
  const song = talking ? null : onAir;
  // A talk that is heard again is not what is on air.
  const opinion = hearing ? null : opinionOn(view.station);
  const liked = useSyncExternalStore(voted.watch, () =>
    song && say.voteFor(song) === "up" ? song : null,
  );

  const backToLive = () => {
    talks.end();
    // It returns by itself if it played before the talk.
    if (!view.wanted) radio.play();
  };

  // Where Singing chai stands on the page, once it is laid out.
  const [room, setRoom] = useState({ top: 0, feet: height * 0.42 });
  const [touch, setTouch] = useState<Touch | null>(null);

  // Whoever talks stands large on the hill, so their name is there once.
  const guests = facesOf(words.talking);
  const hosts = guests.length ? [] : facesOf(host);
  const mood = moodFor(view, badge.heard);
  const clock = hearing
    ? {
        positionSeconds: hearing.positionMs / 1000,
        durationSeconds: hearing.durationMs / 1000,
        readAt: null,
      }
    : view.signal === "offline"
      ? null
      : view.station?.clock;
  const beside = { textAlign: hosts.length ? "left" : "center" } as const;
  return (
    <View style={styles.page}>
      <Scene
        feet={room.top + room.feet}
        touch={touch}
        outside={outside(here.weather)}
        sankranti={isSankranti(new Date())}
      />

      <Header
        choice={choice}
        onChoice={onChoice}
        onLanguage={onLanguage}
        told={wantsAny(wished)}
        onBell={() => setWishesOpen(true)}
      />

      <ScrollView
        style={styles.scroll}
        onLayout={({ nativeEvent: { layout } }) =>
          setRoom((old) => ({ ...old, top: layout.y }))
        }
        contentContainerStyle={[
          styles.stage,
          { paddingBottom: Math.max(insets.bottom + 4, 16) },
        ]}
        alwaysBounceVertical={false}
      >
        <SingingChai
          mood={guests.length && badge.heard ? "listen" : mood}
          guests={guests}
          sounding={badge.heard}
          small={small}
          cheer={liked}
          onHeart={() => opinion && say.heart(opinion)}
          onFeet={(feet) => setRoom((old) => ({ ...old, feet }))}
          onSky={({ nativeEvent: { pageX, pageY } }) =>
            setTouch((old) => ({ id: (old?.id ?? 0) + 1, x: pageX, y: pageY }))
          }
          sky={<Here small={small} here={here} />}
        />
        <View style={styles.showRow}>
          <View
            style={[styles.badge, badge.heard && styles.badgeLive]}
            accessibilityLiveRegion="polite"
          >
            <Bars moving={badge.heard} lit={badge.heard} />
            <Label
              style={[styles.badgeText, badge.heard && styles.badgeTextLive]}
              maxFontSizeMultiplier={1.5}
              text={t(badge.label).toUpperCase()}
            />
          </View>
          {view.station?.live && !hearing ? (
            <Press
              accessibilityRole="button"
              accessibilityLabel={count || t("Who’s listening?")}
              accessibilityHint={t("Shows a map of listeners")}
              hitSlop={6}
              onPress={() => setMapOpen(true)}
              style={styles.crowdPill}
              held={styles.pressed}
            >
              <View style={styles.crowdDot} />
              <Label
                style={styles.crowdText}
                maxFontSizeMultiplier={1.4}
                // On a small phone the whole sentence would need its own line.
                text={(small && words.crowd) || count || t("Who’s listening?")}
              />
            </Press>
          ) : null}
        </View>
        <Song title={title} artist={artist} small={small} />
        <View style={styles.hostRow}>
          {hosts.map(({ name, picture }) => (
            <Image
              key={name}
              source={picture}
              style={styles.face}
              accessible={false}
            />
          ))}
          {hearing ? (
            <Press
              accessibilityRole="button"
              onPress={backToLive}
              style={styles.live}
            >
              <Bars moving={false} lit />
              <Label style={styles.liveText} text={t("Back to live")} />
            </Press>
          ) : (
            <View style={styles.hostWords}>
              <Words text={show} style={{ ...styles.show, ...beside }} />
              {host && !guests.length ? (
                <Words text={host} style={{ ...styles.host, ...beside }} />
              ) : null}
            </View>
          )}
        </View>

        <Progress clock={clock ?? null} />

        <View style={[styles.transport, small && styles.transportSmall]}>
          <Thumb
            key={`down ${opinion}`}
            song={opinion}
            talk={talking}
            vote="down"
          />
          <View>
            <Glow on={badge.heard} />
            <PlayButton
              wanted={wanted}
              waiting={waiting}
              onPress={() => {
                liveAudio.tap();
                if (hearing) talks.toggle();
                else if (view.wanted) radio.pause();
                else radio.play();
              }}
            />
          </View>
          <Thumb
            key={`up ${opinion}`}
            song={opinion}
            talk={talking}
            vote="up"
          />
        </View>
        {Platform.OS === "ios" ? <PhoneSound /> : <VolumeBar volume={volume} />}
        <View style={styles.dock}>
          <SideButton
            label={t("Share")}
            path="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"
            onPress={() => setShareOpen(true)}
          />
          <SideButton
            label={t("Say something")}
            path="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.8-.9L3 21l1.9-5.2A8.4 8.4 0 1 1 21 11.5Z"
            onPress={() => setSayOpen(true)}
          />
          <SideButton
            label={t("Talks")}
            name={t("Hear the RJs again")}
            active={hearing !== null}
            path="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"
            onPress={() => setTalksOpen(true)}
          />
          <SideButton
            label={
              view.sleepAt === null ? (
                t("Sleep & alarm")
              ) : (
                <Countdown to={view.sleepAt} />
              )
            }
            name={t("Sleep & alarm")}
            active={view.sleepAt !== null || alarm.alarm !== null}
            path="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"
            onPress={() => setSleepOpen(true)}
          />
        </View>
      </ScrollView>

      <SharePanel
        open={shareOpen}
        onShared={() => opinion && say.share(opinion)}
        onClose={() => setShareOpen(false)}
        song={{
          ...{ title, artist, show: hearing ? "" : show },
          host: hearing ? hearing.talk.hosts : host,
        }}
      />
      <MapPanel
        open={mapOpen}
        onClose={() => setMapOpen(false)}
        count={count}
        fetchPlaces={fetchPlaces}
      />
      <SayPanel
        open={sayOpen}
        onClose={() => setSayOpen(false)}
        send={async (draft) => {
          await say.send({ ...draft, song: song ?? undefined });
          return draft.kind !== "Feedback" && (await allowNotices());
        }}
      />

      <NightPanel
        open={sleepOpen}
        onClose={() => setSleepOpen(false)}
        onSleep={radio.sleep}
        clock={alarm}
      />
      <TalksPanel
        open={talksOpen}
        onClose={() => setTalksOpen(false)}
        player={talks}
        fetchTalks={fetchTalks}
      />
      <WishesPanel
        open={wishesOpen}
        onClose={() => setWishesOpen(false)}
        wishes={wishes}
      />
      <Notice text={notice && t(notice)} top={room.top + 4} />
    </View>
  );
}

/** Says what is wrong, over the sky and without moving anything. */
function Notice({ text, top }: { text: string; top: number }) {
  const { styles } = useContext(Look);
  // The words stay while they fade.
  const [last, setLast] = useState(text);
  if (text && text !== last) setLast(text);
  const [seen] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(seen, {
      ...{ toValue: text ? 1 : 0, duration: 300, useNativeDriver: true },
    }).start();
  }, [seen, text]);
  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility={text ? "auto" : "no-hide-descendants"}
      accessibilityElementsHidden={!text}
      style={[styles.noticePlace, { top, opacity: seen }]}
    >
      {last ? <Label style={styles.notice} text={last} live /> : null}
    </Animated.View>
  );
}

/** Light behind the play button; it breathes while there is sound. */
function Glow({ on }: { on: boolean }) {
  const { theme, styles } = useContext(Look);
  const motion = useMotion();
  const [breath] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on || !motion) return;
    const half = (toValue: number) =>
      Animated.timing(breath, {
        toValue,
        duration: 1900,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([half(1), half(0)]));
    loop.start();
    return () => {
      loop.stop();
      half(0).start();
    };
  }, [on, motion, breath]);
  const between = (outputRange: number[]) =>
    breath.interpolate({ inputRange: [0, 1], outputRange });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.glow,
        {
          opacity: on ? between([0.55, 1]) : 0.35,
          transform: [{ scale: between([0.92, 1.12]) }],
        },
      ]}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="glow">
            <Stop offset={0.4} stopColor={theme.play[2]} stopOpacity={0.6} />
            <Stop offset={0.7} stopColor={theme.play[2]} stopOpacity={0.18} />
            <Stop offset={1} stopColor={theme.play[2]} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx="50%" cy="50%" r="50%" fill="url(#glow)" />
      </Svg>
    </Animated.View>
  );
}

function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

const noClock: Clock = { positionSeconds: 0, durationSeconds: 1, readAt: null };

/** Keeps its place without a clock, so that nothing moves when one comes. */
function Progress({ clock }: { clock: Clock | null }) {
  const { styles, t } = useContext(Look);
  const now = useNow();
  const { fraction, elapsed, remaining } = progressAt(clock ?? noClock, now);
  return (
    <View
      style={[styles.timing, !clock && styles.noTiming]}
      accessible={clock !== null}
      importantForAccessibility={clock ? "auto" : "no-hide-descendants"}
      accessibilityElementsHidden={!clock}
      accessibilityRole="progressbar"
      accessibilityLabel={t("Song progress")}
      accessibilityValue={{ text: t("{time} played", { time: elapsed }) }}
    >
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${fraction * 100}%` }]} />
      </View>
      <View style={styles.times}>
        <Text style={styles.time}>{elapsed}</Text>
        <Text style={styles.time}>{remaining}</Text>
      </View>
    </View>
  );
}

function Countdown({ to }: { to: number }) {
  return clockText(Math.ceil((to - useNow()) / 1000));
}

function Bars({ moving, lit }: { moving: boolean; lit: boolean }) {
  const { styles } = useContext(Look);
  const [wave] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!moving) return;
    const loop = Animated.loop(
      Animated.timing(wave, {
        toValue: 1,
        duration: 1000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => {
      loop.stop();
      wave.setValue(0);
    };
  }, [moving, wave]);
  return (
    <View style={styles.bars}>
      {[5, 9, 11, 7, 5].map((height, index) => (
        <Animated.View
          key={index}
          style={[
            styles.bar,
            lit && styles.barLit,
            { height },
            {
              transform: [
                {
                  scaleY: wave.interpolate({
                    inputRange: [0, 0.25, 0.5, 0.75, 1],
                    outputRange:
                      index % 2 ? [1, 0.3, 0.9, 0.5, 1] : [1, 0.7, 0.3, 0.8, 1],
                  }),
                },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

function PlayButton({
  wanted,
  waiting,
  onPress,
}: {
  wanted: boolean;
  waiting: boolean;
  onPress: () => void;
}) {
  const { theme, styles, t } = useContext(Look);
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!waiting) return;
    const loop = Animated.loop(
      Animated.timing(turn, {
        toValue: 1,
        duration: 950,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [waiting, turn]);
  // Play and pause turn into each other: 0 is the triangle, 1 the two bars.
  const [face] = useState(() => new Animated.Value(wanted ? 1 : 0));
  useEffect(() => {
    Animated.timing(face, {
      ...{ toValue: wanted ? 1 : 0, duration: 240 },
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [wanted, face]);
  const turned = (range: number[], from: string, to: string) => ({
    opacity: face.interpolate({ inputRange: [0, 1], outputRange: range }),
    transform: [
      {
        scale: face.interpolate({
          inputRange: [0, 1],
          outputRange: range.map((seen) => 0.5 + seen / 2),
        }),
      },
      {
        rotate: face.interpolate({
          inputRange: [0, 1],
          outputRange: [from, to],
        }),
      },
    ],
  });
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={t(wanted ? "Pause live radio" : "Listen Live")}
      accessibilityState={{ busy: waiting }}
      onPress={onPress}
      style={styles.play}
    >
      {waiting ? (
        <Animated.View
          style={[
            styles.spinner,
            {
              transform: [
                {
                  rotate: turn.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0deg", "360deg"],
                  }),
                },
              ],
            },
          ]}
        />
      ) : null}
      <Svg width={80} height={80} viewBox="0 0 92 92">
        <Defs>
          <LinearGradient id="play" x1="0.2" y1="0" x2="0.8" y2="1">
            <Stop offset="0" stopColor={theme.play[0]} />
            <Stop offset="0.6" stopColor={theme.play[1]} />
            <Stop offset="1" stopColor={theme.play[2]} />
          </LinearGradient>
        </Defs>
        <Rect width="92" height="92" rx="46" fill="url(#play)" />
      </Svg>
      <Animated.View style={[styles.playFace, turned([1, 0], "0deg", "45deg")]}>
        <PlayFace>
          <Path d="M11 7 Q11 3 15 5 L35 17.5 Q39 20 35 22.5 L15 35 Q11 37 11 33Z" />
        </PlayFace>
      </Animated.View>
      <Animated.View
        style={[styles.playFace, turned([0, 1], "-45deg", "0deg")]}
      >
        <PlayFace>
          <Rect x="8.5" y="5" width="8.5" height="30" rx="3" />
          <Rect x="23" y="5" width="8.5" height="30" rx="3" />
        </PlayFace>
      </Animated.View>
    </Press>
  );
}

function PlayFace({ children }: { children: ReactNode }) {
  const { theme } = useContext(Look);
  return (
    <Svg width={80} height={80} viewBox="0 0 92 92">
      <G transform="translate(26 26)" fill={theme.playInk}>
        {children}
      </G>
    </Svg>
  );
}

const thumbs = {
  up: "M7 10v11M7 10l4.2-7.4a1 1 0 0 1 .9-.5 2.4 2.4 0 0 1 2.4 2.9L13.7 9H19a2.2 2.2 0 0 1 2.2 2.7l-1.6 7A2.8 2.8 0 0 1 16.9 21H4.8A1.8 1.8 0 0 1 3 19.2v-7.4A1.8 1.8 0 0 1 4.8 10Z",
  down: "M7 14V3M7 14l4.2 7.4a1 1 0 0 0 .9.5 2.4 2.4 0 0 0 2.4-2.9L13.7 15H19a2.2 2.2 0 0 0 2.2-2.7l-1.6-7A2.8 2.8 0 0 0 16.9 3H4.8A1.8 1.8 0 0 0 3 4.8v7.4A1.8 1.8 0 0 0 4.8 14Z",
};

/** Like or dislike the song on air. Keyed by song, so each starts fresh. */
function Thumb({
  song,
  vote,
  talk,
}: {
  song: string | null;
  vote: Vote;
  talk: boolean;
}) {
  const { theme, styles, t } = useContext(Look);
  const chosen = useSyncExternalStore(
    voted.watch,
    () => (song ? say.voteFor(song) : null) === vote,
  );
  const [pop] = useState(() => new Animated.Value(1));
  const press = () => {
    if (!song) return;
    liveAudio.tap();
    pop.setValue(0.7);
    Animated.spring(pop, {
      toValue: 1,
      friction: 4,
      useNativeDriver: true,
    }).start();
    castVote(song, vote);
  };
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={t(
        `${vote === "up" ? "I like" : "I don’t like"} this ${talk ? "talk" : "song"}`,
      )}
      accessibilityState={{ selected: chosen, disabled: !song }}
      disabled={!song}
      onPress={press}
      style={[
        styles.opinion,
        chosen && styles.opinionOn,
        !song && styles.faint,
      ]}
    >
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
          <Path
            d={thumbs[vote]}
            stroke={chosen ? theme.base : theme.text}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Animated.View>
    </Press>
  );
}

function SideButton({
  label,
  name,
  path,
  active = false,
  onPress,
}: {
  label: React.ReactNode;
  name?: string;
  path: string;
  active?: boolean;
  onPress: () => void;
}) {
  const { theme, styles } = useContext(Look);
  const color = active ? theme.accent : theme.soft;
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      style={styles.side}
      held={styles.pressed}
    >
      <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
        <Path
          d={path}
          stroke={color}
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      {typeof label === "string" ? (
        <Label
          style={[styles.sideText, { color }]}
          maxFontSizeMultiplier={1.5}
          text={label}
        />
      ) : (
        <Text style={[styles.sideText, { color }]} maxFontSizeMultiplier={1.5}>
          {label}
        </Text>
      )}
    </Press>
  );
}

const speaker =
  "M2 10Q2 9 3 9H6L11 5Q12 4 12 6V18Q12 20 11 19L6 15H3Q2 15 2 14Z";

function VolumeBar({ volume }: { volume: Volume }) {
  const { styles, t } = useContext(Look);
  const [width, setWidth] = useState(0);
  const [finger, setFinger] = useState<number | null>(null);
  const left = useRef(0);
  const level = finger ?? volume.level;
  const move = (pageX: number) => {
    const next = levelAt(pageX - left.current - THUMB / 2, width - THUMB);
    setFinger(next);
    liveAudio.setVolume(next);
  };
  const percent = Math.round(level * 100);
  return (
    <View style={styles.sound}>
      <SoundButton
        name={t(volume.level > 0 ? "Mute" : "Unmute")}
        waves={
          volume.level > 0 ? "M15.5 9a5 5 0 0 1 0 6" : "M16 10l5 5m0-5-5 5"
        }
        onPress={() => liveAudio.setVolume(muteTarget(volume))}
      />
      <View
        style={styles.slider}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t("Volume")}
        accessibilityValue={{
          min: 0,
          max: 100,
          now: percent,
          text: percent ? `${percent}%` : t("Muted"),
        }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) =>
          liveAudio.setVolume(
            nudged(volume, nativeEvent.actionName === "increment" ? 0.1 : -0.1),
          )
        }
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={({ nativeEvent }) => {
          // Only the first touch is surely measured from the slider: past its
          // end, locationX counts from whatever is under the finger.
          left.current = nativeEvent.pageX - nativeEvent.locationX;
          move(nativeEvent.pageX);
        }}
        onResponderMove={({ nativeEvent }) => move(nativeEvent.pageX)}
        onResponderRelease={() => setFinger(null)}
        onResponderTerminate={() => setFinger(null)}
      >
        <View style={styles.track} pointerEvents="none">
          <View style={[styles.fill, { width: `${level * 100}%` }]} />
        </View>
        <View
          pointerEvents="none"
          style={[styles.thumb, { left: level * Math.max(0, width - THUMB) }]}
        />
      </View>
      <SoundButton
        name={t("Volume up")}
        waves="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"
        onPress={() => liveAudio.setVolume(nudged(volume, 0.1))}
      />
    </View>
  );
}

/** The iPhone's own slider and its button for AirPlay and Bluetooth. */
function PhoneSound() {
  const { theme, styles } = useContext(Look);
  return (
    <View style={styles.sound}>
      <SystemVolume
        style={styles.slider}
        fill={theme.fill}
        empty={theme.empty}
      />
      <SpeakerButton
        style={styles.soundButton}
        colors={[theme.soft, theme.accent]}
      />
    </View>
  );
}

function SoundButton({
  name,
  waves,
  onPress,
}: {
  name: string;
  waves: string;
  onPress: () => void;
}) {
  const { theme, styles } = useContext(Look);
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      style={styles.soundButton}
      held={styles.pressed}
    >
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path d={speaker} fill={theme.soft} />
        <Path
          d={waves}
          stroke={theme.soft}
          strokeWidth={1.9}
          strokeLinecap="round"
        />
      </Svg>
    </Press>
  );
}
