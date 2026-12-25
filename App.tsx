import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, FlatList, Switch, Alert, StyleSheet, AppState, Linking } from 'react-native';
import { StatusBar } from 'expo-status-bar'; import * as Notifications from 'expo-notifications';
import { Alarm } from './src/types'; import { loadAlarms, saveAlarms, loadStreak, saveStreak, loadFlowStage, saveFlowStage } from './src/store';
import { pendingNativeAlarmId } from './src/native';
import { initNotifications, scheduleAlarm, cancelAlarm, silenceFollowUps, nextRing } from './src/scheduler';
import { initPurchases, openCustomerCenter, purchasesReady, restore } from './src/purchases';
import { initOneSignal } from './src/onesignal';
import { ANDROID_FREE_WITH_ADS, BannerSlot, hasAllFeatures, initAds, maybeShowInterstitial, setAdsHidden, shouldHideAds } from './src/ads';
import { backupsPerAlarm, applyEdit, canAddAlarm, SLEEP_PRESETS, alarmFromDuration, isExpiredTemp, nextStreak, Streak } from './src/logic';
import { FlowStage, visibleFlow } from './src/flow';
import { PRIVACY_URL, TERMS_URL } from './src/legal';
import Edit from './src/Edit'; import Ring from './src/Ring'; import Onboarding from './src/Onboarding'; import Paywall from './src/Paywall'; import { C } from './src/theme';

const blank = (): Alarm => ({ id: String(Date.now()), hour: 7, minute: 0, label: '', enabled: true, days: [2, 3, 4, 5, 6], missions: ['math'], notifIds: [], gentle: true });

