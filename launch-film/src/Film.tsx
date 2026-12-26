// TutorFren launch film, 60 s @ 30 fps, on the Ink Press template (video-shotcraft).
// Title cards, flash cuts and palette come from the template; the scenes are rebuilt for phone screens.
// Every screen in public/shots is a real capture of the app running on synthetic demo data.
import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, interpolate, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {PaperTitleCard} from './aifl/PaperTitleCard';
import {FlashCut} from './aifl/FlashCut';

const INK = '#13110f', AMBER = '#955905', MUTED = '#65635f', PAPER = '#f2eee6', CARD = '#f9f6f1';
const SERIF = 'ui-serif, Georgia, "Times New Roman", "Kohinoor Bangla", serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, "Kohinoor Bangla", monospace';
export const FPS = 30, TOTAL = 1800;

// house-vibez is 122 BPM, first beat at 0.04 s: every cut sits on this grid.
const beat = (n: number) => Math.round((0.04 + (n * 60) / 122) * FPS);
const span = (a: number, b: number) => ({from: a === 0 ? 0 : beat(a), duration: (b >= 122 ? TOTAL : beat(b)) - (a === 0 ? 0 : beat(a))});
export const SHOTS = {
  open: span(0, 13), card1: span(13, 17), family: span(17, 28), card2: span(28, 31),
  today: span(31, 38), learn: span(38, 50), practise: span(50, 58), answers: span(58, 71), ask: span(71, 82),
  more: span(82, 90), bangla: span(90, 96), card3: span(96, 99), guardian: span(99, 109),
  safety: span(109, 113), outro: span(113, 122),
};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const OUT = Easing.bezier(0.2, 0.75, 0.3, 1), POP = Easing.bezier(0.34, 1.35, 0.44, 1), MOVE = Easing.bezier(0.45, 0, 0.25, 1);
const tween = (f: number, a: number, b: number, easing = OUT) => interpolate(f, [a, b], [0, 1], {...clamp, easing});
const shot = (n: string) => staticFile(`shots/${n}.png`);

const Paper: React.FC<{children: React.ReactNode; duration: number}> = ({children, duration}) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{backgroundColor: PAPER, backgroundImage: 'radial-gradient(1300px 900px at 60% 45%, #fbf8f2, transparent 70%)', overflow: 'hidden'}}>
      <AbsoluteFill style={{opacity: interpolate(f, [duration - 6, duration], [1, 0], clamp)}}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};

type Screen = {src: string; at: number; scroll?: [number, number, number]}; // scroll: [startFrame, endFrame, cssPx]
type Tap = {at: number; x: number; y: number}; // screen coordinates in app CSS px (390 x 844)
/** A phone whose screen plays a sequence of real captures. */
const Phone: React.FC<{w: number; screens: Screen[]; taps?: Tap[]; style?: React.CSSProperties}> = ({w, screens, taps = [], style}) => {
  const f = useCurrentFrame();
  const k = w / 390, h = 844 * k, bezel = Math.round(w * 0.032);
  return (
    <div style={{position: 'absolute', width: w + bezel * 2, height: h + bezel * 2, padding: bezel, borderRadius: w * 0.13, background: INK, boxShadow: '0 40px 80px rgba(40,30,20,.24), 0 6px 16px rgba(40,30,20,.14)', ...style}}>
      <div style={{position: 'relative', width: w, height: h, borderRadius: w * 0.1, overflow: 'hidden', background: '#f4f9fb'}}>
        {screens.map((s, i) => {
          if (f < s.at) return null;
          const t = i === 0 ? 1 : tween(f, s.at, s.at + 8);
          const y = s.scroll ? tween(f, s.scroll[0], s.scroll[1], MOVE) * s.scroll[2] : 0;
          return <Img key={i} src={shot(s.src)} style={{position: 'absolute', left: (1 - t) * w * 0.25, top: -y * k, width: w, opacity: t}} />;
        })}
        {taps.map((p, i) => {
          const t = interpolate(f, [p.at, p.at + 14], [0, 1], clamp);
          if (f < p.at - 6 || t >= 1) return null;
          const press = f < p.at ? tween(f, p.at - 6, p.at) : 1;
          const r = (22 + t * 46) * k;
          return <div key={i} style={{position: 'absolute', left: p.x * k - r, top: p.y * k - r, width: r * 2, height: r * 2, borderRadius: r, background: `rgba(149,89,5,${0.28 * press * (1 - t)})`, border: `3px solid rgba(149,89,5,${press * (1 - t)})`}} />;
        })}
      </div>
    </div>
  );
};

