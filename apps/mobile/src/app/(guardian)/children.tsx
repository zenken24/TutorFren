// Children: profile rows only (nickname, class, phone type, status) - no learning data here.
import React, { useState } from "react";
import { View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { type GChild, useChildren, usePrimaryChildIds } from "../../lib/guardian";
import { callFn } from "../../lib/supabase";
import { gradeLabel, SUPPORTED_GRADES } from "../../lib/textbook";
import { useGuardian, useSession } from "../../lib/session";
import { useStepUp } from "../../components/GuardianGate";
import { currentLang } from "../../i18n";
import { GHeader } from "../../components/GuardianMenu";
import { OpenChild } from "../../components/OpenChild";
import { Btn, Card, Chip, errorKey, Loading, Notice, Row, Screen, Status, T } from "../../components/ui";

// Guardian edits a child's class: server-checked (primary guardian + sign-in within 5 minutes).
function ChangeClass({ child }: { child: GChild }) {
  const { t } = useTranslation();
  const { client } = useGuardian();
  const qc = useQueryClient();
  const guarded = useStepUp();
  const primary = usePrimaryChildIds();
  const [open, setOpen] = useState(false);
  const [grade, setGrade] = useState(child.grade);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!primary.data?.has(child.id)) return null;
  const lang = currentLang();
  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      await guarded(() => callFn(client, "student-update-grade", { student_id: child.id, grade }));
      await Promise.all([qc.invalidateQueries({ queryKey: ["g-children"] }), qc.invalidateQueries({ queryKey: ["g-summary"] }), qc.invalidateQueries({ queryKey: ["grade", child.id] })]);
      setOpen(false); setMsg(t("class.saved"));
    } catch (e) { if ((e as { code?: string }).code !== "reauth_required") setMsg(t(errorKey(e))); }
    setBusy(false);
  };
  return (
    <View className="gap-2">
      {msg ? <Notice text={msg} /> : null}
      {!open ? <Btn kind="ghost" title={t("class.change")} onPress={() => { setGrade(child.grade); setOpen(true); }} /> : (
        <View className="gap-2">
          <View className="flex-row flex-wrap gap-2">
            {SUPPORTED_GRADES.map((g) => <Chip key={g} tone={grade === g ? "teal" : "plain"} title={gradeLabel(g, lang)} onPress={() => setGrade(g)} />)}
          </View>
          <T variant="small">{t("class.changeHelp", { name: child.nickname, cls: gradeLabel(grade, lang) })}</T>
          <Btn title={t("class.save")} onPress={save} loading={busy} disabled={grade === child.grade} />
          <Btn kind="ghost" title={t("common.cancel")} onPress={() => setOpen(false)} />
        </View>
      )}
    </View>
  );
}

export default function Children() {
  const { t } = useTranslation();
  const s = useSession();
  const kids = useChildren();
  return (
    <Screen>
      <GHeader title={t("menu.children")} />
      {kids.isLoading ? <Loading /> : (kids.data ?? []).length === 0 ? <T variant="small">{t("g.none")}</T> : kids.data!.map((c) => (
        <Card key={c.id} label={c.nickname} onPress={() => c.status === "active"
          ? router.navigate({ pathname: "/(guardian)", params: { child: c.id } })
          : router.push({ pathname: "/(guardian)/consent", params: { id: c.id, name: c.nickname, mode: c.device_mode } })}>
          <Row className="justify-between">
            <View className="flex-1">
              <T variant="h">{c.nickname}</T>
              <T variant="small">{gradeLabel(c.grade, currentLang())} · {t(c.device_mode === "shared" ? "child.thisPhone" : "child.ownPhone")}</T>
              {s.children.some((x) => x.id === c.id) ? <Status tone="ok" text={t("child.enrolled")} /> : null}
            </View>
            <Chip tone={c.status === "active" ? "teal" : "amber"} title={t(c.status === "active" ? "g.active" : "g.pending")} />
          </Row>
          <T variant="small">{t(c.status === "active" ? "children.tapActive" : "children.tapPending")}</T>
          <OpenChild child={c} />
          <ChangeClass child={c} />
        </Card>
      ))}
      <Btn icon="plus" title={t("g.add")} onPress={() => router.push("/(guardian)/add-child")} />
    </Screen>
  );
}