export default function App() {
  const [alarms, setAlarms] = useState<Alarm[]>([]); const [pro, setPro] = useState(false); const [proKnown, setProKnown] = useState(false);
  const [stage, setStage] = useState<FlowStage | 'loading'>('loading'); const [manualPaywall, setManualPaywall] = useState(false);
  const [editing, setEditing] = useState<{ a: Alarm; isNew: boolean } | null>(null); const [ringing, setRinging] = useState<Alarm | null>(null); const [test, setTest] = useState<Alarm | null>(null);
  const [ok, setOk] = useState(true); const [streak, setStreak] = useState<Streak>({ count: 0, last: '' });
  const paywallWait = React.useRef<((ok: boolean) => void) | null>(null);

  const persist = useCallback(async (next: Alarm[]) => { setAlarms(next); await saveAlarms(next); }, []);
  const solvedAt = React.useRef<Record<string, number>>({}); const ringingId = React.useRef<string | null>(null);
  const ring = useCallback((id?: string) => setAlarms((cur) => {
    const a = cur.find((x) => x.id === id); if (!a) return cur;
    if (ringingId.current === a.id) return cur; // already ringing
    if (Date.now() - (solvedAt.current[a.id] || 0) < 5 * 60000) return cur; // just solved: ignore leftover follow-ups
    ringingId.current = a.id; setRinging(a); return cur;
  }), []);

  const closeManual = (unlocked: boolean) => {
    setManualPaywall(false);
    const resolve = paywallWait.current; paywallWait.current = null; resolve?.(unlocked);
  };
  const openPaywall = () => {
    if (pro || ANDROID_FREE_WITH_ADS) return Promise.resolve(true); // Android: everything unlocked, never show a paywall
    return new Promise<boolean>((resolve) => { paywallWait.current = resolve; setManualPaywall(true); });
  };
  const finishOnboarding = useCallback(async () => {
    // Android is 100% free with ads: no paywall after onboarding.
    const next: FlowStage = pro || ANDROID_FREE_WITH_ADS ? 'app' : 'paywall';
    await saveFlowStage(next); setStage(next);
  }, [pro]);
  const enterApp = useCallback(async () => { await saveFlowStage('app'); setStage('app'); }, []);
  const unlockIntro = useCallback(async () => { setPro(true); await saveFlowStage('app'); setStage('app'); }, []);

  useEffect(() => {
    initOneSignal();
    if (ANDROID_FREE_WITH_ADS) setProKnown(true); else initPurchases((isPro) => { setPro(isPro); setProKnown(true); });
    initAds(); // Android only (no-op on iOS): real AdMob ads until the user buys Pro
    loadFlowStage().then(setStage);
    initNotifications().then(setOk); loadStreak().then(setStreak);
    loadAlarms().then(async (list) => {
      const live = list.filter((x) => !isExpiredTemp(x)); const out: Alarm[] = [];
      const backups = backupsPerAlarm(live); for (const x of live) out.push(x.enabled ? { ...x, notifIds: await scheduleAlarm(x, { backups }) } : x); // re-arm everything on launch
      for (const x of list.filter((y) => isExpiredTemp(y))) await cancelAlarm(x);
      setAlarms(out); saveAlarms(out);
    });
    // A native (AlarmKit) ring opened the app: reconcile on launch and on every return to foreground.
    const syncNative = () => pendingNativeAlarmId().then((id) => id && setTimeout(() => ring(id), 400));
    syncNative(); const appSub = AppState.addEventListener('change', (st) => { if (st === 'active') syncNative(); });
    const r = Notifications.addNotificationResponseReceivedListener((x) => ring(x.notification.request.content.data?.alarmId as string));
    const f = Notifications.addNotificationReceivedListener((x) => ring(x.request.content.data?.alarmId as string));
    Notifications.getLastNotificationResponseAsync().then((x) => x && ring(x.notification.request.content.data?.alarmId as string));
    return () => { r.remove(); f.remove(); appSub.remove(); };
  }, []);

  useEffect(() => { setAdsHidden(shouldHideAds(pro)); }, [pro]); // Pro stops every ad at once

  useEffect(() => {
    if (stage === 'paywall' && pro) { saveFlowStage('app').then(() => setStage('app')); }
  }, [stage, pro]);

  const save = async (a: Alarm, isNew: boolean) => {
    if (isNew && !canAddAlarm(alarms.filter((x) => !x.temp).length, hasAllFeatures(pro))) { if (!(await openPaywall())) return; }
    const edited = applyEdit(a); // sleep timers: recompute the exact fire time from the edited hour:minute
    const next = isNew ? [...alarms, edited] : alarms.map((x) => (x.id === a.id ? edited : x));
    const ids = await scheduleAlarm({ ...edited, notifIds: a.notifIds }, { backups: backupsPerAlarm(next) });
    const saved = { ...edited, notifIds: ids };
    await persist(isNew ? [...alarms, saved] : alarms.map((x) => (x.id === a.id ? saved : x))); setEditing(null); maybeShowInterstitial();
  };
  const toggle = async (a: Alarm, enabled: boolean) => { const n = { ...a, enabled }; n.notifIds = await scheduleAlarm(n, { backups: backupsPerAlarm(alarms.map((x) => (x.id === a.id ? n : x))) }); await persist(alarms.map((x) => (x.id === a.id ? n : x))); };
  const del = (a: Alarm) => Alert.alert('Delete alarm?', 'This cannot be undone.', [{ text: 'Keep', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { await cancelAlarm(a); await persist(alarms.filter((x) => x.id !== a.id)); setEditing(null); } }]);
  const solved = async () => {
    if (!ringing) return; const r = ringing; solvedAt.current[r.id] = Date.now(); ringingId.current = null; setRinging(null); // stop at once, clean up after
    await silenceFollowUps(r);
    if (r.temp || r.days.length === 0) { const rest = alarms.filter((x) => x.id !== r.id || (!r.temp && r.days.length > 0)); await persist(r.temp ? rest : alarms.map((x) => (x.id === r.id ? { ...x, enabled: false, notifIds: [] } : x))); }
    else { const ids = await scheduleAlarm(r, { skipTodayFollowUps: true, backups: backupsPerAlarm(alarms) }); await persist(alarms.map((x) => (x.id === r.id ? { ...x, notifIds: ids } : x))); }
    const ns = nextStreak(streak); setStreak(ns); await saveStreak(ns);
  };
  const onRestore = async () => {
    try {
      if (!purchasesReady()) { Alert.alert('Purchases unavailable', 'The store is not connected yet.'); return; }
      const unlocked = await restore();
      if (unlocked) setPro(true);
      else Alert.alert('No purchases found', 'This store account has no Alarm Klock Pro purchase to restore.');
    } catch (e) { Alert.alert('Restore failed', e instanceof Error ? e.message : 'Restore did not finish.'); }
  };
  const startSleep = (p: (typeof SLEEP_PRESETS)[number]) => {
    const t = alarmFromDuration(p.label, p.minutes);
    const at = `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`;
    Alert.alert(`${p.emoji} ${p.label}`, `Wake you at ${at}. You will have to finish a mission to stop it.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Start', onPress: async () => { const ids = await scheduleAlarm(t, { backups: backupsPerAlarm([...alarms, t]) }); await persist([...alarms, { ...t, notifIds: ids }]); } }]);
  };
  if (test) return <Ring alarm={test} preview onSolved={() => setTest(null)} />;
  if (ringing) return <Ring alarm={ringing} onSolved={solved} />;
  const flow = stage === 'loading' ? 'loading' : visibleFlow(stage, pro || ANDROID_FREE_WITH_ADS);
  if (flow === 'loading' || (stage === 'paywall' && !proKnown)) return <View style={s.c}><StatusBar style="light" /><Text style={s.h}>Alarm Klock</Text></View>;
  if (flow === 'onboarding') return <Onboarding onDone={finishOnboarding} />;
  if (flow === 'paywall' && !ANDROID_FREE_WITH_ADS) return <Paywall onClose={enterApp} onUnlocked={unlockIntro} />;
  const editor = editing ? <Edit initial={editing.a} pro={hasAllFeatures(pro)} onSave={(a) => save(a, editing.isNew)} onCancel={() => setEditing(null)} onDelete={editing.isNew ? undefined : () => del(editing.a)} onNeedPro={() => { void openPaywall(); }} onTest={setTest} /> : null;

  const home = (<View style={s.c}><StatusBar style="light" />
    <Text style={s.h}>Alarm Klock</Text><Text style={s.sub}>{ANDROID_FREE_WITH_ADS ? 'Free · all features unlocked' : pro ? 'Pro unlocked' : 'Free plan · try Pro free for 7 days'}{streak.count > 0 ? `  ·  🔥 ${streak.count}-day streak` : ''}</Text>
    {!ok && <Text style={s.warn}>Notifications are off. Alarms cannot ring until you allow them in Settings.</Text>}
    <FlatList data={alarms}
      ListHeaderComponent={<View style={{ marginBottom: 14 }}><Text style={{ color: C.dim, fontWeight: '700', marginBottom: 8 }}>Sleep timer (tap to start)</Text>
        <FlatList horizontal showsHorizontalScrollIndicator={false} data={SLEEP_PRESETS} keyExtractor={(p) => p.id} renderItem={({ item: p }) => (
          <Pressable onPress={() => startSleep(p)} style={s.chip}><Text style={{ fontSize: 22 }}>{p.emoji}</Text><Text style={{ color: C.text, fontWeight: '800' }}>{p.minutes < 60 ? `${p.minutes}m` : `${p.minutes / 60}h`}</Text><Text style={{ color: C.dim, fontSize: 11 }}>{p.label}</Text></Pressable>)} /></View>} keyExtractor={(a) => a.id} contentContainerStyle={{ paddingBottom: 120 }}
      ListEmptyComponent={<Text style={{ color: C.dim, textAlign: 'center', marginTop: 60 }}>No alarms yet. Tap + to add one.</Text>}
      ListFooterComponent={<View style={{ marginTop: 16, paddingHorizontal: 8 }}>
        {!ANDROID_FREE_WITH_ADS && <Text style={{ color: C.dim, fontSize: 12, textAlign: 'center', lineHeight: 17 }}>Weekly, Monthly, and Yearly Pro include a 7-day free trial, then renew automatically at the price shown on the Pro screen until you cancel. Cancel any time in your Apple ID or Google Play subscription settings, at least 24 hours before the period ends. Lifetime is a one-time purchase and does not renew.</Text>}
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 8 }}>
          <Pressable onPress={() => Linking.openURL(TERMS_URL)} hitSlop={8}><Text style={{ color: C.accent, fontSize: 12, fontWeight: '700' }}>Terms of Use</Text></Pressable>
          <Text style={{ color: C.dim, fontSize: 12 }}>  ·  </Text>
          <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={8}><Text style={{ color: C.accent, fontSize: 12, fontWeight: '700' }}>Privacy Policy</Text></Pressable></View></View>}
      renderItem={({ item: a }) => (<Pressable onPress={() => setEditing({ a, isNew: false })} style={s.card}>
        <View style={{ flex: 1 }}><Text style={[s.t, !a.enabled && { color: C.dim }]}>{String(a.hour).padStart(2, '0')}:{String(a.minute).padStart(2, '0')}</Text>
          <Text style={s.lab}>{a.label || 'Alarm'} · {a.missions.length} mission{a.missions.length === 1 ? '' : 's'}{a.enabled ? ' · ' + nextRing(a) : ''}</Text></View>
        <Switch value={a.enabled} onValueChange={(v) => toggle(a, v)} trackColor={{ true: C.accent }} /></Pressable>)} />
    <View style={s.bar}>
      {!ANDROID_FREE_WITH_ADS && <Pressable onPress={() => (pro ? openCustomerCenter() : void openPaywall())} style={s.ghost}><Text style={{ color: C.text, fontWeight: '700' }}>{pro ? 'Manage' : 'Go Pro'}</Text></Pressable>}
      <Pressable onPress={() => setEditing({ a: blank(), isNew: true })} style={s.fab}><Text style={{ fontSize: 34, color: '#1a1200', fontWeight: '800' }}>+</Text></Pressable>
      {!ANDROID_FREE_WITH_ADS && <Pressable onPress={onRestore} style={s.ghost}><Text style={{ color: C.text, fontWeight: '700' }}>Restore</Text></Pressable>}</View>
  </View>);
  return <View style={{ flex: 1 }}><View style={{ flex: 1 }}>{editor ?? home}</View><BannerSlot />{manualPaywall && !ANDROID_FREE_WITH_ADS ? <View style={StyleSheet.absoluteFill}><Paywall onClose={() => closeManual(false)} onUnlocked={() => { setPro(true); closeManual(true); }} /></View> : null}</View>;
}
const s = StyleSheet.create({ c: { flex: 1, backgroundColor: C.bg, paddingTop: 70, paddingHorizontal: 20 }, h: { color: C.text, fontSize: 34, fontWeight: '900' }, sub: { color: C.accent, marginBottom: 16, fontWeight: '700' },
  warn: { color: C.accent2, marginBottom: 12 }, card: { backgroundColor: C.card, borderRadius: 20, padding: 18, marginBottom: 12, flexDirection: 'row', alignItems: 'center' },
  t: { color: C.text, fontSize: 40, fontWeight: '900' }, lab: { color: C.dim, marginTop: 2 },
  bar: { position: 'absolute', bottom: 34, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chip: { backgroundColor: C.card, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 14, marginRight: 10, alignItems: 'center', minWidth: 84 },
  fab: { width: 68, height: 68, borderRadius: 34, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }, ghost: { backgroundColor: C.card2, paddingVertical: 14, paddingHorizontal: 20, borderRadius: 16 } });