/** A region of a capture lifted off the page and enlarged. */
const Loupe: React.FC<{src: string; x: number; y: number; w: number; h: number; scale: number; left: number; top: number; at: number; until?: number; rot?: number}> = ({src, x, y, w, h, scale, left, top, at, until = 9999, rot = 0}) => {
  const f = useCurrentFrame();
  if (f < at || f > until) return null;
  const t = tween(f, at, at + 14, POP);
  const out = until < 9999 ? interpolate(f, [until - 8, until], [1, 0], clamp) : 1;
  return (
    <div style={{position: 'absolute', left, top, width: w * scale, height: h * scale, overflow: 'hidden', borderRadius: 22, border: `3px solid ${AMBER}`, background: '#fff', opacity: Math.min(1, t * 2) * out, transform: `translateY(${(1 - t) * 50}px) scale(${0.85 + 0.15 * t}) rotate(${rot}deg)`, boxShadow: '0 34px 70px rgba(40,30,20,.26)'}}>
      <Img src={shot(src)} style={{position: 'absolute', width: 390 * scale, left: -x * scale, top: -y * scale}} />
    </div>
  );
};

/** Serif words stamped one at a time; *word* = amber italic (Ink Press emphasis). */
const Headline: React.FC<{text: string; at?: number; size?: number; style?: React.CSSProperties}> = ({text, at = 4, size = 84, style}) => {
  const f = useCurrentFrame();
  return (
    <div style={{fontFamily: SERIF, fontSize: size, fontWeight: 600, lineHeight: 1.12, color: INK, letterSpacing: '-0.012em', display: 'flex', flexWrap: 'wrap', columnGap: '0.25em', ...style}}>
      {text.split(' ').map((raw, i) => {
        const em = raw.startsWith('*'), word = raw.replaceAll('*', '');
        const t = tween(f, at + i * 3, at + i * 3 + 9);
        return <span key={i} style={{display: 'inline-block', opacity: t, transform: `scale(${1.22 - 0.22 * t})`, filter: `blur(${(1 - t) * 7}px)`, color: em ? AMBER : INK, fontStyle: em ? 'italic' : 'normal'}}>{word}</span>;
      })}
    </div>
  );
};
const Kicker: React.FC<{children: React.ReactNode; at?: number; style?: React.CSSProperties}> = ({children, at = 0, style}) => {
  const f = useCurrentFrame();
  return (
    <div style={{fontFamily: MONO, fontSize: 24, letterSpacing: '0.16em', textTransform: 'uppercase', color: MUTED, display: 'flex', alignItems: 'center', gap: 14, opacity: tween(f, at, at + 10), ...style}}>
      <span style={{width: 10, height: 10, background: AMBER, flex: 'none'}} />{children}
    </div>
  );
};
const Points: React.FC<{items: [number, string][]; style?: React.CSSProperties}> = ({items, style}) => {
  const f = useCurrentFrame();
  return (
    <div style={{marginTop: 46, ...style}}>
      {items.map(([at, text]) => {
        const t = tween(f, at, at + 12);
        return (
          <div key={text} style={{fontFamily: MONO, fontSize: 27, color: INK, padding: '17px 0', borderTop: '1.5px solid rgba(19,17,15,.14)', opacity: t, transform: `translateX(${(1 - t) * -30}px)`}}>{text}</div>
        );
      })}
    </div>
  );
};
/** Left column of a run-through step. */
const Side: React.FC<{step: string; title: string; points: [number, string][]}> = ({step, title, points}) => (
  <div style={{position: 'absolute', left: 120, top: 170, width: 720}}>
    <Kicker>{step}</Kicker>
    <Headline text={title} style={{marginTop: 26}} />
    <Points items={points} />
  </div>
);
/** Phone on the right with a slow 2.5D drift. */
const Stage: React.FC<{duration: number; children: React.ReactNode}> = ({duration, children}) => {
  const f = useCurrentFrame();
  const inT = tween(f, 0, 16);
  return (
    <AbsoluteFill style={{transform: `perspective(2200px) rotateY(${interpolate(f, [0, duration], [-5, -1.5])}deg) scale(${interpolate(f, [0, duration], [0.99, 1.025])}) translateY(${(1 - inT) * 90}px)`, transformOrigin: '70% 50%'}}>
      {children}
    </AbsoluteFill>
  );
};

