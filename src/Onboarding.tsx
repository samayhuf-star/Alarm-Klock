import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DAYS_OPTIONS, DaysChoice, MISSION_OPTIONS, ONBOARDING_STEPS, OnboardingAnswers, pad2, STRUGGLE_OPTIONS, Struggle } from './flow';
import { Btn } from './missions/ui';
import { C } from './theme';

type StepKey = 'intro' | 'struggle' | 'time' | 'days' | 'mission' | 'plan';
const STEPS: StepKey[] = ['intro', 'struggle', 'time', 'days', 'mission', 'plan'];

/** Intro, four questions, then a summary of the plan built from the answers. Skip leaves without an alarm. */
export default function Onboarding({ onDone }: { onDone: (answers: OnboardingAnswers | null) => void }) {
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const [struggle, setStruggle] = useState<Struggle | null>(null);
  const [hour, setHour] = useState(7);
  const [minute, setMinute] = useState(0);
  const [days, setDays] = useState<DaysChoice | null>(null);
  const [mission, setMission] = useState<OnboardingAnswers['mission'] | null>(null);
  const [error, setError] = useState('');
  const step = STEPS[index];

  useEffect(() => { indexRef.current = index; setError(''); }, [index]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (indexRef.current <= 0) return false;
      setIndex((i) => i - 1);
      return true;
    });
    return () => sub.remove();
  }, []);

  const missing = (): string => {
    if (step === 'struggle' && !struggle) return 'Pick the one that fits you best to continue.';
    if (step === 'days' && !days) return 'Pick which days to wake up to continue.';
    if (step === 'mission' && !mission) return 'Pick a wake-up mission to continue.';
    return '';
  };
  const next = () => {
    const m = missing();
    if (m) { setError(m); return; }
    if (step === 'plan') { onDone({ struggle: struggle!, hour, minute, days: days!, mission: mission! }); return; }
    setIndex((i) => i + 1);
  };
  const stepTime = (k: 'hour' | 'minute', d: number) => {
    if (k === 'hour') setHour((h) => (h + d + 24) % 24);
    else setMinute((m) => (m + d + 60) % 60);
  };

  const option = (key: string, label: string, sub: string | undefined, on: boolean, pick: () => void) => (
    <Pressable key={key} onPress={() => { pick(); setError(''); }} accessibilityRole="radio" accessibilityState={{ selected: on }}
      style={[s.opt, on && s.optOn, !!error && !on && s.optErr]}>
      <View style={{ flex: 1 }}><Text style={s.optText}>{label}</Text>{sub ? <Text style={s.optSub}>{sub}</Text> : null}</View>
      <View style={[s.radio, on && s.radioOn]} />
    </Pressable>
  );
  const col = (k: 'hour' | 'minute', v: number) => (
    <View style={{ alignItems: 'center' }}>
      <Pressable onPress={() => stepTime(k, k === 'hour' ? 1 : 5)} accessibilityLabel={`Later ${k}`} hitSlop={10}><Text style={s.arrow}>▲</Text></Pressable>
      <Text style={s.big}>{pad2(v)}</Text>
      <Pressable onPress={() => stepTime(k, k === 'hour' ? -1 : -5)} accessibilityLabel={`Earlier ${k}`} hitSlop={10}><Text style={s.arrow}>▼</Text></Pressable>
    </View>
  );

  const intro = ONBOARDING_STEPS[0];
  const tip = STRUGGLE_OPTIONS.find((o) => o.id === struggle)?.tip;
  let body: React.ReactNode;
  if (step === 'intro') body = (<><Text style={s.emoji}>{intro.emoji}</Text><Text style={s.title}>{intro.title}</Text><Text style={s.body}>{intro.body}</Text></>);
  else if (step === 'struggle') body = (<><Text style={s.title}>What makes mornings hard for you?</Text>
    {STRUGGLE_OPTIONS.map((o) => option(o.id, o.label, undefined, struggle === o.id, () => setStruggle(o.id)))}</>);
  else if (step === 'time') body = (<><Text style={s.title}>When do you want to wake up?</Text>
    <Text style={s.body}>Tap the arrows. You can change it any time.</Text>
    <View style={s.clock}>{col('hour', hour)}<Text style={s.big}>:</Text>{col('minute', minute)}</View></>);
  else if (step === 'days') body = (<><Text style={s.title}>Which days?</Text>
    {DAYS_OPTIONS.map((o) => option(o.id, o.label, undefined, days === o.id, () => setDays(o.id)))}</>);
  else if (step === 'mission') body = (<><Text style={s.title}>Pick your wake-up mission</Text>
    <Text style={s.body}>The alarm keeps ringing until you finish it.</Text>
    {MISSION_OPTIONS.map((o) => option(o.id, o.label, o.desc, mission === o.id, () => setMission(o.id)))}</>);
  else body = (<><Text style={s.emoji}>⏰</Text><Text style={s.title}>Your morning plan</Text>
    <View style={s.plan}>
      <Row k="Wake up at" v={`${pad2(hour)}:${pad2(minute)}`} />
      <Row k="Days" v={DAYS_OPTIONS.find((o) => o.id === days)?.label ?? ''} />
      <Row k="Mission" v={MISSION_OPTIONS.find((o) => o.id === mission)?.label ?? ''} />
      <Row k="Sound" v={struggle === 'sleepThrough' ? 'Full volume from the first ring' : 'Fades in gently'} />
    </View>
    {tip ? <Text style={s.body}>{tip}</Text> : null}
    <Text style={[s.body, { marginTop: 8 }]}>We will set this alarm for you now.</Text></>);

  return (
    <View style={s.c}>
      <StatusBar style="light" />
      <Pressable onPress={() => onDone(null)} accessibilityRole="button" accessibilityLabel="Skip" hitSlop={12} style={s.skip}>
        <Text style={s.skipText}>Skip</Text>
      </Pressable>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">{body}</ScrollView>
      {error ? <Text style={s.err} accessibilityLiveRegion="polite">{error}</Text> : null}
      <View style={s.dots}>{STEPS.map((k, i) => <View key={k} style={[s.dot, i === index && s.dotOn]} />)}</View>
      <Btn t={step === 'plan' ? 'Set my alarm' : 'Next'} onPress={next} />
      {index > 0 ? <Btn t="Back" kind="ghost" onPress={() => setIndex((i) => i - 1)} style={{ marginTop: 10 }} /> : null}
    </View>
  );
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <View style={s.row}><Text style={s.rowK}>{k}</Text><Text style={s.rowV}>{v}</Text></View>
);

