import { requireNativeView } from "expo";
import type { ColorValue, ViewProps } from "react-native";

/** Apple's volume slider, the only one that may move an iPhone's volume. */
export const SystemVolume = requireNativeView<
  ViewProps & { fill: ColorValue; empty: ColorValue }
>("LiveAudio", "SystemVolume");

/** Apple's button for AirPlay and Bluetooth: its colour, then while in use. */
export const SpeakerButton = requireNativeView<
  ViewProps & { colors: ColorValue[] }
>("LiveAudio", "SpeakerButton");
