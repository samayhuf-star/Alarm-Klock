import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { PRIVACY_URL, TERMS_URL } from './legal';
import { Btn } from './missions/ui';
import { PRO_POINTS } from './flow';
import { bestValuePlanId, PlanId, PlanOffer, purchaseCta, renewalDisclosure } from './pricing';
import { loadPlanOffers, purchaseProductId, purchasesReady, restore } from './purchases';
import { PaywallPlacement, trackAnalytics } from './analytics';
import { C } from './theme';

export default function Paywall({
  placement,
  onClose,
  onUnlocked,
}: {
  placement: PaywallPlacement;
  onClose: () => void;
  onUnlocked: () => void;
}) {
  const [offers, setOffers] = useState<PlanOffer[]>([]);
  const [selectedId, setSelectedId] = useState<PlanId>('yearly');
  const [busy, setBusy] = useState(false);
  const storeConnected = purchasesReady();
  const [loadingPrices, setLoadingPrices] = useState(storeConnected);
  const [loadError, setLoadError] = useState<string | null>(storeConnected ? null : 'The in-app purchase store is not connected yet.');
  const productIds = useRef(new Map<PlanId, string>());

  const refreshPrices = useCallback(async () => {
    setLoadingPrices(true);
    setLoadError(null);
    const loaded = await loadPlanOffers();
    const live = loaded.offers.filter((o) => o.live);
    setOffers(loaded.offers);
    productIds.current = loaded.productIds;
    if (loaded.loadError || live.length === 0) {
      setLoadError(loaded.loadError ?? 'Could not load subscription prices from the App Store.');
    } else {
      setLoadError(null);
      if (!live.some((o) => o.id === selectedId)) setSelectedId(live[0]?.id ?? 'yearly');
    }
    setLoadingPrices(false);
  }, [selectedId]);

  useEffect(() => {
    void trackAnalytics({ name: 'paywall_view', placement });
  }, [placement]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  useEffect(() => {
    if (!storeConnected) return;
    // StoreKit price load on mount; setState runs in the async completion path.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshPrices();
  }, [refreshPrices, storeConnected]);

  const liveOffers = offers.filter((o) => o.live);
  const selected = liveOffers.find((o) => o.id === selectedId) ?? liveOffers[0] ?? offers[0];
  const best = bestValuePlanId(liveOffers);
  const open = (url: string) => { Linking.openURL(url).catch(() => {}); };
  const plansReady = !loadingPrices && !loadError && liveOffers.length > 0;

  const buy = async () => {
    if (busy || !plansReady || !selected) return;
    const productId = productIds.current.get(selected.id);
    if (!productId || !purchasesReady()) {
      Alert.alert('Purchases unavailable', 'The store is not ready yet. Try again or close this screen to keep using the free plan.');
      return;
    }
    setBusy(true);
    try {
      const ok = await purchaseProductId(productId, { trialEligible: (selected.trialDays ?? 0) > 0 });
      if (ok) onUnlocked();
    } catch (e) {
      Alert.alert('Purchase failed', e instanceof Error ? e.message : 'The purchase did not go through.');
    } finally {
      setBusy(false);
    }
  };

  const onRestore = async () => {
    if (busy) return;
    if (!purchasesReady()) {
      Alert.alert('Purchases unavailable', 'Restore Purchases needs the store connection. You can close this screen and keep using the free plan.');
      return;
    }
    setBusy(true);
    try {
      const ok = await restore();
      if (ok) onUnlocked();
      else Alert.alert('No purchases found', 'This store account has no Alarm Klock Pro purchase to restore.');
    } catch (e) {
      Alert.alert('Restore failed', e instanceof Error ? e.message : 'Restore did not finish.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.c}>
      <StatusBar style="light" />
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} style={s.close}>
        <Text style={s.closeText}>Close</Text>
      </Pressable>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <Text style={s.kicker}>Alarm Klock Pro</Text>
        <Text style={s.lead}>Unlimited alarms and every wake-up mission.</Text>
        {PRO_POINTS.map((point) => <Text key={point} style={s.point}>• {point}</Text>)}
        {loadingPrices ? (
          <Text style={s.status}>Loading prices from the App Store…</Text>
        ) : null}
        {loadError ? (
          <View style={s.errorBox}>
            <Text style={s.errorTitle}>Could not load plans</Text>
            <Text style={s.errorBody}>{loadError}</Text>
            <Btn t="Retry" onPress={() => { void refreshPrices(); }} style={{ marginTop: 12 }} />
          </View>
        ) : null}
        {plansReady ? liveOffers.map((offer) => {
          const on = offer.id === selected?.id;
          const price = offer.recurring ? `${offer.priceString}/${offer.cadence}` : offer.priceString;
          const trial = offer.recurring ? (offer.trialDays ? `${offer.trialDays}-day free trial` : 'No free trial') : 'One-time purchase';
          return (
            <Pressable key={offer.id} onPress={() => setSelectedId(offer.id)} accessibilityRole="button" accessibilityState={{ selected: on }} style={[s.plan, on && s.planOn]}>
              <View style={{ flex: 1 }}>
                <Text style={s.planTitle}>{offer.title}{best === offer.id ? '  ·  Best value' : ''}</Text>
                <Text style={s.planMeta}>{trial}</Text>
              </View>
              <Text style={s.price}>{price}</Text>
            </Pressable>
          );
        }) : null}
        {plansReady && selected ? (
          <>
            <Text style={s.legal}>{selected.detail}</Text>
            <Text style={s.legal}>{renewalDisclosure(liveOffers)}</Text>
            <Btn t={busy ? 'Please wait…' : purchaseCta(selected, selected.priceString, selected.trialDays)} onPress={() => { void buy(); }} style={{ marginTop: 16 }} />
          </>
        ) : null}
        <Btn t="Restore Purchases" kind="ghost" onPress={() => { void onRestore(); }} style={{ marginTop: 10 }} />
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Not now" hitSlop={8} style={s.notNow}>
          <Text style={s.notNowText}>Not now</Text>
        </Pressable>
        <View style={s.links}>
          <Pressable onPress={() => open(TERMS_URL)} hitSlop={8} accessibilityRole="link"><Text style={s.link}>Terms of Use</Text></Pressable>
          <Text style={s.sep}>  ·  </Text>
          <Pressable onPress={() => open(PRIVACY_URL)} hitSlop={8} accessibilityRole="link"><Text style={s.link}>Privacy Policy</Text></Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  c: { flex: 1, backgroundColor: C.bg },
  close: { position: 'absolute', top: 54, right: 20, zIndex: 2, minHeight: 44, justifyContent: 'center' },
  closeText: { color: C.text, fontWeight: '800', fontSize: 16 },
  scroll: { paddingTop: 78, paddingHorizontal: 20, paddingBottom: 36 },
  kicker: { color: C.text, fontSize: 32, fontWeight: '900', paddingRight: 72 },
  lead: { color: C.dim, fontSize: 16, lineHeight: 22, marginTop: 6, marginBottom: 12 },
  point: { color: C.text, fontSize: 15, lineHeight: 22, marginBottom: 4 },
  status: { color: C.dim, textAlign: 'center', marginTop: 16, marginBottom: 8 },
  errorBox: { backgroundColor: C.card2, borderRadius: 16, padding: 16, marginTop: 12 },
  errorTitle: { color: C.text, fontWeight: '800', fontSize: 17, textAlign: 'center' },
  errorBody: { color: C.dim, fontSize: 14, lineHeight: 20, marginTop: 8, textAlign: 'center' },
  plan: { backgroundColor: C.card, borderRadius: 16, padding: 16, marginTop: 10, flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: 'transparent' },
  planOn: { borderColor: C.accent },
  planTitle: { color: C.text, fontSize: 17, fontWeight: '800' },
  planMeta: { color: C.dim, marginTop: 4 },
  price: { color: C.accent, fontWeight: '800', fontSize: 16, marginLeft: 12 },
  legal: { color: C.dim, fontSize: 12, lineHeight: 18, marginTop: 14, textAlign: 'center' },
  notNow: { alignItems: 'center', marginTop: 14, minHeight: 44, justifyContent: 'center' },
  notNowText: { color: C.text, fontWeight: '800', fontSize: 16 },
  links: { flexDirection: 'row', justifyContent: 'center', marginTop: 8 },
  link: { color: C.accent, fontSize: 13, fontWeight: '700' },
  sep: { color: C.dim, fontSize: 13 },
});