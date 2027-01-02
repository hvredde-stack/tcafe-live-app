import { useContext, useState } from "react";
import { Image, Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import logo from "../assets/logo.png";
import { Label, Look } from "./look";
import { Press } from "./press";
import { themes } from "./themes";
import type { Choice } from "./themes";
import { TimeOfDay } from "./time-of-day";

/** The station's name, the notifications, the language and the colours. */
export function Header({
  choice,
  onChoice,
  onLanguage,
  told,
  onBell,
}: {
  choice: Choice;
  onChoice: (choice: Choice) => void;
  onLanguage: () => void;
  /** The phone tells about something the listener chose. */
  told: boolean;
  onBell: () => void;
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
        accessibilityLabel={t("Notifications")}
        onPress={onBell}
        style={[styles.themeButton, styles.bell]}
        held={styles.pressed}
      >
        <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
          <Path
            d="M18 9a6 6 0 1 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9ZM10 20a2.3 2.3 0 0 0 4 0"
            stroke={told ? theme.accent : theme.text}
            fill={told ? theme.accent : "none"}
            strokeWidth={1.9}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Press>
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
