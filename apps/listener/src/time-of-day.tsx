import Svg, { Circle, Path } from "react-native-svg";
import type { Choice } from "./themes";

/** The theme's sign, drawn in the app's own lines instead of an emoji. */
const signs: Record<Choice, string> = {
  // Half day, half night.
  auto: "M12 3.5a8.5 8.5 0 0 0 0 17z",
  sunset:
    "M3 18.5h18M7 18.5a5 5 0 0 1 10 0M12 6v3.5M4.9 10.4l1.9 1.9M19.1 10.4l-1.9 1.9",
  midnight: "M20 14.3A8.2 8.2 0 1 1 9.7 4a6.6 6.6 0 0 0 10.3 10.3z",
  chai: "M12 2.8v2.2M12 19v2.2M2.8 12h2.2M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6",
};

export function TimeOfDay({ id, color }: { id: Choice; color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path
        d={signs[id]}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={id === "midnight" || id === "auto" ? color : "none"}
      />
      {id === "chai" ? <Circle cx={12} cy={12} r={3.8} fill={color} /> : null}
      {id === "auto" ? (
        <Circle
          {...{ cx: 12, cy: 12, r: 8.5, fill: "none" }}
          stroke={color}
          strokeWidth={2}
        />
      ) : null}
    </Svg>
  );
}
