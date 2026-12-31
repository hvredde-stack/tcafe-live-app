import { useContext, useState } from "react";
import { Image, Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import logo from "../assets/logo.png";
import { Label, Look } from "./look";
import { Press } from "./press";
import { themes } from "./themes";
import type { Choice } from "./themes";
import { TimeOfDay } from "./time-of-day";

/** The station's name, the language and the colours. */
export function Header({
  choice,
  onChoice,
  onLanguage,
}: {
  choice: Choice;
  onChoice: (choice: Choice) => void;
  onLanguage: () => void;
}) {
  const { theme, styles, language, t } = useContext(Look);
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const top = insets.top + 12;
  return (
    <View style={[styles.header, { paddingTop: top }]}>
      <Image source={logo} style={styles.logo} accessible={false} />
      <View style={styles.brandCopy}>
        <Text
          style={styles.brand}
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
        >
          TCafe Live
        </Text>
        <Text style={styles.brandSmall} maxFontSizeMultiplier={1.3}>
          TELUGU RADIO
        </Text>
      </View>
      <Press
        accessibilityRole="button"
        accessibilityLabel={language === "te" ? "Change to English" : "తెలుగు"}
        onPress={onLanguage}
        style={styles.themeButton}
        held={styles.pressed}
      >
        <Label
          text={language === "te" ? "EN" : "తె"}
          style={styles.themeText}
          maxFontSizeMultiplier={1.3}
        />
      </Press>
      <Press
        accessibilityRole="button"
        accessibilityLabel={`${t("Look")}: ${t(choice === "auto" ? "Auto" : theme.label)}`}
        onPress={() => setOpen(true)}
        style={styles.themeButton}
        held={styles.pressed}
      >
        <TimeOfDay id={theme.id} color={theme.accent} />
        {choice === "auto" ? (
          <Label
            text={t("Auto")}
            style={styles.themeText}
            maxFontSizeMultiplier={1.3}
          />
        ) : null}
      </Press>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          style={styles.sheetSpace}
          accessibilityLabel={t("Close")}
          onPress={() => setOpen(false)}
        />
        <View style={[styles.menu, { top: top + 52 }]} accessibilityViewIsModal>
          {(["auto", ...themes.map(({ id }) => id)] as Choice[]).map((id) => (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityState={{ checked: id === choice }}
              onPress={() => {
                onChoice(id);
                setOpen(false);
              }}
              style={[styles.menuRow, id === choice && styles.menuRowOn]}
            >
              <TimeOfDay id={id} color={theme.accent} />
              <View style={styles.menuWords}>
                <Label
                  text={t(
                    themes.find((theme) => theme.id === id)?.label ?? "Auto",
                  )}
                  style={styles.menuText}
                />
                {id === "auto" ? (
                  <Label
                    text={t("Like the sky outside")}
                    style={styles.menuNote}
                  />
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      </Modal>
    </View>
  );
}
