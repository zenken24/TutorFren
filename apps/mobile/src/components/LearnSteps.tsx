// Learn step: the idea one small step at a time (Back / Next), then the worked examples, each shown step by step.
import React, { useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { num } from "../i18n";
import { matchesAnswer } from "../lib/answerMatch";
import { LessonVisual, type Visual } from "./LessonVisual";
import { ListenButton } from "./ListenButton";
import { Btn, Card, Chip, Field, Notice, Row, T } from "./ui";

export interface LearnStep { title: string; text: string; visual?: Visual }
export interface LessonContent { intro: string; steps: LearnStep[]; examples: { problem: string; steps: LearnStep[]; answer: string }[] }

type Page = { kind: "step"; step: LearnStep; i: number } | { kind: "example"; ex: LessonContent["examples"][number]; i: number };

// A worked example the child tries first; the steps then open one at a time.
function ExampleCard({ ex, i }: { ex: LessonContent["examples"][number]; i: number }) {
  const { t } = useTranslation();
  const [guess, setGuess] = useState("");
  const [right, setRight] = useState<boolean | null>(null); // null = not tried yet
  const [shown, setShown] = useState(0);
  const tried = right !== null;
  const check = () => { setRight(matchesAnswer(guess, ex.answer)); setShown(1); };
  const all = shown >= ex.steps.length;
  return (
    <Card className="border-primary">
      <Chip tone="blue" title={t("lesson.exampleN", { n: num(i + 1) })} />
      <T variant="h">{ex.problem}</T>
      <ListenButton text={[ex.problem, ...ex.steps.slice(0, shown).map((s, k) => `${num(k + 1)}. ${s.title}. ${s.text}`), ...(all && tried ? [`${t("lesson.answer")}: ${ex.answer}`] : [])].join(". ")} />
      {!tried ? (
        <View className="gap-2">
          <T variant="small">{t("lesson.tryFirstHint")}</T>
          <Field label={t("lesson.tryFirst")} value={guess} onChangeText={setGuess} autoCapitalize="none" onSubmitEditing={() => guess.trim() && check()} />
          <Row className="gap-3">
            <Btn className="flex-1" title={t("lesson.check.btn")} disabled={!guess.trim()} onPress={check} />
            <Btn className="flex-1" kind="ghost" title={t("lesson.showHow")} onPress={() => { setRight(false); setShown(1); }} />
          </Row>
        </View>
      ) : (
        <>
          {guess.trim() ? <Notice tone={right ? "lime" : "amber"} text={t(right ? "lesson.exRight" : "lesson.exWrong")} /> : null}
          {ex.steps.slice(0, shown).map((s, k) => (
            <View key={k} className="gap-2 border-t border-surface-line pt-3">
              <T className="font-bold">{num(k + 1)}. {s.title}</T>
              <T>{s.text}</T>
              <LessonVisual v={s.visual} />
            </View>
          ))}
          {all ? <View className="bg-lime-soft rounded-card p-3"><T className="font-bold text-lime-text">{t("lesson.answer")}: {ex.answer}</T></View> : (
            <Row className="gap-3">
              <Btn className="flex-1" kind="soft" title={t("lesson.nextStep")} onPress={() => setShown(shown + 1)} />
              <Btn className="flex-1" kind="ghost" title={t("lesson.allSteps")} onPress={() => setShown(ex.steps.length)} />
            </Row>
          )}
        </>
      )}
    </Card>
  );
}

export function LearnSteps({ content, onDone, onAsk }: { content: LessonContent; onDone: () => void; onAsk?: (q: string) => void }) {
  const { t } = useTranslation();
  const pages: Page[] = [
    ...content.steps.map((step, i) => ({ kind: "step" as const, step, i })),
    ...content.examples.map((ex, i) => ({ kind: "example" as const, ex, i })),
  ];
  const [p, setP] = useState(0);
  const page = pages[p];
  const last = p === pages.length - 1;
  return (
    <View className="gap-3">
      {p === 0 && content.intro ? <T>{content.intro}</T> : null}
      <Row className="justify-center gap-1.5">
        {pages.map((x, i) => <View key={i} className={`h-2 rounded-full ${i === p ? "w-6 bg-primary" : i < p ? "w-2 bg-good" : "w-2 bg-surface-line"}`} />)}
      </Row>
      {page?.kind === "step" ? (
        <Card>
          <T variant="label">{t("lesson.stepOf", { i: num(page.i + 1), n: num(content.steps.length) })}</T>
          <T variant="h">{page.step.title}</T>
          <T>{page.step.text}</T>
          <LessonVisual v={page.step.visual} />
          <ListenButton text={`${page.step.title}. ${page.step.text}`} />
          {onAsk ? <Btn kind="ghost" title={t("lesson.explainMore")} onPress={() => onAsk(t("lesson.askMore", { title: page.step.title }))} /> : null}
        </Card>
      ) : page?.kind === "example" ? (
        <ExampleCard key={page.i} ex={page.ex} i={page.i} />
      ) : null}
      <Row className="gap-3">
        <Btn className="flex-1" kind="ghost" title={t("common.back")} disabled={p === 0} onPress={() => setP(p - 1)} />
        <Btn className="flex-1" title={last ? t("lesson.toTry") : t("common.next")} onPress={() => (last ? onDone() : setP(p + 1))} />
      </Row>
    </View>
  );
}
