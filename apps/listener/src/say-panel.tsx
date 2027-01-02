import { useContext, useState } from "react";
import { TextInput, View } from "react-native";
import { Label, Look } from "./look";
import { Press } from "./press";
import { Privacy } from "./privacy";
import { kinds } from "./say";
import type { Draft, Kind } from "./say";
import { Sheet } from "./sheet";
import type { Phrase } from "./words";

const hints: Record<Kind, Phrase> = {
  Feedback: "What do you love? What should change?",
  "Topic idea": "What should our RJs talk about?",
  Problem: "What went wrong, and on which phone?",
};

/** One place for feedback, ideas for the RJs and problems. */
export function SayPanel({
  open,
  onClose,
  send,
}: {
  open: boolean;
  onClose: () => void;
  send: (draft: Omit<Draft, "song">) => Promise<void>;
}) {
  const { t } = useContext(Look);
  // Kept here, so that closing the panel by accident loses no words.
  const [draft, setDraft] = useState<Draft>({
    kind: "Feedback",
    message: "",
    name: "",
    city: "",
  });
  return (
    <Sheet title={t("Say something")} open={open} onClose={onClose}>
      <Form
        draft={draft}
        change={(part) => setDraft((now) => ({ ...now, ...part }))}
        send={send}
      />
    </Sheet>
  );
}

function Form({
  draft,
  change,
  send,
}: {
  draft: Draft;
  change: (part: Partial<Draft>) => void;
  send: (draft: Draft) => Promise<void>;
}) {
  const { theme, styles, t } = useContext(Look);
  const { kind, message, name, city } = draft;
  const [state, setState] = useState<"writing" | "sending" | "sent">("writing");
  const [problem, setProblem] = useState("");

  const press = async () => {
    if (message.trim().length < 4)
      return setProblem(t("Please write a few words first."));
    setProblem("");
    setState("sending");
    try {
      await send(draft);
      change({ message: "" });
      setState("sent");
    } catch {
      setState("writing");
      setProblem(t("It was not sent. Please leave out links and try again."));
    }
  };

  if (state === "sent")
    return (
      <Label
        style={styles.sheetNote}
        live
        text={t("Thank you! Your message reached TCafe Live.")}
      />
    );
  const field = {
    placeholderTextColor: theme.muted,
    selectionColor: theme.accent,
  };
  return (
    <>
      <View style={styles.kinds}>
        {kinds.map((choice) => (
          <Press
            key={choice}
            accessibilityRole="button"
            accessibilityState={{ selected: choice === kind }}
            onPress={() => change({ kind: choice })}
            style={[styles.kind, choice === kind && styles.kindOn]}
          >
            <Label
              style={[styles.kindText, choice === kind && styles.kindTextOn]}
              maxFontSizeMultiplier={1.4}
              text={t(choice)}
            />
          </Press>
        ))}
      </View>
      <TextInput
        {...field}
        accessibilityLabel={t("Your message")}
        style={[styles.input, styles.inputLong]}
        placeholder={t(hints[kind])}
        multiline
        maxLength={200}
        value={message}
        onChangeText={(words) => change({ message: words })}
      />
      <View style={styles.pair}>
        <TextInput
          {...field}
          style={[styles.input, styles.half]}
          placeholder={t("Name (optional)")}
          accessibilityLabel={t("Name (optional)")}
          maxLength={60}
          value={name}
          onChangeText={(words) => change({ name: words })}
        />
        <TextInput
          {...field}
          style={[styles.input, styles.half]}
          placeholder={t("City (optional)")}
          accessibilityLabel={t("City (optional)")}
          maxLength={60}
          value={city}
          onChangeText={(words) => change({ city: words })}
        />
      </View>
      {problem ? <Label style={styles.problem} text={problem} live /> : null}
      <Press
        accessibilityRole="button"
        accessibilityState={{ busy: state === "sending" }}
        disabled={state === "sending"}
        onPress={() => void press()}
        style={styles.send}
      >
        <Label
          style={styles.sendText}
          text={t(state === "sending" ? "Sending…" : "Send")}
        />
      </Press>
      <Privacy />
    </>
  );
}