const Open: React.FC<{d: number}> = ({d}) => {
  const f = useCurrentFrame();
  const line = tween(f, 0, 18, MOVE);
  const move = tween(f, 80, 108, MOVE);
  const phone = tween(f, 88, 116, POP);
  return (
    <Paper duration={d}>
      <svg width="1920" height="1080" style={{position: 'absolute', opacity: 1 - tween(f, 26, 40)}}>
        <path d="M960 80V1000" stroke={INK} strokeWidth="2" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - line} />
        <path d="M160 540H1760" stroke={INK} strokeWidth="2" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - line} />
      </svg>
      <div style={{position: 'absolute', left: interpolate(move, [0, 1], [0, -440]), top: interpolate(move, [0, 1], [360, 250]), width: 1920, display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `scale(${1 - 0.24 * move})`}}>
        <div style={{display: 'flex', fontFamily: SERIF, fontSize: 230, fontWeight: 700, color: INK, letterSpacing: '-0.025em'}}>
          {'TutorFren'.split('').map((c, i) => {
            const t = tween(f, 16 + i * 2.5, 28 + i * 2.5);
            return <span key={i} style={{opacity: t, transform: `scale(${1.5 - 0.5 * t})`, filter: `blur(${(1 - t) * 10}px)`, color: i >= 5 ? AMBER : INK}}>{c}</span>;
          })}
        </div>
        <div style={{height: 6, width: 320, background: AMBER, borderRadius: 3, transform: `scaleX(${tween(f, 42, 56, MOVE)})`, marginTop: 6}} />
        <Kicker at={46} style={{marginTop: 42, fontSize: 30}}>A maths tutor for Classes 3–6 in Bangladesh</Kicker>
        <Headline text="Built on the child’s *own* textbook." at={102} size={76} style={{marginTop: 44, justifyContent: 'center', maxWidth: 900}} />
        <Kicker at={130} style={{marginTop: 30}}>NCTB Mathematics · বাংলা + English</Kicker>
      </div>
      {f >= 88 ? <Phone w={420} screens={[{src: '14_today', at: 0}]} style={{left: 1330, top: 76 + (1 - phone) * 1100, transform: `perspective(1800px) rotateY(${-12 + 6 * tween(f, 116, d)}deg) rotate(${(1 - phone) * 8}deg)`}} /> : null}
    </Paper>
  );
};

