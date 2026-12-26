// "Listen" button: reads the text on the screen aloud with the phone's voice; tap again to stop.
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { currentLang } from "../i18n";
import { hasVoice, speak, stopSpeaking } from "../lib/speech";
import { Btn, Notice } from "./ui";

export function ListenButton({ text }: { text: string }) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState<string | null>(null); // the text being read (a new text means nothing is playing)
  const on = playing === text;
  const [missing, setMissing] = useState(false);
  useEffect(() => () => { stopSpeaking(); }, [text]); // leaving the screen, or new text, stops the voice
  const press = async () => {
    if (on) { stopSpeaking(); setPlaying(null); return; }
    const lang = currentLang();
    setMissing(!(await hasVoice(lang)));
    setPlaying(text);
    speak(text, lang, () => setPlaying((p) => (p === text ? null : p)));
  };
  return (
    <>
      <Btn kind="soft" icon={on ? "stop" : "volume"} title={t(on ? "listen.stop" : "listen.play")} onPress={press} />
      {missing ? <Notice tone="blue" text={t("listen.noVoice")} /> : null}
    </>
  );
}
