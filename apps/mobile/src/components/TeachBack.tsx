// Teach it back (optional, after the lesson): the child explains the idea in their own words and the server judges the
// meaning against the concept rubric. Typing, or the keyboard's own microphone (no audio ever reaches TutorFren).
import React, { useRef, useState } from "react";
import type { TextInput as RNTextInput } from "react-native";
import { TextInput } from "./AppText";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { callFn } from "../lib/supabase";
import { useStudent } from "../lib/session";
import { currentLang } from "../i18n";
import { KeyboardVoice } from "./VoiceButton";
import { Btn, Card, errorKey, Notice, T } from "./ui";

type Reply = { verdict: string; feedback_for_child: string; follow_up_question?: string | null };
export function TeachBack({ conceptId }: { conceptId: string }) {
  const { t } = useTranslation();
  const { client } = useStudent();
  const qc = useQueryClient();
  const input = useRef<React.ComponentRef<typeof RNTextInput>>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<Reply | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const send = async () => {
    setBusy(true); setErr(null);
    try {
      setReply(await callFn<Reply>(client, "explanation-check", { concept_id: conceptId, text, language: currentLang(), ...(reply?.follow_up_question ? { is_follow_up: true } : {}) }));
      qc.invalidateQueries({ queryKey: ["mastery"] });
      setText("");
    } catch (e) { setErr(t(errorKey(e))); }
    setBusy(false);
  };
  const good = reply?.verdict === "correct_full" || reply?.verdict === "correct_simple";
  return (
    <Card>
      <T variant="h">{t("lesson.teach")}</T>
      <T variant="small">{reply?.follow_up_question ?? t("lesson.teachPrompt")}</T>
      <TextInput ref={input} value={text} onChangeText={setText} multiline placeholder={t("lesson.teachPlaceholder")} placeholderTextColor="#8FA6AD" accessibilityLabel={t("lesson.teach")}
        className="min-h-[96px] bg-surface border border-surface-line rounded-card px-4 py-3 text-base font-sans text-ink" textAlignVertical="top" />
      <KeyboardVoice focusInput={() => input.current?.focus()} />
      <Btn title={t("common.send")} onPress={send} loading={busy} disabled={!text.trim()} />
      {err ? <Notice text={err} /> : null}
      {reply ? <Notice tone={good ? "lime" : "blue"} text={reply.feedback_for_child} /> : null}
    </Card>
  );
}