const Family: React.FC<{d: number}> = ({d}) => {
  const f = useCurrentFrame();
  const cards: {src: string; label: string; scroll?: number}[] = [
    {src: '01_welcome', label: 'Log in or sign up'},
    {src: '03_who', label: 'Who’s using?'},
    {src: '08_add', label: 'Pick the class'},
    {src: '09_devices', label: 'Shared or own phone'},
    {src: '13_pair_tall', label: 'One-time code', scroll: 330},
  ];
  const push = interpolate(f, [0, d], [1, 1.035]);
  return (
    <Paper duration={d}>
      <AbsoluteFill style={{transform: `scale(${push})`}}>
        <Headline text="Grown-ups sign in. Children *never* need a password." size={68} style={{position: 'absolute', top: 66, left: 0, width: 1920, justifyContent: 'center'}} />
        {cards.map((c, i) => {
          const at = 14 + [0, 13, 24, 33, 40][i];
          const t = tween(f, at, at + 18, POP);
          const x = 66 + i * 368;
          return (
            <React.Fragment key={c.src}>
              <Phone w={300} screens={[{src: c.src, at: 0, scroll: c.scroll ? [0, 1, c.scroll] : undefined}]} style={{left: interpolate(t, [0, 1], [800, x]), top: interpolate(t, [0, 1], [1120, 236]), transform: `rotate(${(1 - t) * (i - 2) * 16}deg)`, zIndex: i}} />
              <Kicker at={at + 14} style={{position: 'absolute', left: x, width: 320, top: 942, justifyContent: 'center', fontSize: 21, letterSpacing: '0.08em'}}>{c.label}</Kicker>
            </React.Fragment>
          );
        })}
        <div style={{position: 'absolute', zIndex: 9}}>
          <Loupe src="13_pair_tall" x={37} y={569} w={323} h={116} scale={1.9} left={1246} top={520} at={100} rot={-3} />
        </div>
        <Kicker at={70} style={{position: 'absolute', top: 1006, width: 1920, justifyContent: 'center'}}>Classes 3 · 4 · 5 · 6 — optional child PIN — several children, one phone</Kicker>
      </AbsoluteFill>
    </Paper>
  );
};

const Today: React.FC<{d: number}> = ({d}) => (
  <Paper duration={d}>
    <Side step="Run-through 01 · Today" title="One clear *next step.*" points={[[20, 'Chosen from what the child has got wrong'], [34, 'With the reason, in plain words'], [48, 'Exam countdown and a weekly ring']]} />
    <Stage duration={d}>
      <Phone w={430} screens={[{src: '14_today', at: 0}]} taps={[{at: d - 20, x: 195, y: 334}]} style={{left: 1180, top: 60}} />
      <Loupe src="14_today" x={16} y={119} w={358} h={258} scale={1.5} left={830} top={620} at={40} rot={-2} />
    </Stage>
  </Paper>
);

const Learn: React.FC<{d: number}> = ({d}) => (
  <Paper duration={d}>
    <Side step="Run-through 02 · Learn" title="Small steps, with a *picture* in every one." points={[[18, 'Objects, number lines, fractions, sums'], [54, 'Listen reads any step aloud'], [90, 'Try the worked example first'], [126, 'The real textbook page, right there']]} />
    <Stage duration={d}>
      <Phone w={430} style={{left: 1230, top: 60}}
        screens={[{src: '15_learn1', at: 0}, {src: '16_learn2', at: 50}, {src: '17_learn3', at: 76}, {src: '20_example_steps_tall', at: 104, scroll: [118, 170, 640]}]}
        taps={[{at: 46, x: 295, y: 790}, {at: 72, x: 295, y: 570}, {at: 100, x: 295, y: 570}]} />
      <Loupe src="15_learn1" x={33} y={461} w={324} h={154} scale={1.75} left={770} top={720} at={16} until={100} rot={-2} />
      <Loupe src="20_example_steps_tall" x={33} y={440} w={324} h={360} scale={1.2} left={850} top={590} at={122} rot={-2} />
    </Stage>
  </Paper>
);

const Practise: React.FC<{d: number}> = ({d}) => (
  <Paper duration={d}>
    <Side step="Run-through 03 · Try, practise, show" title="It knows *how* wrong a wrong answer is." points={[[18, 'Misplaced point? “Very close.”'], [46, 'The hint fits the mistake'], [82, '3 practice + 1 mastery check']]} />
    <Stage duration={d}>
      <Phone w={430} style={{left: 1230, top: 60}}
        screens={[{src: '21_try', at: 0}, {src: '22_try_typed', at: 14}, {src: '23_try_almost', at: 34}, {src: '25_practice', at: 80}, {src: '27_check', at: 98}]}
        taps={[{at: 28, x: 195, y: 613}]} />
      <Loupe src="23_try_almost" x={33} y={413} w={324} h={156} scale={1.9} left={730} top={700} at={40} until={84} rot={-2} />
    </Stage>
  </Paper>
);

