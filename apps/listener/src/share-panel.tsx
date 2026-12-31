import { useContext, useRef, useState } from "react";
import { Share, useWindowDimensions, View } from "react-native";
import { shareAsync } from "expo-sharing";
import { captureRef } from "react-native-view-shot";
import { Label, Look } from "./look";
import { Press } from "./press";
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
  const { t } = useContext(Look);
  return (
    <Sheet title={t("Share")} open={open} onClose={onClose}>
      <Card song={song} onShared={onShared} />
    </Sheet>
  );
}

function Card({ song, onShared }: { song: Song; onShared: () => void }) {
  const { styles, t } = useContext(Look);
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
      setProblem(t("The picture could not be made. You can share the link."));
    }
    setBusy(false);
  };

  return (
    <>
      <View ref={card} collapsable={false} style={styles.story}>
        <StoryCard song={shown} width={width} />
      </View>
      {problem ? <Label style={styles.problem} text={problem} live /> : null}
      <Press
        accessibilityRole="button"
        accessibilityState={{ busy }}
        disabled={busy}
        onPress={() => void story()}
        style={styles.send}
      >
        <Label
          style={styles.sendText}
          text={t(busy ? "Making your picture…" : "Share to your story")}
        />
      </Press>
      <Press
        accessibilityRole="button"
        onPress={() =>
          void Share.share({
            message: t(
              "Listening to {title} on TCafe Live Telugu Radio! {link}",
              { title: shown.title, link: `https://${website}` },
            ),
          }).then(
            ({ action }) => action === Share.sharedAction && onShared(),
            () => {},
          )
        }
        style={styles.second}
      >
        <Label style={styles.sheetCloseText} text={t("Send a link instead")} />
      </Press>
    </>
  );
}
