import { useContext, useId } from "react";
import { StyleSheet } from "react-native";
import Svg, {
  Defs,
  Ellipse,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { Look } from "./look";

/** The theme's plain colours, with a soft light where Singing chai stands. */
export function Sky() {
  const { theme } = useContext(Look);
  const id = useId();
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
      <Defs>
        <LinearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
          {theme.sky.map((color, index) => (
            <Stop key={color} offset={index / 2} stopColor={color} />
          ))}
        </LinearGradient>
        <RadialGradient id={`glow${id}`}>
          <Stop offset={0} stopColor={theme.glow} stopOpacity={0.8} />
          <Stop offset={0.5} stopColor={theme.glow} stopOpacity={0.32} />
          <Stop offset={1} stopColor={theme.glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#sky${id})`} />
      <Ellipse cx="50%" cy="30%" rx="78%" ry="38%" fill={`url(#glow${id})`} />
    </Svg>
  );
}
