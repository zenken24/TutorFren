// Simple pictures for the Learn step: counters (groups of dots joined by + − × ÷), equations, fraction bars and
// vertical sums. Kept deliberately plain so a 10-year-old can follow one idea at a time.
import React from "react";
import { View } from "react-native";
import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Rect, Text as SvgText } from "react-native-svg";
import { useTranslation } from "react-i18next";
import { num } from "../i18n";
import { Text } from "./AppText";

export const ITEMS = ["ball", "mango", "apple", "banana", "star", "flower", "coin", "pencil", "balloon", "candy"] as const;
export type ItemName = (typeof ITEMS)[number];
export interface Visual { type: "counters" | "equation" | "fraction" | "pie" | "numberline" | "place" | "column" | "none"; item?: ItemName; crossed?: number; start?: number; jumps?: number[]; value?: number; groups?: number[]; op?: string; result?: string; numerator?: number; denominator?: number; lines?: string[] }
const GROUP_COLORS = ["#035B7B", "#167B7B", "#FFAA00", "#B0D80B"];

// One small picture of a real thing (24x24), so counting is about mangoes and balls, not abstract dots.
function Thing({ item, size = 32 }: { item: ItemName; size?: number }) {
  const art = {
    ball: <><Circle cx={12} cy={12} r={10} fill="#2F80ED" /><Path d="M2.5 13 Q12 18 21.5 13" stroke="#fff" strokeWidth={2} fill="none" /><Path d="M12 2 Q8 12 12 22" stroke="#fff" strokeWidth={1.4} fill="none" opacity={0.6} /><Circle cx={8} cy={7} r={2} fill="#fff" opacity={0.5} /></>,
    mango: <><Ellipse cx={12} cy={14} rx={8} ry={7} fill="#FFB020" transform="rotate(-20 12 14)" /><Ellipse cx={9.5} cy={12} rx={2.5} ry={1.6} fill="#FFD36B" transform="rotate(-20 9.5 12)" /><Path d="M13 7 Q17 2 21 5 Q17 8 13 7Z" fill="#3E9B3E" /></>,
    apple: <><Path d="M12 7 C7 3 2 8 4 14 C6 21 10 22 12 20 C14 22 18 21 20 14 C22 8 17 3 12 7Z" fill="#E5383B" /><Path d="M12 7 Q12 3 14 2" stroke="#6B3E1B" strokeWidth={1.6} fill="none" /><Path d="M14 4 Q18 2 19 5 Q15 6 14 4Z" fill="#3E9B3E" /><Circle cx={8} cy={11} r={1.6} fill="#fff" opacity={0.45} /></>,
    banana: <><Path d="M3 7 Q4 20 19 19 Q22 18 21 16 Q10 17 7 6 Q4 4 3 7Z" fill="#FFD84A" stroke="#C99A00" strokeWidth={1} /><Path d="M3 7 L5 4" stroke="#6B3E1B" strokeWidth={2} /></>,
    star: <Polygon points="12,2 14.9,8.6 22,9.3 16.6,14 18.2,21 12,17.3 5.8,21 7.4,14 2,9.3 9.1,8.6" fill="#FFC400" stroke="#E09A00" strokeWidth={1} />,
    flower: <><G fill="#FF7BAC"><Circle cx={12} cy={5.5} r={4} /><Circle cx={18.3} cy={10} r={4} /><Circle cx={16} cy={17.5} r={4} /><Circle cx={8} cy={17.5} r={4} /><Circle cx={5.7} cy={10} r={4} /></G><Circle cx={12} cy={12} r={3.6} fill="#FFD400" /></>,
    coin: <><Circle cx={12} cy={12} r={10} fill="#F2B705" stroke="#B88700" strokeWidth={1.5} /><Circle cx={12} cy={12} r={7} fill="none" stroke="#B88700" strokeWidth={1} /><SvgText x={12} y={17} fontSize={13} fontWeight="bold" fill="#7A5A00" textAnchor="middle">৳</SvgText></>,
    pencil: <><Rect x={9} y={2} width={6} height={15} fill="#FFC400" /><Rect x={9} y={2} width={6} height={3} fill="#F28B9B" /><Polygon points="9,17 15,17 12,23" fill="#F1D3A8" /><Polygon points="11,21 13,21 12,23" fill="#333" /></>,
    balloon: <><Ellipse cx={12} cy={9} rx={7} ry={8} fill="#E5383B" /><Polygon points="12,17 10,20 14,20" fill="#E5383B" /><Path d="M12 20 Q9 22 12 24" stroke="#555" strokeWidth={1} fill="none" /><Ellipse cx={9} cy={6} rx={1.8} ry={2.6} fill="#fff" opacity={0.45} /></>,
    candy: <><Polygon points="2,6 8,12 2,18" fill="#FF7BAC" /><Polygon points="22,6 16,12 22,18" fill="#FF7BAC" /><Circle cx={12} cy={12} r={6.5} fill="#7B61FF" /><Path d="M7.5 9 Q12 13 16.5 9" stroke="#fff" strokeWidth={1.4} fill="none" /></>,
  }[item];
  return <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">{art}</Svg>;
}
// A group of n things; the last `crossed` ones get a red cross (taking away).
function Things({ n, item, crossed = 0 }: { n: number; item: ItemName; crossed?: number }) {
  const k = Math.max(0, Math.min(20, Math.round(n))), x = Math.max(0, Math.min(k, Math.round(crossed)));
  return (
    <View className="flex-row flex-wrap justify-center gap-1" style={{ maxWidth: 5 * 38 }}>
      {Array.from({ length: k }).map((_, i) => (
        <View key={i} style={{ opacity: i >= k - x ? 0.45 : 1 }}>
          <Thing item={item} />
          {i >= k - x ? <Svg width={32} height={32} viewBox="0 0 24 24" style={{ position: "absolute" }}><Line x1={3} y1={3} x2={21} y2={21} stroke="#D62828" strokeWidth={3} strokeLinecap="round" /><Line x1={21} y1={3} x2={3} y2={21} stroke="#D62828" strokeWidth={3} strokeLinecap="round" /></Svg> : null}
        </View>
      ))}
    </View>
  );
}
const Big = ({ children, color = "#0E2A33" }: { children: React.ReactNode; color?: string }) => (
  <Text style={{ fontSize: 26, fontWeight: "700", color, textAlign: "center" }}>{children}</Text>
);