/** Wrong, wrong again, then the right idea written in words: all three verdicts are the app's own. */
const Answers: React.FC<{d: number}> = ({d}) => (
  <Paper duration={d}>
    <Side step="Run-through 04 · Wrong, then right" title="Stuck? *Hints.* Right idea? *Accepted.*" points={[[30, 'Wrong: a hint, not the answer'], [68, 'Wrong again: a bigger hint'], [108, 'Then answered in plain words'], [142, 'Same meaning counts as correct']]} />
    <Stage duration={d}>
      <Phone w={430} style={{left: 1230, top: 60}}
        screens={[{src: '51_wrong_typed', at: 0}, {src: '52_hint1_tall', at: 28}, {src: '53_hint2_tall', at: 66}, {src: '54_words_typed_tall', at: 104}, {src: '55_words_ok_tall', at: 138}]}
        taps={[{at: 24, x: 195, y: 715}, {at: 62, x: 195, y: 715}, {at: 134, x: 195, y: 767}]} />
      <Loupe src="52_hint1_tall" x={33} y={445} w={324} h={96} scale={1.75} left={760} top={760} at={34} until={66} rot={-2} />
      <Loupe src="53_hint2_tall" x={33} y={445} w={324} h={148} scale={1.75} left={760} top={740} at={70} until={106} rot={-2} />
      <Loupe src="54_words_typed_tall" x={33} y={625} w={324} h={52} scale={1.95} left={720} top={800} at={110} until={140} rot={-2} />
      <Loupe src="55_words_ok_tall" x={33} y={549} w={324} h={44} scale={2.1} left={690} top={800} at={144} rot={-2} />
    </Stage>
  </Paper>
);

const Ask: React.FC<{d: number}> = ({d}) => (
  <Paper duration={d}>
    <Side step="Run-through 05 · Ask" title="Name a question. It opens that *exact* page." points={[[20, '“Exercise 5 Ques 3 can’t do it”'], [52, 'Bangla, English or Banglish'], [86, 'A first-step hint, never the answer'], [118, 'Speak with the keyboard mic']]} />
    <Stage duration={d}>
      <Phone w={430} style={{left: 1230, top: 60}}
        screens={[{src: '30_ask_typed', at: 0}, {src: '31_ask_tall', at: 36, scroll: [70, 130, 270]}]}
        taps={[{at: 30, x: 346, y: 707}]} />
      <Loupe src="31_ask_tall" x={40} y={396} w={325} h={320} scale={1.45} left={790} top={560} at={56} until={108} rot={-2} />
      <Loupe src="31_ask_tall" x={17} y={788} w={362} h={162} scale={1.75} left={730} top={700} at={112} rot={-2} />
    </Stage>
  </Paper>
);

const More: React.FC<{d: number}> = ({d}) => {
  const f = useCurrentFrame();
  const phones: {title: string; sub: string; screens: Screen[]}[] = [
    {title: 'Chapters', sub: 'Mastery per chapter and lesson', screens: [{src: '28_chapters', at: 0}, {src: '29_chapter', at: 62}]},
    {title: 'Exam planner', sub: 'Workbook + day-by-day routine', screens: [{src: '32_exams_tall', at: 0, scroll: [30, 100, 956]}]},
    {title: 'Me', sub: 'Strengths and what to practise', screens: [{src: '33_me_tall', at: 0, scroll: [40, 105, 420]}]},
  ];
  return (
    <Paper duration={d}>
      <Headline text="Plan for exams. *See* your progress." size={70} style={{position: 'absolute', top: 58, width: 1920, justifyContent: 'center'}} />
      {phones.map((p, i) => {
        const t = tween(f, 6 + i * 8, 26 + i * 8, POP);
        const x = 360 + i * 440;
        return (
          <React.Fragment key={p.title}>
            <Phone w={320} screens={p.screens} style={{left: x, top: 180 + (1 - t) * 950, transform: `translateY(${i === 1 ? -14 : 0}px)`}} />
            <div style={{position: 'absolute', left: x - 30, width: 400, top: 932, textAlign: 'center', opacity: tween(f, 22 + i * 8, 34 + i * 8)}}>
              <div style={{fontFamily: SERIF, fontSize: 40, fontWeight: 600, color: INK}}>{p.title}</div>
              <div style={{fontFamily: MONO, fontSize: 20, color: MUTED, marginTop: 8}}>{p.sub}</div>
            </div>
          </React.Fragment>
        );
      })}
    </Paper>
  );
};

