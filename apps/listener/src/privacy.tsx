import { useContext } from "react";
import { Linking, Pressable } from "react-native";
import { Label, Look } from "./look";
import { website } from "./story-card";

/** Where the app takes something from the listener, it says what happens. */
export function Privacy() {
  const { styles, t } = useContext(Look);
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() =>
        void Linking.openURL(`https://${website}/privacy`).catch(() => {})
      }
      style={styles.second}
    >
      <Label style={styles.small} text={t("Privacy policy")} />
    </Pressable>
  );
}
