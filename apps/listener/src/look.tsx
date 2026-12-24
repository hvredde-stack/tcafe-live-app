import { createContext } from "react";
import { Platform, StyleSheet, Text } from "react-native";
import type { TextStyle } from "react-native";
import { columns, land, rowStep } from "./map";
import { isTelugu } from "./radio";
import { themeNamed } from "./themes";
import type { Theme } from "./themes";

// Android knows a font by its file, an iPhone by the name inside it.
const font = (file: string, name: string) =>
  Platform.OS === "ios" ? name : file;
const body = font("PlusJakartaSans_500Medium", "PlusJakartaSans-Medium");
const semi = font("PlusJakartaSans_600SemiBold", "PlusJakartaSans-SemiBold");
const bold = font("PlusJakartaSans_700Bold", "PlusJakartaSans-Bold");
const display = font("Outfit_700Bold", "Outfit-Bold");
const heavy = font("Outfit_800ExtraBold", "Outfit-ExtraBold");
/** Tucked under the edge: Android leaves a gap when the keyboard closes. */
export const SHEET_TUCK = 60;
export const THUMB = 24;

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
    hostRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
      maxWidth: "100%",
      marginTop: 14,
    },
    hostWords: { flexShrink: 1, gap: 2 },
    faces: { flexDirection: "row" },
    face: {
      width: 46,
      height: 46,
      borderRadius: 23,
      borderWidth: 2,
      borderColor: theme.accent,
    },
    faceNext: { marginLeft: -12 },
    crowdPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      minHeight: 30,
      paddingHorizontal: 12,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.subtle,
    },
    crowdDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: theme.accent,
    },
    crowdText: { fontFamily: semi, fontSize: 13, color: theme.text },
    crowd: { fontFamily: display, fontSize: 22, color: theme.accent },
    map: { width: "100%", aspectRatio: columns / (land.length * rowStep) },
    mapWait: { ...StyleSheet.absoluteFill },
    cities: {
      fontFamily: semi,
      fontSize: 15,
      lineHeight: 23,
      color: theme.text,
      textAlign: "center",
      marginTop: 6,
    },
    small: {
      fontFamily: body,
      fontSize: 12.5,
      lineHeight: 18,
      color: theme.muted,
      textAlign: "center",
      marginTop: 10,
    },
    card: {
      marginBottom: 8,
      alignSelf: "center",
      overflow: "hidden",
      backgroundColor: theme.base,
    },
    cardWords: {
      flex: 1,
      justifyContent: "space-between",
      paddingVertical: 22,
      paddingHorizontal: 14,
    },
    cardBrand: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    cardLogo: { width: 24, height: 24 },
    cardName: { fontFamily: heavy, fontSize: 15, color: theme.text },
    cardSong: { alignItems: "center" },
    cardFaces: { flexDirection: "row", marginBottom: 14 },
    cardFace: { borderWidth: 2.5, borderColor: theme.accent },
    cardNow: {
      fontFamily: bold,
      fontSize: 8.5,
      letterSpacing: 1.6,
      color: theme.accent,
    },
    cardTitle: {
      fontFamily: heavy,
      fontSize: 24,
      lineHeight: 30,
      color: theme.text,
      textAlign: "center",
      marginTop: 5,
    },
    cardArtist: {
      fontFamily: body,
      fontSize: 12,
      color: theme.soft,
      textAlign: "center",
      marginTop: 3,
    },
    cardShow: {
      fontFamily: semi,
      fontSize: 11,
      color: theme.soft,
      textAlign: "center",
      marginTop: 9,
    },
    cardSite: {
      fontFamily: bold,
      fontSize: 11,
      color: theme.text,
      textAlign: "center",
    },
    second: { minHeight: 48, alignItems: "center", justifyContent: "center" },
    song: { width: "100%", alignItems: "center" },
    // Wider than the button, and centred on it.
    glow: {
      position: "absolute",
      top: -46,
      left: -46,
      right: -46,
      bottom: -46,
    },
    host: {
      ...shadowOf(theme),
      fontFamily: semi,
      fontSize: 14,
      color: theme.soft,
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
      flex: 1,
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
      alignSelf: "center",
      maxWidth: "90%",
      marginTop: 12,
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 18,
      overflow: "hidden",
      color: theme.text,
      backgroundColor: theme.panel,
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
    opinion: {
      width: 58,
      height: 58,
      borderRadius: 29,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.subtle,
    },
    opinionOn: { backgroundColor: theme.accent, borderColor: theme.accent },
    faint: { opacity: 0.4 },
    dock: {
      flexDirection: "row",
      width: "100%",
      maxWidth: 420,
      marginTop: 14,
      paddingVertical: 6,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.subtle,
    },
    sheetSpace: { flex: 1 },
    sheet: {
      maxHeight: "85%",
      width: "100%",
      maxWidth: 560,
      marginBottom: -SHEET_TUCK,
      alignSelf: "center",
      paddingHorizontal: 20,
      paddingTop: 10,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderWidth: 1,
      borderBottomWidth: 0,
      borderColor: theme.border,
      backgroundColor: theme.panel,
    },
    sheetHead: { flexDirection: "row", alignItems: "center", minHeight: 48 },
    sheetTitle: {
      flex: 1,
      fontFamily: heavy,
      fontSize: 22,
      color: theme.text,
    },
    sheetClose: {
      minWidth: 44,
      minHeight: 44,
      alignItems: "flex-end",
      justifyContent: "center",
    },
    sheetCloseText: { fontFamily: semi, fontSize: 15, color: theme.accent },
    sheetNote: {
      fontFamily: body,
      fontSize: 14,
      lineHeight: 20,
      color: theme.muted,
      marginBottom: 6,
    },
    kinds: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
    kind: {
      minHeight: 44,
      justifyContent: "center",
      paddingHorizontal: 15,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.subtle,
    },
    kindText: { fontFamily: semi, fontSize: 14, color: theme.text },
    kindOn: { backgroundColor: theme.text },
    kindTextOn: { color: theme.base },
    input: {
      minHeight: 48,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginBottom: 10,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.subtle,
      fontSize: 16,
      color: theme.text,
    },
    pair: { flexDirection: "row", gap: 10 },
    half: { flex: 1 },
    sheetBody: { flexGrow: 0 },
    inputLong: { minHeight: 96, textAlignVertical: "top" },
    send: {
      minHeight: 50,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 999,
      marginTop: 4,
      backgroundColor: theme.text,
    },
    sendText: { fontFamily: bold, fontSize: 16, color: theme.base },
    problem: {
      fontFamily: semi,
      fontSize: 14,
      color: theme.off,
      marginBottom: 6,
    },
    noNotice: { height: 0, marginTop: 0, paddingVertical: 0 },
    menuOff: { color: theme.off },
  });

const look = (id: Theme["id"]) => {
  const theme = themeNamed(id);
  return { theme, styles: makeStyles(theme) };
};
export const looks = {
  sunset: look("sunset"),
  midnight: look("midnight"),
  chai: look("chai"),
};
export const Look = createContext<ReturnType<typeof look>>(looks.sunset);

/** Telugu needs the phone's own font and taller lines, or vowel signs clip. */
export function Words({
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
  // An iPhone cuts the shadow off at the text's edge, which looks like a box.
  const room = Platform.OS === "ios" ? (style.textShadowRadius ?? 0) * 2 : 0;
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
        room > 0 && {
          padding: room,
          marginTop: Number(style.marginTop ?? 0) - room,
          marginBottom: -room,
          marginHorizontal: -room,
        },
      ]}
    >
      {text}
    </Text>
  );
}