const Bangla: React.FC<{d: number}> = ({d}) => {
  const f = useCurrentFrame();
  return (
    <Paper duration={d}>
      <Side step="One tap · EN / বাং" title="বাংলা, all the way *through.*" points={[[18, 'Screens, lessons and tutor replies'], [30, 'Textbook pages and digits too']]} />
      <Stage duration={d}>
        {[['40_today_bn', 940, 0], ['41_learn_bn', 1400, 8]].map(([src, x, delay]) => {
          const t = tween(f, delay as number, (delay as number) + 20, POP);
          return <Phone key={src} w={390} screens={[{src: src as string, at: 0}]} style={{left: x as number, top: 106 + (1 - t) * 900}} />;
        })}
      </Stage>
    </Paper>
  );
};

const Guardian: React.FC<{d: number}> = ({d}) => (
  <Paper duration={d}>
    <Side step="Guardian mode · locked" title="Progress at a *glance.*" points={[[14, 'Fingerprint or PIN, auto-locks'], [30, 'Activity map, topic pie, chapter bars'], [66, 'Children, devices, consent, password'], [90, 'Export or delete data any time']]} />
    <Stage duration={d}>
      <Phone w={430} style={{left: 1230, top: 60}}
        screens={[{src: '04_lock', at: 0}, {src: '05_dash_tall', at: 24, scroll: [34, 86, 920]}, {src: '06_menu', at: 90}, {src: '10_consent', at: 104}, {src: '09_devices', at: 116}, {src: '11_settings', at: 128}, {src: '12_delete', at: 138}]}
        taps={[{at: 20, x: 195, y: 253}]} />
      <Loupe src="05_dash_tall" x={16} y={254} w={359} h={296} scale={1.4} left={760} top={620} at={28} until={56} rot={-2} />
      <Loupe src="05_dash_tall" x={16} y={744} w={359} h={374} scale={1.2} left={800} top={600} at={58} until={94} rot={-2} />
    </Stage>
  </Paper>
);

const Safety: React.FC<{d: number}> = ({d}) => {
  const f = useCurrentFrame();
  const rows = ['Voice recordings are never stored', 'Row-level security on every table', 'Phone numbers and emails removed before the AI', 'The AI has no database access'];
  return (
    <Paper duration={d}>
      <Kicker style={{position: 'absolute', top: 120, width: 1920, justifyContent: 'center'}}>Built for children</Kicker>
      {rows.map((r, i) => {
        const at = 3 + i * 6, t = tween(f, at, at + 10, POP);
        return (
          <div key={r} style={{position: 'absolute', left: 360, width: 1200, top: 210 + i * 180, height: 148, borderRadius: 18, background: CARD, border: '1.5px solid rgba(19,17,15,.12)', boxShadow: '0 14px 30px rgba(40,30,20,.12)', display: 'flex', alignItems: 'center', gap: 36, paddingLeft: 48, fontFamily: SERIF, fontSize: 40, fontWeight: 600, color: INK, opacity: Math.min(1, t * 2), transform: `translateY(${(1 - t) * -70}px) scale(${1.1 - 0.1 * t})`}}>
            <span style={{fontFamily: MONO, fontSize: 26, color: AMBER}}>0{i + 1}</span>{r}
          </div>
        );
      })}
    </Paper>
  );
};