const s = StyleSheet.create({
  c: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 24, paddingTop: 100, paddingBottom: 36 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingBottom: 12 },
  skip: { position: 'absolute', top: 58, right: 24, minHeight: 44, justifyContent: 'center', zIndex: 2 },
  skipText: { color: C.dim, fontWeight: '800', fontSize: 16 },
  emoji: { fontSize: 56, marginBottom: 18 },
  title: { color: C.text, fontSize: 30, fontWeight: '900', marginBottom: 14 },
  body: { color: C.dim, fontSize: 17, lineHeight: 24, marginBottom: 8 },
  opt: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, paddingVertical: 16, paddingHorizontal: 16, marginBottom: 10, borderWidth: 2, borderColor: 'transparent', minHeight: 56 },
  optOn: { borderColor: C.accent },
  optErr: { borderColor: C.accent2 },
  optText: { color: C.text, fontSize: 17, fontWeight: '800' },
  optSub: { color: C.dim, fontSize: 14, marginTop: 2 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.line, marginLeft: 12 },
  radioOn: { borderColor: C.accent, backgroundColor: C.accent },
  clock: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 20 },
  big: { color: C.text, fontSize: 64, fontWeight: '900' },
  arrow: { color: C.dim, fontSize: 26, padding: 8 },
  plan: { backgroundColor: C.card, borderRadius: 18, padding: 16, marginBottom: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  rowK: { color: C.dim, fontSize: 15 },
  rowV: { color: C.text, fontSize: 15, fontWeight: '800', flexShrink: 1, textAlign: 'right', marginLeft: 12 },
  err: { color: C.accent2, fontSize: 15, fontWeight: '700', marginBottom: 6 },
  dots: { flexDirection: 'row', marginTop: 10, marginBottom: 16 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.line, marginRight: 8 },
  dotOn: { backgroundColor: C.accent, width: 22 },
});