// A round pie cut into equal slices; the first n are shaded.
function Pie({ n, d }: { n: number; d: number }) {
  const r = 52, c = 60;
  const pt = (i: number) => [c + r * Math.sin((2 * Math.PI * i) / d), c - r * Math.cos((2 * Math.PI * i) / d)];
  return (
    <Svg width={120} height={120} viewBox="0 0 120 120" accessibilityElementsHidden importantForAccessibility="no">
      <Circle cx={c} cy={c} r={r} fill="#FFFFFF" stroke="#035B7B" strokeWidth={3} />
      {Array.from({ length: n }).map((_, i) => {
        const [x1, y1] = pt(i), [x2, y2] = pt(i + 1);
        return d === 1 ? <Circle key={i} cx={c} cy={c} r={r} fill="#167B7B" /> : <Path key={i} d={`M${c} ${c} L${x1} ${y1} A${r} ${r} 0 ${1 / d > 0.5 ? 1 : 0} 1 ${x2} ${y2} Z`} fill="#167B7B" stroke="#035B7B" strokeWidth={2} />;
      })}
      {d > 1 ? Array.from({ length: d }).map((_, i) => { const [x, y] = pt(i); return <Line key={i} x1={c} y1={c} x2={x} y2={y} stroke="#035B7B" strokeWidth={2} />; }) : null}
    </Svg>
  );
}
// A number line with a curved arrow for every jump (right = add, left = take away).
function NumberLine({ start, jumps }: { start: number; jumps: number[] }) {
  const pts = [start]; for (const j of jumps.slice(0, 5)) pts.push(pts[pts.length - 1] + j);
  const lo = Math.min(...pts), hi = Math.max(...pts) === lo ? lo + 1 : Math.max(...pts);
  const x = (p: number) => 20 + ((p - lo) / (hi - lo)) * 260;
  return (
    <Svg width="100%" height={96} viewBox="0 0 300 96" accessibilityElementsHidden importantForAccessibility="no">
      <Line x1={10} y1={60} x2={290} y2={60} stroke="#0E2A33" strokeWidth={3} />
      {pts.map((p, i) => <React.Fragment key={i}>
        <Line x1={x(p)} y1={52} x2={x(p)} y2={68} stroke="#0E2A33" strokeWidth={3} />
        <Circle cx={x(p)} cy={60} r={i === 0 || i === pts.length - 1 ? 6 : 3} fill={i === 0 ? "#035B7B" : i === pts.length - 1 ? "#FFAA00" : "#0E2A33"} />
        <SvgText x={x(p)} y={88} fontSize={16} fontWeight="bold" fill="#0E2A33" textAnchor="middle">{num(p)}</SvgText>
      </React.Fragment>)}
      {pts.slice(1).map((p, i) => { const a = x(pts[i]), b = x(p), m = (a + b) / 2;
        return <React.Fragment key={i}>
          <Path d={`M${a} 54 Q${m} 4 ${b} 54`} stroke="#167B7B" strokeWidth={3} fill="none" />
          <Path d={`M${b} 54 l${b > a ? -7 : 7} -2 M${b} 54 l-1 -8`} stroke="#167B7B" strokeWidth={3} fill="none" />
          <SvgText x={m} y={20} fontSize={15} fontWeight="bold" fill="#167B7B" textAnchor="middle">{jumps[i] >= 0 ? "+" : "−"}{num(Math.abs(jumps[i]))}</SvgText>
        </React.Fragment>; })}
    </Svg>
  );
}
// Place value: thousands (big squares), hundreds (squares), tens (rods), ones (dots).
function PlaceBlocks({ value }: { value: number }) {
  const { t } = useTranslation();
  const v = Math.max(0, Math.min(9999, Math.round(value)));
  const cols = [
    { n: Math.floor(v / 1000), label: t("place.thousands"), color: "#B0D80B", w: 30, h: 30 },
    { n: Math.floor(v / 100) % 10, label: t("place.hundreds"), color: "#FFAA00", w: 24, h: 24 },
    { n: Math.floor(v / 10) % 10, label: t("place.tens"), color: "#167B7B", w: 10, h: 38 },
    { n: v % 10, label: t("place.ones"), color: "#035B7B", w: 14, h: 14 },
  ];
  return (
    <View className="flex-row justify-center gap-3">
      {cols.map((c, i) => (
        <View key={i} className="items-center gap-1" style={{ minWidth: 56 }}>
          <View className="flex-row flex-wrap justify-center gap-1" style={{ maxWidth: 76, minHeight: 40 }}>
            {Array.from({ length: c.n }).map((_, k) => <View key={k} style={{ width: c.w, height: c.h, borderRadius: 3, backgroundColor: c.color }} />)}
          </View>
          <Text style={{ fontSize: 22, fontWeight: "700", color: c.color === "#B0D80B" ? "#5B6E00" : c.color }}>{num(c.n)}</Text>
          <Text style={{ fontSize: 12, color: "#4A6670" }}>{c.label}</Text>
        </View>
      ))}
    </View>
  );
}