const Outro: React.FC<{d: number}> = ({d}) => {
  const f = useCurrentFrame();
  const stamp = tween(f, 22, 34);
  // [screen, left, top, rotation, from-x, from-y]
  const around: [string, number, number, number, number, number][] = [
    ['14_today', 70, 60, -9, -500, 0], ['23_try_almost', 262, 590, 6, -300, 600], ['31_ask', 38, 620, 4, -500, 200],
    ['05_dash', 1650, 70, 9, 500, 0], ['40_today_bn', 1468, 590, -6, 300, 600], ['15_learn1', 1694, 620, -3, 500, 200],
    ['32_exams', 370, -250, 4, 0, -500], ['28_chapters', 1340, -250, -5, 0, -500],
  ];
  return (
    <AbsoluteFill style={{backgroundColor: PAPER, overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `scale(${interpolate(f, [0, d], [1.05, 1])})`}}>
        {around.map(([src, x, y, rot, dx, dy], i) => {
          const t = tween(f, i * 2, i * 2 + 14, POP);
          return <Phone key={src} w={190} screens={[{src, at: 0}]} style={{left: x + dx * (1 - t), top: y + dy * (1 - t), transform: `rotate(${rot * (2 - t)}deg)`, opacity: Math.min(1, t * 3) * (1 - 0.15 * stamp)}} />;
        })}
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'radial-gradient(700px 430px at 50% 50%, rgba(250,247,242,.98) 55%, rgba(250,247,242,0))', opacity: stamp}} />
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
        <div style={{fontFamily: SERIF, fontSize: 180, fontWeight: 700, color: INK, letterSpacing: '-0.025em', opacity: stamp, transform: `scale(${1.6 - 0.6 * stamp})`, filter: `blur(${(1 - stamp) * 10}px)`}}>
          Tutor<span style={{color: AMBER}}>Fren</span>
        </div>
        <div style={{height: 6, width: 320, background: AMBER, borderRadius: 3, transform: `scaleX(${tween(f, 34, 46, MOVE)})`}} />
        <Headline text="Find the gap. Teach it. *Check* it closed." at={40} size={46} style={{marginTop: 38, justifyContent: 'center'}} />
        <Kicker at={58} style={{marginTop: 34, fontSize: 22}}>Team Future Frame · AI Builders Congress 2026</Kicker>
        <Kicker at={64} style={{marginTop: 14, fontSize: 17}}>Synthetic demo data</Kicker>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const card = (d: number, text: string) => (
  <PaperTitleCard duration={d} fontSize={104} words={text.split(' ').map((w) => ({text: w.replaceAll('*', ''), accent: w.startsWith('*')}))} />
);

// Sound effects (Freesound, CC0: see public/audio/sfx/FREESOUND-CREDITS.md). [frame, id, volume, max frames]
const S = SHOTS;
const WHOOSH = '789840', SWISH = '877976', SWOOSH = '585257', POPS = '878253', CLICK = '346126', RISER = '859482', IMPACT = '671306', CHIME = '878254';
export const SFX: [number, string, number, number?][] = [
  [14, IMPACT, 0.28, 50], [84, WHOOSH, 0.5],
  [S.card1.from, SWOOSH, 0.45],
  [S.family.from + 12, SWISH, 0.45], [S.family.from + 27, SWISH, 0.4], [S.family.from + 38, SWISH, 0.36], [S.family.from + 47, SWISH, 0.32], [S.family.from + 54, SWISH, 0.3], [S.family.from + 100, POPS, 0.8],
  [S.card2.from, SWOOSH, 0.45],
  [S.today.from, WHOOSH, 0.4], [S.today.from + 40, POPS, 0.7], [S.today.from + S.today.duration - 20, CLICK, 0.45],
  [S.learn.from, WHOOSH, 0.35], [S.learn.from + 46, CLICK, 0.4], [S.learn.from + 72, CLICK, 0.4], [S.learn.from + 100, CLICK, 0.4], [S.learn.from + 122, POPS, 0.7],
  [S.practise.from, SWISH, 0.4], [S.practise.from + 28, CLICK, 0.45], [S.practise.from + 40, POPS, 0.8],
  [S.answers.from, SWISH, 0.4], [S.answers.from + 24, CLICK, 0.45], [S.answers.from + 34, POPS, 0.7], [S.answers.from + 62, CLICK, 0.45], [S.answers.from + 70, POPS, 0.7], [S.answers.from + 134, CLICK, 0.45], [S.answers.from + 140, CHIME, 0.6],
  [S.ask.from, WHOOSH, 0.35], [S.ask.from + 30, CLICK, 0.45], [S.ask.from + 56, POPS, 0.75], [S.ask.from + 112, POPS, 0.75],
  [S.more.from + 6, SWISH, 0.45], [S.more.from + 14, SWISH, 0.38], [S.more.from + 22, SWISH, 0.32],
  [S.bangla.from, WHOOSH, 0.35],
  [S.card3.from, SWOOSH, 0.45],
  [S.guardian.from + 20, CLICK, 0.45], [S.guardian.from + 28, POPS, 0.6], [S.guardian.from + 58, POPS, 0.6], [S.guardian.from + 90, SWOOSH, 0.3],
  [S.safety.from + 3, CLICK, 0.4], [S.safety.from + 9, CLICK, 0.38], [S.safety.from + 15, CLICK, 0.36], [S.safety.from + 21, CLICK, 0.34],
  [S.outro.from - 68, RISER, 0.3, 90], [S.outro.from + 24, IMPACT, 0.5], [S.outro.from + 40, CHIME, 0.35],
];

