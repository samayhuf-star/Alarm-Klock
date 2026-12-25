import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { ONBOARDING_STEPS } from './flow';
import { ANDROID_FREE_WITH_ADS } from './ads';
import { Btn } from './missions/ui';
import { C } from './theme';

export default function Onboarding({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const step = ONBOARDING_STEPS[index];
  const last = index === ONBOARDING_STEPS.length - 1;

  useEffect(() => { indexRef.current = index; }, [index]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (indexRef.current <= 0) return false;
      setIndex((i) => i - 1);
      return true;
    });
    return () => sub.remove();
  }, []);

  return (
    <View style={s.c}>
      <StatusBar style="light" />
      <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel="Skip" hitSlop={12} style={s.skip}>
        <Text style={s.skipText}>Skip</Text>
      </Pressable>
      <Text style={s.emoji}>{step.emoji}</Text>
      <Text style={s.title}>{step.title}</Text>
      <Text style={s.body}>{ANDROID_FREE_WITH_ADS ? step.body.replace(' Alarm Klock does not show ads.', ' Alarm Klock is free, supported by ads.') : step.body}</Text>
      <View style={s.dots}>
        {ONBOARDING_STEPS.map((item, i) => <View key={item.key} style={[s.dot, i === index && s.dotOn]} />)}
      </View>
      <Btn t={last ? 'Continue' : 'Next'} onPress={() => (last ? onDone() : setIndex((i) => i + 1))} />
    </View>
  );
}

const s = StyleSheet.create({
  c: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 24, paddingTop: 70, paddingBottom: 36, justifyContent: 'center' },
  skip: { position: 'absolute', top: 58, right: 24, minHeight: 44, justifyContent: 'center' },
  skipText: { color: C.dim, fontWeight: '800', fontSize: 16 },
  emoji: { fontSize: 56, marginBottom: 18 },
  title: { color: C.text, fontSize: 32, fontWeight: '900', marginBottom: 12 },
  body: { color: C.dim, fontSize: 17, lineHeight: 24 },
  dots: { flexDirection: 'row', marginTop: 28, marginBottom: 22 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.line, marginRight: 8 },
  dotOn: { backgroundColor: C.accent, width: 22 },
});
