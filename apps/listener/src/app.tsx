import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Animated,
  AppState,
  Easing,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import type { TextStyle } from "react-native";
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
} from "react-native-svg";
import { statusPath } from "@radio/station-contract";
import chai from "../assets/chai.webp";
import logo from "../assets/logo.png";
import midnight from "../assets/midnight.webp";
import sunset from "../assets/sunset.webp";
import liveAudio from "../modules/live-audio";
import {
  badgeFor,
  clockText,
  createRadio,
  describeStation,
  isTelugu,
  progressAt,
} from "./radio";
import type { Clock, RadioView } from "./radio";
import { shadeFor, themeAfter, themeNamed } from "./themes";
import type { Theme } from "./themes";
import { levelAt, muteTarget, nudged, volumeReported } from "./volume";
import type { Volume } from "./volume";

const stationUrl =
  process.env.EXPO_PUBLIC_STATION_URL?.replace(/\/$/, "") ||
  "https://telugu-live-radio-api.fly.dev";
const website = "https://www.tcafelive.com";

// Not `fetch`: React Native finishes it with a timer, and timers stand still
// while the phone is locked, so the song and off-air state would freeze.
function fetchStation(): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const fail = () => reject(new Error("Station unreachable"));
    request.open("GET", stationUrl + statusPath);
    request.setRequestHeader("Cache-Control", "no-store");
    request.timeout = 11000;
    request.onload = () => {
      if (request.status !== 200) return fail();
      try {
        resolve(JSON.parse(request.responseText));
      } catch {
        fail();
      }
    };
    request.onerror = fail;
    request.ontimeout = fail;
    request.onabort = fail;
    request.send();
  });
}