export const Film: React.FC<{bgm: boolean}> = ({bgm}) => (
  <AbsoluteFill style={{backgroundColor: PAPER}}>
    {bgm ? <Audio src={staticFile('audio/bgm/house-vibez.mp3')} volume={(f) => interpolate(f, [0, 30, TOTAL - 75, TOTAL - 4], [0, 0.32, 0.32, 0], clamp)} /> : null}
    {SFX.map(([from, id, volume, max], i) => (
      <Sequence key={i} from={from} durationInFrames={Math.min(max ?? 90, TOTAL - from)}>
        <Audio src={staticFile(`audio/sfx/fs-${id}.mp3`)} volume={(f) => volume * interpolate(f, [(max ?? 90) - 15, max ?? 90], [1, 0], clamp)} />
      </Sequence>
    ))}
    <Sequence {...at(S.open)}><Open d={S.open.duration} /></Sequence>
    <Sequence {...at(S.card1)}>{card(S.card1.duration, 'It finds what a child *doesn’t* yet understand.')}</Sequence>
    <Sequence {...at(S.family)}><Family d={S.family.duration} /></Sequence>
    <Sequence {...at(S.card2)}>{card(S.card2.duration, 'A run-through, *start* to finish.')}</Sequence>
    <Sequence {...at(S.today)}><Today d={S.today.duration} /></Sequence>
    <Sequence {...at(S.learn)}><Learn d={S.learn.duration} /></Sequence>
    <Sequence {...at(S.practise)}><Practise d={S.practise.duration} /></Sequence>
    <Sequence {...at(S.answers)}><Answers d={S.answers.duration} /></Sequence>
    <Sequence {...at(S.ask)}><Ask d={S.ask.duration} /></Sequence>
    <Sequence {...at(S.more)}><More d={S.more.duration} /></Sequence>
    <Sequence {...at(S.bangla)}><Bangla d={S.bangla.duration} /></Sequence>
    <Sequence {...at(S.card3)}>{card(S.card3.duration, 'Guardians see progress, *not* conversations.')}</Sequence>
    <Sequence {...at(S.guardian)}><Guardian d={S.guardian.duration} /></Sequence>
    <Sequence {...at(S.safety)}><Safety d={S.safety.duration} /></Sequence>
    <Sequence {...at(S.outro)}><Outro d={S.outro.duration} /></Sequence>
    {[S.family, S.today, S.more, S.guardian].map((s) => (
      <Sequence key={s.from} from={s.from - 5} durationInFrames={10}><FlashCut /></Sequence>
    ))}
  </AbsoluteFill>
);
function at(s: {from: number; duration: number}) {
  return {from: s.from, durationInFrames: s.duration};
}
