import { useContext, useRef, useState } from "react";
import {
  Pressable,
  Share,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { shareAsync } from "expo-sharing";
import { captureRef } from "react-native-view-shot";
import { Look } from "./look";
import { Sheet } from "./sheet";
import { StoryCard, website } from "./story-card";
import type { Song } from "./story-card";

/** A picture made for Instagram and WhatsApp stories, and a plain link. */
export function SharePanel({
  open,
  onClose,
  onShared,
  song,
}: {
  open: boolean;
  onShared: () => void;
  onClose: () => void;
  song: Song;
}) {
  return (
    <Sheet title="Share" open={open} onClose={onClose}>
      <Card song={song} onShared={onShared} />
    </Sheet>
  );
}

function Card({ song, onShared }: { song: Song; onShared: () => void }) {
  const { styles } = useContext(Look);
  const { height } = useWindowDimensions();
  // Stories are 9 by 16.
  const width = Math.min(260, (height * 0.5 * 9) / 16);
  const card = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  // The song may change while the panel is open; the card stays what it was.
  const [shown] = useState(song);

  const story = async () => {
    setBusy(true);
    setProblem("");
    try {
      const picture = await captureRef(card, {
        ...{ format: "png", width: 1080, height: 1920 },
      });
      await shareAsync(picture, { mimeType: "image/png", UTI: "public.png" });
      onShared();
    } catch {
      setProblem("The picture could not be made. You can share the link.");
    }
    setBusy(false);
  };

  return (
    <>
      <View ref={card} collapsable={false} style={styles.story}>
        <StoryCard song={shown} width={width} />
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
            message: `Listening to ${shown.title} on TCafe Live Telugu Radio! https://${website}`,
          }).then(
            ({ action }) => action === Share.sharedAction && onShared(),
            () => {},
          )
        }
        style={styles.second}
      >
        <Text style={styles.sheetCloseText}>Send a link instead</Text>
      </Pressable>
    </>
  );
}
