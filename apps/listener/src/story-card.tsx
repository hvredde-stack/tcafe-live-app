import { useContext } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import singingChai from "../assets/singing-chai.webp";
import { facesOf } from "./faces";
import { body, bold, heavy, Label, Look, semi, Words } from "./look";
import { Sky } from "./sky";

export interface Song {
  title: string;
  artist: string;
  show: string;
  host: string;
}

export const website = "www.tcafelive.com";

const RAYS = 14;
/** One ray of light from (100, 100), long enough to leave the picture. */
const RAY = "M100 100 L62 -320 L138 -320 Z";

/**
 * The picture for a story, 9 by 16. Instagram and WhatsApp put their own
 * buttons over the top and bottom, so words stay out of the outer eighth.
 */
export function StoryCard({ song, width }: { song: Song; width: number }) {
  const { theme, t } = useContext(Look);
  // Drawn as if 270 wide, so that it looks the same on every phone.
  const u = width / 270;
  const faces = facesOf(song.host);
  const words = { color: theme.text, textAlign: "center" } as const;
  return (
    <View
      style={{
        ...{ width, height: (width * 16) / 9, overflow: "hidden" },
        ...{ backgroundColor: theme.base, alignItems: "center" },
      }}
    >
      <Sky />
      <Svg
        style={StyleSheet.absoluteFill}
        width={width}
        height={(width * 16) / 9}
        viewBox="0 0 270 480"
      >
        <G fill={theme.accent} opacity={0.13} x={35} y={82}>
          {Array.from({ length: RAYS }, (_, index) => (
            <Path
              key={index}
              d={RAY}
              rotation={(index * 360) / RAYS}
              origin="100, 100"
            />
          ))}
        </G>
      </Svg>
      <Text
        allowFontScaling={false}
        style={{
          ...{ ...words, fontFamily: heavy },
          ...{ fontSize: 27 * u, lineHeight: 33 * u, marginTop: 44 * u },
        }}
      >
        TCafe Live
      </Text>
      <Text
        allowFontScaling={false}
        style={{
          ...{ color: theme.accent, fontFamily: bold },
          ...{ fontSize: 9 * u, letterSpacing: 2.4 * u },
        }}
      >
        TELUGU RADIO
      </Text>
      <Image
        source={singingChai}
        resizeMode="contain"
        style={{ width: 178 * u, height: 174 * u, marginTop: 4 * u }}
      />
      <View
        style={{
          ...{ width: 234 * u, marginTop: 3 * u, borderRadius: 20 * u },
          ...{ paddingVertical: 13 * u, paddingHorizontal: 14 * u },
          ...{
            backgroundColor: theme.light ? "#ffffff" : "rgba(0,0,0,0.42)",
            alignItems: "center",
          },
        }}
      >
        <Label
          allowFontScaling={false}
          text={t("I’m listening to").toUpperCase()}
          style={{
            ...{ color: theme.accent, fontFamily: bold },
            ...{ fontSize: 8.5 * u, letterSpacing: 1.6 * u },
          }}
        />
        <Words
          fixed
          text={song.title}
          lines={2}
          style={{
            ...{ ...words, fontFamily: heavy, marginTop: 3 * u },
            ...{ fontSize: 21 * u, lineHeight: 25 * u },
          }}
        />
        {song.artist ? (
          <Words
            fixed
            text={song.artist}
            style={{
              ...{ ...words, color: theme.soft, fontFamily: body },
              ...{ fontSize: 11.5 * u, marginTop: 1 * u },
            }}
          />
        ) : null}
        <View
          style={{
            ...{ flexDirection: "row", alignItems: "center", gap: 5 * u },
            ...{ marginTop: 9 * u, maxWidth: "100%" },
          }}
        >
          {faces.map(({ name, picture }) => (
            <Image
              key={name}
              source={picture}
              style={{
                ...{ width: 28 * u, height: 28 * u, borderRadius: 14 * u },
                ...{ borderWidth: 1.5 * u, borderColor: theme.accent },
              }}
            />
          ))}
          <View style={{ flexShrink: 1, marginLeft: 3 * u }}>
            {[song.show, song.host].filter(Boolean).map((text, index) => (
              <Words
                key={index}
                fixed
                text={text}
                style={{
                  color: index ? theme.soft : theme.text,
                  fontFamily: index ? body : semi,
                  fontSize: 10.5 * u,
                  textAlign: faces.length ? "left" : "center",
                }}
              />
            ))}
          </View>
        </View>
      </View>
      <Text
        allowFontScaling={false}
        style={{
          ...{ ...words, fontFamily: bold },
          ...{ fontSize: 12.5 * u, marginTop: 9 * u },
        }}
      >
        {website}
      </Text>
    </View>
  );
}
