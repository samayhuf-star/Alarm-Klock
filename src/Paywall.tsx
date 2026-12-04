import React, { useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { PurchasesPackage } from 'react-native-purchases';
import { PRIVACY_URL, TERMS_URL } from './legal';
import { Btn } from './missions/ui';
import { PAYWALL_CLOSE_DELAY_MS, PRO_POINTS } from './flow';
import { bestValuePlanId, buildPlanOffers, offersForVariant, PaywallVariant, PlanId, PlanOffer, purchaseCta, renewalDisclosure } from './pricing';
import { loadPlanOffers, purchasePackage, purchasesReady, restore } from './purchases';
import { C } from './theme';

export default function Paywall({ onClose, onUnlocked, variant = 'main' }: { onClose: () => void; onUnlocked: () => void; variant?: PaywallVariant }) {
  const [allOffers, setOffers] = useState<PlanOffer[]>(() => buildPlanOffers([]));
  const offers = offersForVariant(allOffers, variant);
  const [selectedId, setSelectedId] = useState<PlanId>(variant === 'lifetime' ? 'lifetime' : 'yearly');
  const [canClose, setCanClose] = useState(false);
  useEffect(() => { const t = setTimeout(() => setCanClose(true), PAYWALL_CLOSE_DELAY_MS); return () => clearTimeout(t); }, []);
  const [busy, setBusy] = useState(false);
  const [loadingPrices, setLoadingPrices] = useState(() => purchasesReady());
  const packages = useRef(new Map<PlanId, PurchasesPackage>());

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canClose) onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose, canClose]);

  useEffect(() => {
    if (!purchasesReady()) return;
    let live = true;
    loadPlanOffers().then((loaded) => {
      if (!live) return;
      setOffers(loaded.offers);
      packages.current = loaded.packages;
      setLoadingPrices(false);
    }).catch(() => { if (live) setLoadingPrices(false); });
    return () => { live = false; };
  }, []);

  const selected = offers.find((o) => o.id === selectedId) ?? offers[0];
  const best = bestValuePlanId(offers);
  const open = (url: string) => { Linking.openURL(url).catch(() => {}); };

  const buy = async () => {
    if (busy || loadingPrices) return;
    const pkg = packages.current.get(selected.id);
    if (!pkg || !purchasesReady()) {
      Alert.alert('Purchases unavailable', 'The store is not ready yet. You can close this screen and keep using the free plan.');
      return;
    }
    setBusy(true);
    try {
      const ok = await purchasePackage(pkg);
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
      {canClose ? (
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={14} style={s.close}>
          <Text style={s.closeText}>✕</Text>
        </Pressable>
      ) : null}
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <Text style={s.kicker}>{variant === 'lifetime' ? 'Pro for life' : 'Alarm Klock Pro'}</Text>
        <Text style={s.lead}>{variant === 'lifetime' ? 'Pay once and stop renewing. Cancel your current plan in your store settings after you upgrade.' : 'Unlimited alarms and every wake-up mission.'}</Text>
        {variant === 'main' ? PRO_POINTS.map((point) => <Text key={point} style={s.point}>• {point}</Text>) : null}
        {offers.map((offer) => {
          const on = offer.id === selected.id;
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
        })}
        <Text style={s.legal}>{selected.detail}</Text>
        <Text style={s.legal}>{variant === 'lifetime' ? 'Lifetime is a one-time purchase charged to your Apple ID. It does not renew.' : renewalDisclosure(offers, Platform.OS === 'android' ? 'android' : 'ios')}</Text>
        <Btn t={busy || loadingPrices ? 'Please wait…' : purchaseCta(selected, selected.priceString, selected.trialDays)} onPress={() => { void buy(); }} style={{ marginTop: 16 }} />
        <Btn t="Restore Purchases" kind="ghost" onPress={() => { void onRestore(); }} style={{ marginTop: 10 }} />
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
  closeText: { color: C.dim, fontWeight: '700', fontSize: 18 },
  scroll: { paddingTop: 78, paddingHorizontal: 20, paddingBottom: 36 },
  kicker: { color: C.text, fontSize: 32, fontWeight: '900', paddingRight: 72 },
  lead: { color: C.dim, fontSize: 16, lineHeight: 22, marginTop: 6, marginBottom: 12 },
  point: { color: C.text, fontSize: 15, lineHeight: 22, marginBottom: 4 },
  plan: { backgroundColor: C.card, borderRadius: 16, padding: 16, marginTop: 10, flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: 'transparent' },
  planOn: { borderColor: C.accent },
  planTitle: { color: C.text, fontSize: 17, fontWeight: '800' },
  planMeta: { color: C.dim, marginTop: 4 },
  price: { color: C.accent, fontWeight: '800', fontSize: 16, marginLeft: 12 },
  legal: { color: C.dim, fontSize: 12, lineHeight: 18, marginTop: 14, textAlign: 'center' },
  links: { flexDirection: 'row', justifyContent: 'center', marginTop: 8 },
  link: { color: C.accent, fontSize: 13, fontWeight: '700' },
  sep: { color: C.dim, fontSize: 13 },
});
