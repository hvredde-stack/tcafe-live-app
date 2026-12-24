import { useContext, useRef, useState } from "react";
import {
  Image,
  Pressable,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import type { ImageSourcePropType } from "react-native";
import { shareAsync } from "expo-sharing";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { captureRef } from "react-native-view-shot";
import logo from "../assets/logo.png";
import { facesOf } from "./faces";
import { Look, Words } from "./look";
import { Sheet } from "./sheet";

export interface Song {
  title: string;
  artist: string;
  show: string;
  host: string;
}

const website = "www.tcafelive.com";

/** A picture made for Instagram and WhatsApp stories, and a plain link. */
export function SharePanel({
  open,
  onClose,
  song,
  photo,
}: {
  open: boolean;
  onClose: () => void;
  song: Song;
  photo: ImageSourcePropType;
}) {
  return (
    <Sheet title="Share" open={open} onClose={onClose}>
      <Card song={song} photo={photo} />
    </Sheet>
  );
}

function Card({ song, photo }: { song: Song; photo: ImageSourcePropType }) {
  const { theme, styles } = useContext(Look);
  const { height } = useWindowDimensions();
  // Stories are 9 by 16.
  const width = Math.min(260, (height * 0.5 * 9) / 16);
  const card = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  // The song may change while the panel is open; the card stays what it was.
  const [{ title, artist, show, host }] = useState(song);
  const faces = facesOf(host);
  const size = faces.length > 1 ? width * 0.36 : width * 0.46;

  const story = async () => {
    setBusy(true);
    setProblem("");
    try {
      const picture = await captureRef(card, {
        ...{ format: "png", width: 1080, height: 1920 },
      });
      await shareAsync(picture, { mimeType: "image/png", UTI: "public.png" });
    } catch {
      setProblem("The picture could not be made. You can share the link.");
    }
    setBusy(false);
  };

  return (
    <>
      <View
        ref={card}
        collapsable={false}
        style={[styles.card, { width, height: (width * 16) / 9 }]}
      >
        <Image source={photo} style={styles.backdrop} resizeMode="cover" />
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <LinearGradient id="card" x1="0" y1="0" x2="0" y2="1">
              <Stop offset={0} stopColor={theme.base} stopOpacity={0.6} />
              <Stop offset={0.3} stopColor={theme.base} stopOpacity={0.15} />
              <Stop offset={0.65} stopColor={theme.base} stopOpacity={0.85} />
              <Stop offset={1} stopColor={theme.base} stopOpacity={0.97} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#card)" />
        </Svg>
        <View style={styles.cardWords}>
          <View style={styles.cardBrand}>
            <Image source={logo} style={styles.cardLogo} />
            <Text style={styles.cardName} allowFontScaling={false}>
              TCafe Live
            </Text>
          </View>
          <View style={styles.cardSong}>
            <View style={styles.cardFaces}>
              {faces.map(({ name, picture }, index) => (
                <Image
                  key={name}
                  source={picture}
                  style={[
                    styles.cardFace,
                    { width: size, height: size, borderRadius: size / 2 },
                    index > 0 && { marginLeft: -size * 0.2 },
                  ]}
                />
              ))}
            </View>
            <Text style={styles.cardNow} allowFontScaling={false}>
              I’M LISTENING TO
            </Text>
            <Words text={title} lines={2} style={styles.cardTitle} />
            {artist ? (
              <Words text={artist} lines={1} style={styles.cardArtist} />
            ) : null}
            <Words
              text={[show, host].filter(Boolean).join("\n")}
              lines={2}
              style={styles.cardShow}
            />
          </View>
          <Text style={styles.cardSite} allowFontScaling={false}>
            {website}
          </Text>
        </View>
      </View>
      {problem ? (
        <Text style={styles.problem} accessibilityLiveRegion="polite">
          {problem}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy }}
        disabled={busy}
        onPress={() => void story()}
        style={({ pressed }) => [styles.send, pressed && styles.playPressed]}
      >
        <Text style={styles.sendText}>
          {busy ? "Making your picture…" : "Share to your story"}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          void Share.share({
            message: `Listening to ${title} on TCafe Live Telugu Radio! https://${website}`,
          }).catch(() => {})
        }
        style={styles.second}
      >
        <Text style={styles.sheetCloseText}>Send a link instead</Text>
      </Pressable>
    </>
  );
}
