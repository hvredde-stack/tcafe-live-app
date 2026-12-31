import { useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Label, Look, SHEET_TUCK } from "./look";
import { useMotion } from "./motion";

/** Further down than any panel is tall: out of sight until it is measured. */
const AWAY = 3000;

/**
 * A panel that slides up from the bottom. Everything extra opens in one. It
 * closes with Done, with a tap beside it, or when its top is pulled down.
 */
export function Sheet({
  title,
  open,
  onClose,
  children,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const { styles, t } = useContext(Look);
  const insets = useSafeAreaInsets();
  const { shown, veil, slide, pull, measured } = useSlide(open, onClose);
  return (
    <Modal
      visible={shown}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <Animated.View style={[styles.veil, veil]} />
      <KeyboardAvoidingView style={styles.sheetSpace} behavior="padding">
        <Pressable
          style={styles.sheetSpace}
          accessibilityLabel={t("Close")}
          onPress={onClose}
        />
        <Animated.View
          style={[styles.sheet, slide]}
          onLayout={({ nativeEvent }) => measured(nativeEvent.layout.height)}
          accessibilityViewIsModal
        >
          <View {...pull}>
            <View style={styles.grip} />
            <View style={styles.sheetHead}>
              <Label
                accessibilityRole="header"
                style={styles.sheetTitle}
                text={title}
              />
              <Pressable
                accessibilityRole="button"
                onPress={onClose}
                style={styles.sheetClose}
              >
                <Label style={styles.sheetCloseText} text={t("Done")} />
              </Pressable>
            </View>
          </View>
          <ScrollView
            style={styles.sheetBody}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingBottom: insets.bottom + 20 + SHEET_TUCK,
            }}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Where the panel is: up, on its way, or under the finger. */
function useSlide(open: boolean, onClose: () => void) {
  const motion = useMotion();
  // It stays on the screen until it has slid away.
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  const [down] = useState(() => new Animated.Value(AWAY));
  const [tall, setTall] = useState(0);
  const height = useRef(0);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  const move = (toValue: number, done?: () => void) => {
    if (!motion) {
      down.setValue(toValue);
      return done?.();
    }
    Animated.timing(down, {
      toValue,
      duration: toValue ? 220 : 320,
      easing: toValue ? Easing.in(Easing.quad) : Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => finished && done?.());
  };

  useEffect(() => {
    if (!shown) return;
    const gone = () => {
      height.current = 0;
      down.setValue(AWAY);
      setShown(false);
    };
    if (open) {
      if (height.current) move(0);
    } else if (height.current) move(height.current, gone);
    else gone();
    // Only opening and closing move it; a new song must not.
  }, [open]);

  const measured = (now: number) => {
    const first = !height.current;
    height.current = now;
    setTall(now);
    if (!first || !open) return;
    down.setValue(now);
    move(0);
  };

  const [pan] = useState(() =>
    PanResponder.create({
      // From the first touch: Modal itself takes any touch that is left over.
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, { dx, dy }) =>
        dy > 4 && dy > Math.abs(dx),
      onPanResponderMove: (_, { dy }) => down.setValue(Math.max(0, dy)),
      onPanResponderRelease: (_, { dy, vy }) => {
        if (dy > height.current / 3 || vy > 0.8) return close.current();
        Animated.spring(down, {
          ...{ toValue: 0, bounciness: 4, useNativeDriver: true },
        }).start();
      },
      onPanResponderTerminate: () => down.setValue(0),
    }),
  );

  const range = Math.max(1, tall);
  return {
    shown,
    measured,
    pull: pan.panHandlers,
    slide: { transform: [{ translateY: down }] },
    veil: {
      opacity: down.interpolate({
        ...{ inputRange: [0, range], outputRange: [1, 0] },
        extrapolate: "clamp",
      }),
    },
  };
}
