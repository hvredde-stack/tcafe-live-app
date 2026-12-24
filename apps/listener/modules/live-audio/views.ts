import type { ComponentType } from "react";
import type { ColorValue, ViewProps } from "react-native";

// Android's slider is drawn in the app; see views.ios.ts for the iPhone.
export const SystemVolume: ComponentType<
  ViewProps & { fill: ColorValue; empty: ColorValue }
> = () => null;
export const SpeakerButton: ComponentType<
  ViewProps & { colors: ColorValue[] }
> = () => null;
