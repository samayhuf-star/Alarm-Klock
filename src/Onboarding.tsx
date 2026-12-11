import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { ONBOARDING_STEPS } from './flow';
import { Btn } from './missions/ui';
import Paywall from './Paywall';
import { PaywallPlacement } from './analytics';
import { C } from './theme';

export default function Onboarding({
  pro,
  onComplete,
  onUnlocked,
}: {
  pro: boolean;
  onComplete: () => void;
  onUnlocked: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [paywall, setPaywall] = useState<PaywallPlacement | null>(null);
  const [showEndPaywallNext, setShowEndPaywallNext] = useState(false);
  const indexRef = useRef(0);

  const step = ONBOARDING_STEPS[index];
  const last = index === ONBOARDING_STEPS.length - 1;

  useEffect(() => { indexRef.current = index; }, [index]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (paywall) return false;
      if (indexRef.current <= 0) return false;
      setIndex((i) => i - 1);
      return true;
    });
    return () => sub.remove();
  }, [paywall]);

  const closePaywall = () => {
    if (!paywall) return;
    if (paywall.context === 'onboarding_after_screen') {
      if (showEndPaywallNext) {
        setShowEndPaywallNext(false);
        setPaywall({ context: 'onboarding_end' });
        return;
      }
      const screenIndex = paywall.screen_index;
      setPaywall(null);
      if (screenIndex < ONBOARDING_STEPS.length - 1) setIndex(screenIndex + 1);
      return;
    }
    setPaywall(null);
    onComplete();
  };

  const advance = () => {
    if (pro) {
      if (last) onComplete();
      else setIndex((i) => i + 1);
      return;
    }
    setPaywall({ context: 'onboarding_after_screen', screen_index: index });
    if (last) setShowEndPaywallNext(true);
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={s.c}>
        <StatusBar style="light" />
        <Pressable onPress={onComplete} accessibilityRole="button" accessibilityLabel="Skip" hitSlop={12} style={s.skip}>
          <Text style={s.skipText}>Skip</Text>
        </Pressable>
        <Text style={s.emoji}>{step.emoji}</Text>
        <Text style={s.title}>{step.title}</Text>
        <Text style={s.body}>{step.body}</Text>
        <View style={s.dots}>
          {ONBOARDING_STEPS.map((item, i) => <View key={item.key} style={[s.dot, i === index && s.dotOn]} />)}
        </View>
        <Btn t={last ? 'Continue' : 'Next'} onPress={advance} />
      </View>
      {paywall ? (
        <View style={StyleSheet.absoluteFill}>
          <Paywall
            placement={paywall}
            onClose={closePaywall}
            onUnlocked={onUnlocked}
          />
        </View>
      ) : null}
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