function noticeFor(view: RadioView) {
  if (view.signal === "offline")
    return "Can’t reach the station. Retrying automatically.";
  if (view.signal === "reconnecting")
    return "The connection dropped. Trying again automatically.";
  if (view.signal === "interrupted")
    return "Another app or a call is using the sound. The radio returns by itself.";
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
const radio = createRadio(
  (next) => {
    view = next;
    screens.forEach((changed) => changed());
  },
  { audio: liveAudio, fetchStation },
);
liveAudio.addListener("onChange", radio.audioChanged);
liveAudio.addListener("onOnline", radio.online);
// The music may already be playing from before the app was reopened.
void liveAudio.current().then(radio.audioChanged);

function useRadio() {
  return useSyncExternalStore(
    (changed) => {
      screens.add(changed);
      return () => screens.delete(changed);
    },
    () => view,
  );
}

const photos = { sunset, midnight, chai };

export default function App() {
  const [theme, setTheme] = useState(() => themeNamed(liveAudio.savedTheme()));
  const change = () => {
    const next = themeAfter(theme);
    setTheme(next);
    liveAudio.saveTheme(next.id);
  };
  return (
    <SafeAreaProvider>
      <StatusBar style={theme.light ? "dark" : "light"} />
      <Look.Provider value={looks[theme.id]}>
        <Screen onTheme={change} />
      </Look.Provider>
    </SafeAreaProvider>
  );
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

function Screen({ onTheme }: { onTheme: () => void }) {
  const { theme, styles } = useContext(Look);
  const insets = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const small = height < 700 || fontScale > 1.3;
  const view = useRadio();
  const volume = useVolume();
  const [sleepOpen, setSleepOpen] = useState(false);

  useEffect(() => {
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") radio.online();
    });
    radio.online();
    const timer = setInterval(radio.tick, 1000);
    return () => {
      app.remove();
      clearInterval(timer);
    };
  }, []);

  const info = view.station ? describeStation(view.station) : null;
  const title = info?.title ?? "TCafe Live";
  const badge = badgeFor(view.signal, volume.level === 0);
  const waiting =
    view.wanted &&
    (view.signal === "connecting" || view.signal === "reconnecting");
  const notice = noticeFor(view);

  return (
    <View style={styles.page}>
      <Image
        source={photos[theme.id]}
        style={styles.backdrop}
        resizeMode="cover"
        accessible={false}
      />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
            {shadeFor(theme, small).map(({ offset, color, opacity }, index) => (
              <Stop
                key={index}
                offset={offset}
                stopColor={color}
                stopOpacity={opacity}
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#scrim)" />
      </Svg>

      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Image source={logo} style={styles.logo} accessible={false} />
        <View style={styles.brandCopy}>
          <Text style={styles.brand} maxFontSizeMultiplier={1.3}>
            TCafe Live
          </Text>
          <Text style={styles.brandSmall} maxFontSizeMultiplier={1.3}>
            TELUGU RADIO
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Theme: ${theme.label}. Tap to change.`}
          onPress={onTheme}
          style={({ pressed }) => [
            styles.themeButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.themeText} maxFontSizeMultiplier={1.3}>
            {theme.icon} {theme.label}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.stage,
          { paddingBottom: insets.bottom + (small ? 12 : 22) },
        ]}
        alwaysBounceVertical={false}
      >
        <View style={styles.showRow}>
          <View
            style={[styles.badge, badge.heard && styles.badgeLive]}
            accessibilityLiveRegion="polite"
          >
            <Bars moving={badge.heard} lit={badge.heard} />
            <Text
              style={[styles.badgeText, badge.heard && styles.badgeTextLive]}
              maxFontSizeMultiplier={1.5}
            >
              {badge.label.toUpperCase()}
            </Text>
          </View>
          <Words text={info?.show ?? "Telugu Radio"} style={styles.show} />
        </View>
        {info && (info.host || info.listeners) ? (
          <Words
            text={[info.host, info.listeners].filter(Boolean).join(" · ")}
            style={styles.host}
          />
        ) : null}

        <Words
          header
          text={title}
          lines={3}
          style={title.length > 14 || small ? styles.titleLong : styles.title}
        />
        {info?.artist ? (
          <Words text={info.artist} lines={2} style={styles.artist} />
        ) : null}

        {view.station?.clock && view.signal !== "offline" ? (
          <Progress clock={view.station.clock} />
        ) : null}

        <View style={[styles.transport, small && styles.transportSmall]}>
          <SideButton
            label="Share"
            path="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"
            onPress={() =>
              void Share.share({
                message: `Listening to ${title} on TCafe Live Telugu Radio! ${website}`,
              }).catch(() => {})
            }
          />
          <PlayButton
            wanted={view.wanted}
            waiting={waiting}
            onPress={() => (view.wanted ? radio.pause() : radio.play())}
          />
          <SideButton
            label={
              view.sleepAt === null ? "Sleep" : <Countdown to={view.sleepAt} />
            }
            name="Sleep timer"
            active={view.sleepAt !== null}
            path="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"
            onPress={() => setSleepOpen(true)}
          />
        </View>
        {/* An iPhone does not let an app change its volume. */}
        {Platform.OS === "ios" ? null : <VolumeBar volume={volume} />}
        <Text
          style={[styles.notice, !notice && small && styles.noNotice]}
          accessibilityLiveRegion="polite"
        >
          {notice}
        </Text>
      </ScrollView>

      <Modal
        visible={sleepOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSleepOpen(false)}
      >
        <Pressable
          style={styles.overlay}
          accessibilityLabel="Close"
          onPress={() => setSleepOpen(false)}
        >
          <View style={styles.menu}>
            <Text style={styles.menuTitle}>PAUSE RADIO IN…</Text>
            {[15, 30, 45, 60, 0].map((minutes) => (
              <Pressable
                key={minutes}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.menuItem,
                  pressed && styles.pressed,
                ]}
                onPress={() => {
                  radio.sleep(minutes);
                  setSleepOpen(false);
                }}
              >
                <Text style={[styles.menuText, !minutes && styles.menuOff]}>
                  {minutes ? `${minutes} min` : "Turn off"}
                </Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

/** Telugu needs the phone's own font and taller lines, or vowel signs clip. */
function Words({
  text,
  style,
  lines = 1,
  header = false,
}: {
  text: string;
  style: TextStyle;
  lines?: number;
  header?: boolean;
}) {
  const size = style.fontSize ?? 16;
  const telugu = isTelugu(text);
  return (
    <Text
      // Android keeps the old font when only the style changes.
      key={String(telugu)}
      accessibilityRole={header ? "header" : undefined}
      numberOfLines={lines}
      style={[
        style,
        telugu && {
          fontFamily: undefined,
          fontWeight: header ? "700" : "500",
          letterSpacing: 0,
          lineHeight: Math.round(size * 1.5),
        },
      ]}
    >
      {text}
    </Text>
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

function Progress({ clock }: { clock: Clock }) {
  const { styles } = useContext(Look);
  const now = useNow();
  const { fraction, elapsed, remaining } = progressAt(clock, now);
  return (
    <View
      style={styles.timing}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Song progress"
      accessibilityValue={{ text: `${elapsed} played` }}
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
  const { theme, styles } = useContext(Look);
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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={wanted ? "Pause live radio" : "Listen Live"}
      accessibilityState={{ busy: waiting }}
      onPress={onPress}
      style={({ pressed }) => [styles.play, pressed && styles.playPressed]}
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
      <Svg width={92} height={92} viewBox="0 0 92 92">
        <Defs>
          <LinearGradient id="play" x1="0.2" y1="0" x2="0.8" y2="1">
            <Stop offset="0" stopColor={theme.play[0]} />
            <Stop offset="0.6" stopColor={theme.play[1]} />
            <Stop offset="1" stopColor={theme.play[2]} />
          </LinearGradient>
        </Defs>
        <Rect width="92" height="92" rx="46" fill="url(#play)" />
        <G transform="translate(26 26)" fill={theme.playInk}>
          {wanted ? (
            <>
              <Rect x="8.5" y="5" width="8.5" height="30" rx="3" />
              <Rect x="23" y="5" width="8.5" height="30" rx="3" />
            </>
          ) : (
            <Path d="M11 7 Q11 3 15 5 L35 17.5 Q39 20 35 22.5 L15 35 Q11 37 11 33Z" />
          )}
        </G>
      </Svg>
    </Pressable>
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      style={({ pressed }) => [styles.side, pressed && styles.pressed]}
    >
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Path
          d={path}
          stroke={color}
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      <Text style={[styles.sideText, { color }]} maxFontSizeMultiplier={1.5}>
        {label}
      </Text>
    </Pressable>
  );
}

const speaker =
  "M2 10Q2 9 3 9H6L11 5Q12 4 12 6V18Q12 20 11 19L6 15H3Q2 15 2 14Z";

function VolumeBar({ volume }: { volume: Volume }) {
  const { styles } = useContext(Look);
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
        name={volume.level > 0 ? "Mute" : "Unmute"}
        waves={
          volume.level > 0 ? "M15.5 9a5 5 0 0 1 0 6" : "M16 10l5 5m0-5-5 5"
        }
        onPress={() => liveAudio.setVolume(muteTarget(volume))}
      />
      <View
        style={styles.slider}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Volume"
        accessibilityValue={{
          min: 0,
          max: 100,
          now: percent,
          text: percent ? `${percent}%` : "Muted",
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
        name="Volume up"
        waves="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"
        onPress={() => liveAudio.setVolume(nudged(volume, 0.1))}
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      style={({ pressed }) => [styles.soundButton, pressed && styles.pressed]}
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
    </Pressable>
  );
}

// Android knows a font by its file, an iPhone by the name inside it.
const font = (file: string, name: string) =>
  Platform.OS === "ios" ? name : file;
const body = font("PlusJakartaSans_500Medium", "PlusJakartaSans-Medium");
const semi = font("PlusJakartaSans_600SemiBold", "PlusJakartaSans-SemiBold");
const bold = font("PlusJakartaSans_700Bold", "PlusJakartaSans-Bold");
const display = font("Outfit_700Bold", "Outfit-Bold");
const heavy = font("Outfit_800ExtraBold", "Outfit-ExtraBold");
const THUMB = 24;

const shadowOf = ({ shadow }: Theme) => ({
  textShadowColor: shadow.color,
  textShadowOffset: { width: 0, height: shadow.y },
  textShadowRadius: shadow.blur,
});

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: theme.base },
    backdrop: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      paddingHorizontal: 18,
    },
    logo: { width: 36, height: 36 },
    brand: {
      fontFamily: heavy,
      fontSize: 20,
      lineHeight: 24,
      color: theme.text,
    },
    brandSmall: {
      fontFamily: bold,
      fontSize: 10,
      letterSpacing: 1,
      color: theme.soft,
    },
    brandCopy: { flex: 1 },
    themeButton: {
      minHeight: 44,
      justifyContent: "center",
      paddingHorizontal: 14,
      borderRadius: 999,
      backgroundColor: theme.subtle,
    },
    themeText: { fontFamily: semi, fontSize: 13.5, color: theme.text },
    scroll: { flex: 1 },
    stage: {
      flexGrow: 1,
      paddingTop: 12,
      justifyContent: "flex-end",
      alignItems: "center",
      width: "100%",
      maxWidth: 480,
      alignSelf: "center",
      paddingHorizontal: 20,
    },
    showRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    badge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: theme.subtle,
    },
    badgeLive: { backgroundColor: theme.live },
    badgeText: {
      fontFamily: bold,
      fontSize: 11.5,
      letterSpacing: 0.9,
      color: theme.text,
    },
    badgeTextLive: { color: "#fff" },
    bars: { flexDirection: "row", alignItems: "center", gap: 2, height: 11 },
    bar: { width: 2.2, borderRadius: 2, backgroundColor: theme.text },
    barLit: { backgroundColor: "#fff" },
    show: {
      ...shadowOf(theme),
      fontFamily: display,
      fontSize: 17.5,
      color: theme.accent,
      textAlign: "center",
    },
    host: {
      ...shadowOf(theme),
      fontFamily: body,
      fontSize: 14,
      color: theme.muted,
      marginTop: 5,
      textAlign: "center",
    },
    title: {
      ...shadowOf(theme),
      fontFamily: heavy,
      fontSize: 38,
      lineHeight: 44,
      letterSpacing: -1,
      color: theme.text,
      textAlign: "center",
      marginTop: 10,
    },
    titleLong: {
      ...shadowOf(theme),
      fontFamily: heavy,
      fontSize: 31,
      lineHeight: 37,
      letterSpacing: -0.8,
      color: theme.text,
      textAlign: "center",
      marginTop: 10,
    },
    artist: {
      ...shadowOf(theme),
      fontFamily: body,
      fontSize: 17,
      lineHeight: 23,
      color: theme.soft,
      textAlign: "center",
      marginTop: 5,
    },
    timing: { width: "100%", marginTop: 16 },
    track: {
      height: 6,
      borderRadius: 3,
      overflow: "hidden",
      backgroundColor: theme.empty,
    },
    fill: { height: "100%", borderRadius: 3, backgroundColor: theme.fill },
    times: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 6,
    },
    time: {
      fontFamily: semi,
      fontSize: 13,
      color: theme.soft,
      fontVariant: ["tabular-nums"],
    },
    transport: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 30,
      marginTop: 20,
    },
    transportSmall: { marginTop: 10, gap: 24 },
    sound: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      width: "100%",
      maxWidth: 380,
      marginTop: 14,
    },
    soundButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
    },
    slider: { flex: 1, height: 44, justifyContent: "center" },
    thumb: {
      position: "absolute",
      width: THUMB,
      height: THUMB,
      borderRadius: THUMB / 2,
      backgroundColor: "#fff",
      elevation: 4,
    },
    side: {
      minWidth: 64,
      minHeight: 56,
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      borderRadius: 14,
    },
    sideText: {
      fontFamily: semi,
      fontSize: 12.5,
      fontVariant: ["tabular-nums"],
    },
    play: { width: 92, height: 92 },
    playPressed: { transform: [{ scale: 0.94 }] },
    spinner: {
      position: "absolute",
      top: -8,
      left: -8,
      right: -8,
      bottom: -8,
      borderRadius: 54,
      borderWidth: 3,
      borderColor: theme.border,
      borderTopColor: theme.accent,
    },
    pressed: { backgroundColor: theme.pressed },
    notice: {
      fontFamily: body,
      fontSize: 13.5,
      lineHeight: 19,
      minHeight: 42,
      marginTop: 8,
      paddingBottom: 4,
      color: theme.soft,
      textAlign: "center",
    },
    overlay: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(9,5,15,0.6)",
    },
    menu: {
      minWidth: 220,
      padding: 10,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.panel,
    },
    menuTitle: {
      fontFamily: bold,
      fontSize: 11,
      letterSpacing: 0.7,
      color: theme.muted,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    menuItem: {
      minHeight: 48,
      justifyContent: "center",
      paddingHorizontal: 12,
      borderRadius: 10,
    },
    menuText: { fontFamily: semi, fontSize: 16, color: theme.text },
    noNotice: { minHeight: 0, marginTop: 0, paddingBottom: 0 },
    menuOff: { color: theme.off },
  });

const look = (id: Theme["id"]) => {
  const theme = themeNamed(id);
  return { theme, styles: makeStyles(theme) };
};
const looks = {
  sunset: look("sunset"),
  midnight: look("midnight"),
  chai: look("chai"),
};
const Look = createContext<ReturnType<typeof look>>(looks.sunset);
