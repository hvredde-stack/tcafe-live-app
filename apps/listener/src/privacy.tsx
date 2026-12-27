import { useContext } from "react";
import { Linking, Pressable, Text } from "react-native";
import { Look } from "./look";
import { website } from "./story-card";

/** Where the app takes something from the listener, it says what happens. */
export function Privacy() {
  const { styles } = useContext(Look);
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() =>
        void Linking.openURL(`https://${website}/privacy`).catch(() => {})
      }
      style={styles.second}
    >
      <Text style={styles.small}>Privacy policy</Text>
    </Pressable>
  );
}
