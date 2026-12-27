import { useContext, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Look } from "./look";
import { Privacy } from "./privacy";
import { kinds } from "./say";
import type { Draft, Kind } from "./say";
import { Sheet } from "./sheet";

const hints: Record<Kind, string> = {
  "Song request": "Which song would you like?",
  Dedication: "Which song, for whom, and why?",
  Feedback: "What do you love? What should change?",
};

/** One place for requests, dedications and feedback. */
export function SayPanel({
  open,
  onClose,
  send,
}: {
  open: boolean;
  onClose: () => void;
  /** Resolves to true when the phone will tell the listener what happens. */
  send: (draft: Omit<Draft, "song">) => Promise<boolean>;
}) {
  return (
    <Sheet title="Say something" open={open} onClose={onClose}>
      <Form send={send} />
    </Sheet>
  );
}

function Form({ send }: { send: (draft: Draft) => Promise<boolean> }) {
  const { theme, styles } = useContext(Look);
  const [kind, setKind] = useState<Kind>("Song request");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState<"writing" | "sending" | "sent">("writing");
  const [follows, setFollows] = useState(false);
  const [problem, setProblem] = useState("");

  const press = async () => {
    if (message.trim().length < 4)
      return setProblem("Please write a few words first.");
    setProblem("");
    setState("sending");
    try {
      setFollows(await send({ kind, message, name, city }));
      setState("sent");
    } catch {
      setState("writing");
      setProblem("It was not sent. Please leave out links and try again.");
    }
  };

  if (state === "sent")
    return (
      <Text style={styles.sheetNote} accessibilityLiveRegion="polite">
        Thank you! Your message reached TCafe Live.
        {follows
          ? " If it is picked, your phone tells you while the radio is playing."
          : ""}
      </Text>
    );
  const field = {
    placeholderTextColor: theme.muted,
    selectionColor: theme.accent,
  };
  return (
    <>
      <View style={styles.kinds}>
        {kinds.map((choice) => (
          <Pressable
            key={choice}
            accessibilityRole="button"
            accessibilityState={{ selected: choice === kind }}
            onPress={() => setKind(choice)}
            style={[styles.kind, choice === kind && styles.kindOn]}
          >
            <Text
              style={[styles.kindText, choice === kind && styles.kindTextOn]}
              maxFontSizeMultiplier={1.4}
            >
              {choice}
            </Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        {...field}
        accessibilityLabel="Your message"
        style={[styles.input, styles.inputLong]}
        placeholder={hints[kind]}
        multiline
        maxLength={200}
        value={message}
        onChangeText={setMessage}
      />
      <View style={styles.pair}>
        <TextInput
          {...field}
          accessibilityLabel="Your name, optional"
          style={[styles.input, styles.half]}
          placeholder="Name (optional)"
          maxLength={60}
          value={name}
          onChangeText={setName}
        />
        <TextInput
          {...field}
          accessibilityLabel="Your city, optional"
          style={[styles.input, styles.half]}
          placeholder="City (optional)"
          maxLength={60}
          value={city}
          onChangeText={setCity}
        />
      </View>
      {problem ? (
        <Text style={styles.problem} accessibilityLiveRegion="polite">
          {problem}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy: state === "sending" }}
        disabled={state === "sending"}
        onPress={() => void press()}
        style={({ pressed }) => [styles.send, pressed && styles.playPressed]}
      >
        <Text style={styles.sendText}>
          {state === "sending" ? "Sending…" : "Send"}
        </Text>
      </Pressable>
      <Privacy />
    </>
  );
}