export function LessonVisual({ v }: { v?: Visual | null }) {
  if (!v || v.type === "none") return null;
  if (v.type === "pie" && v.denominator) {
    const d = Math.max(1, Math.min(12, v.denominator)), n = Math.max(0, Math.min(d, v.numerator ?? 0));
    return <View className="bg-surface-page rounded-card p-3 gap-1 items-center"><Pie n={n} d={d} /><Big>{num(n)}/{num(d)}</Big></View>;
  }
  if (v.type === "numberline" && typeof v.start === "number" && v.jumps?.length) {
    return <View className="bg-surface-page rounded-card p-3"><NumberLine start={Math.max(0, Math.min(1000, v.start))} jumps={v.jumps.map((j) => Math.max(-1000, Math.min(1000, j)))} /></View>;
  }
  if (v.type === "place" && typeof v.value === "number") {
    return <View className="bg-surface-page rounded-card p-3 gap-1 items-center"><PlaceBlocks value={v.value} /><Big>{num(Math.max(0, Math.min(9999, Math.round(v.value))))}</Big></View>;
  }
  if (v.type === "counters" && v.groups?.length) {
    const groups = v.groups.slice(0, 4);
    return (
      <View className="bg-surface-page rounded-card p-3 gap-3 items-center">
        <View className="flex-row flex-wrap items-center justify-center gap-3">
          {groups.map((g, i) => (
            <React.Fragment key={i}>
              {i > 0 && v.op ? <Big color="#4A6670">{v.op}</Big> : null}
              <View className="items-center gap-1 p-2 rounded-card border border-surface-line bg-surface">
                <Things n={g} item={v.item && ITEMS.includes(v.item) ? v.item : "ball"} crossed={i === 0 ? v.crossed : 0} />
                <Text style={{ fontSize: 14, fontWeight: "700", color: GROUP_COLORS[i % GROUP_COLORS.length] }}>{num(g)}</Text>
              </View>
            </React.Fragment>
          ))}
        </View>
        {v.result ? <Big>= {v.result}</Big> : null}
      </View>
    );
  }
  if (v.type === "fraction" && v.denominator) {
    const d = Math.max(1, Math.min(12, v.denominator)), n = Math.max(0, Math.min(d, v.numerator ?? 0));
    return (
      <View className="bg-surface-page rounded-card p-3 gap-2 items-center">
        <View className="flex-row w-full h-12 rounded-lg overflow-hidden border-2" style={{ borderColor: "#035B7B" }}>
          {Array.from({ length: d }).map((_, i) => <View key={i} style={{ flex: 1, backgroundColor: i < n ? "#167B7B" : "#FFFFFF", borderLeftWidth: i ? 2 : 0, borderColor: "#035B7B" }} />)}
        </View>
        <Big>{num(n)}/{num(d)}</Big>
      </View>
    );
  }
  if (v.type === "column" && v.lines?.length) {
    const lines = v.lines.slice(0, 6);
    return (
      <View className="bg-surface-page rounded-card p-3 items-center">
        <View style={{ alignItems: "flex-end" }}>
          {lines.map((l, i) => (
            <View key={i} style={i === lines.length - 1 ? { borderTopWidth: 2, borderColor: "#0E2A33", marginTop: 4, paddingTop: 2, alignSelf: "stretch", alignItems: "flex-end" } : undefined}>
              <Text style={{ fontSize: 24, fontWeight: i === lines.length - 1 ? "700" : "500", color: "#0E2A33", letterSpacing: 2, textAlign: "right" }}>{l}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  }
  if ((v.type === "equation" || v.type === "counters") && (v.lines?.length || v.result)) {
    return (
      <View className="bg-surface-page rounded-card p-3 gap-1 items-center">
        {(v.lines?.length ? v.lines.slice(0, 3) : [String(v.result)]).map((l, i) => <Big key={i}>{l}</Big>)}
      </View>
    );
  }
  return null;
}
