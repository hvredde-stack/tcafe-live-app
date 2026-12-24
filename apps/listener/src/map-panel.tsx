import { useContext, useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { Look } from "./look";
import { columns, land, onMap, parsePlaces, rowStep } from "./map";
import type { Place } from "./map";
import { Sheet } from "./sheet";

const height = land.length * rowStep;
// One shape: a thousand separate dots would open slowly.
const r = 0.27;
const dots = land
  .flatMap((row, y) =>
    Array.from(row, (dot, x) =>
      dot === "#"
        ? `M${(x + (y % 2 ? 1 : 0.5) - r).toFixed(2)} ${((y + 0.5) * rowStep).toFixed(2)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
        : "",
    ),
  )
  .join("");

/** The cities where somebody listened in the last day. */
export function MapPanel({
  open,
  onClose,
  count,
  fetchPlaces,
}: {
  open: boolean;
  onClose: () => void;
  count: string;
  fetchPlaces: () => Promise<unknown>;
}) {
  return (
    <Sheet title="Who’s listening" open={open} onClose={onClose}>
      <Places count={count} fetchPlaces={fetchPlaces} />
    </Sheet>
  );
}

function Places({
  count,
  fetchPlaces,
}: {
  count: string;
  fetchPlaces: () => Promise<unknown>;
}) {
  const { theme, styles } = useContext(Look);
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let here = true;
    fetchPlaces()
      .then(parsePlaces)
      .then(
        (found) => here && setPlaces(found),
        () => here && setFailed(true),
      );
    return () => {
      here = false;
    };
  }, [fetchPlaces]);

  const names = places?.map(({ name }) => name) ?? [];
  const said = failed
    ? "The map could not be loaded. Please try again later."
    : !places
      ? " "
      : names.length
        ? names.join("  ·  ")
        : "Be the first on the map today. Press play and you light it up.";
  return (
    <>
      {count ? <Text style={styles.crowd}>{count}</Text> : null}
      <View
        style={styles.map}
        accessible
        accessibilityLabel={`Map of listeners. ${said}`}
      >
        <Svg width="100%" height="100%" viewBox={`0 0 ${columns} ${height}`}>
          <Path d={dots} fill={theme.empty} />
          {places?.map((place) => {
            const at = onMap(place);
            if (!at) return null;
            const size = 0.7 + place.share * 0.6;
            return [3, 1.9, 1].map((ring) => (
              <Circle
                key={`${place.name} ${ring}`}
                cx={at.x}
                cy={at.y}
                r={size * ring}
                fill={theme.accent}
                opacity={ring === 1 ? 1 : 0.2}
              />
            ));
          })}
        </Svg>
        {!places && !failed ? (
          <ActivityIndicator style={styles.mapWait} color={theme.accent} />
        ) : null}
      </View>
      <Text style={styles.cities} accessibilityLiveRegion="polite">
        {said}
      </Text>
      <Text style={styles.small}>
        Places are rough and from the last 24 hours. The app never asks for your
        location.
      </Text>
    </>
  );
}
