import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, FlatList, Switch, Alert, StyleSheet, AppState, Linking } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Alarm } from './src/types';
import { loadAlarms, saveAlarms, loadStreak, saveStreak, loadFlowStage, saveFlowStage } from './src/store';
import { pendingNativeAlarmId } from './src/native';
import { initNotifications, scheduleAlarm, cancelAlarm, silenceFollowUps, nextRing } from './src/scheduler';
import { hasStorePremium, initPurchases, openSubscriptionManagement, purchasesReady, restore } from './src/purchases';
import { computePremiumAccess } from './src/premium';
import { configureAnalyticsFromBuild, trackAnalytics, type PaywallPlacement } from './src/analytics';
import { initOneSignal } from './src/onesignal';
import { initAds } from './src/ads/init';
import { loadAdRemoteConfig } from './src/ads/remoteConfig';
import { loadAdSessionState, markAdSessionCompleted } from './src/ads/session';
import { setAdContext } from './src/ads/fullscreen';
import { maybeShowInterstitial, preloadInterstitial } from './src/ads/interstitial';
import { maybeShowAppOpen, preloadAppOpen } from './src/ads/appOpen';
import { rewardedOfferAvailable, showRewardedAd } from './src/ads/rewarded';
import { grantRewardUnlock, useRewardUnlock } from './src/ads/rewardUnlock';
import { AdBanner } from './src/ads/AdBanner';
import { NativeAdCard } from './src/ads/NativeAdCard';
import { remindersEnabled, setRemindersEnabled, syncReminders } from './src/reminders';
import { backupsPerAlarm, applyEdit, canAddAlarm, SLEEP_PRESETS, alarmFromDuration, isExpiredTemp, nextStreak, Streak } from './src/logic';
import { FlowStage, visibleFlow } from './src/flow';
import { PRIVACY_URL, TERMS_URL } from './src/legal';
import { isLifetimeTrialActive, isLifetimeTrialExpired } from './src/lifetime-trial';
import {
  markAutomaticPaywallShown,
  peekAutomaticPaywallReason,
  recordPaywallKeyAction,
} from './src/paywall-gate';
import type { PlanId } from './src/pricing';
import Edit from './src/Edit';
import Ring from './src/Ring';
import Onboarding from './src/Onboarding';
import Paywall from './src/Paywall';
import { C } from './src/theme';

const blank = (): Alarm => ({ id: String(Date.now()), hour: 7, minute: 0, label: '', enabled: true, days: [2, 3, 4, 5, 6], missions: ['math'], notifIds: [], gentle: true });

type PaywallOverlay = {
  placement: PaywallPlacement;
  initialPlanId?: PlanId;
  markAutomatic?: boolean;
};

export default function App() {
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [pro, setPro] = useState(false);
  const [proKnown, setProKnown] = useState(false);
  const [stage, setStage] = useState<FlowStage | 'loading'>('loading');
  const [overlay, setOverlay] = useState<PaywallOverlay | null>(null);
  const [editing, setEditing] = useState<{ a: Alarm; isNew: boolean } | null>(null);
  const [ringing, setRinging] = useState<Alarm | null>(null);
  const [test, setTest] = useState<Alarm | null>(null);
  const [ok, setOk] = useState(true);
  const [streak, setStreak] = useState<Streak>({ count: 0, last: '' });
  const paywallWait = useRef<((ok: boolean) => void) | null>(null);
  const autoGateChecked = useRef(false);
  const [reminders, setReminders] = useState(true);
  const rewardUnlocked = useRewardUnlock('pro_missions');
  const stageRef = useRef<FlowStage | 'loading'>('loading');
  const proRef = useRef(false);

  const syncPremium = useCallback(async () => {
    const access = await computePremiumAccess();
    setPro(access);
    return access;
  }, []);

  const persist = useCallback(async (next: Alarm[]) => { setAlarms(next); await saveAlarms(next); }, []);
  const solvedAt = useRef<Record<string, number>>({});
  const ringingId = useRef<string | null>(null);
  const ring = useCallback((id?: string) => setAlarms((cur) => {
    const a = cur.find((x) => x.id === id);
    if (!a) return cur;
    if (ringingId.current === a.id) return cur;
    if (Date.now() - (solvedAt.current[a.id] || 0) < 5 * 60000) return cur;
    ringingId.current = a.id;
    setRinging(a);
    return cur;
  }), []);

  const closeOverlay = useCallback(async (unlocked: boolean) => {
    const mark = overlay?.markAutomatic;
    setOverlay(null);
    const resolve = paywallWait.current;
    paywallWait.current = null;
    if (mark) await markAutomaticPaywallShown();
    if (unlocked) await syncPremium();
    resolve?.(unlocked);
  }, [overlay?.markAutomatic, syncPremium]);

  const openPaywall = useCallback((placement: 'settings' | 'usage') => {
    if (pro) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      paywallWait.current = resolve;
      setOverlay({ placement: { context: placement } });
    });
  }, [pro]);

  const finishOnboarding = useCallback(async () => {
    void trackAnalytics({ name: 'onboarding_complete' });
    await saveFlowStage('paywall');
    setStage('paywall');
  }, []);

  const enterAppFromPaywall = useCallback(async () => {
    await saveFlowStage('app');
    setStage('app');
    await markAutomaticPaywallShown();
  }, []);

  const unlockPro = useCallback(async () => {
    await syncPremium();
    await saveFlowStage('app');
    setStage('app');
    await markAutomaticPaywallShown();
  }, [syncPremium]);

  const bumpKeyAction = useCallback(async () => {
    if (pro) return;
    await recordPaywallKeyAction();
    const storePaid = purchasesReady() ? await hasStorePremium() : false;
    const reason = await peekAutomaticPaywallReason(storePaid);
    if (reason === 'usage') setOverlay({ placement: { context: 'usage' }, markAutomatic: true });
  }, [pro]);

  useEffect(() => {
    loadAdRemoteConfig();
    void loadAdSessionState();
    configureAnalyticsFromBuild(!!Constants.expoConfig?.extra?.firebaseEnabled);
    void trackAnalytics({ name: 'app_open' });
    initOneSignal();
    initPurchases(async (storePro) => {
      const trial = await isLifetimeTrialActive();
      setPro(storePro || trial);
      setProKnown(true);
    });
    loadFlowStage().then(setStage);
    initNotifications().then((granted) => { setOk(granted); void syncReminders(); });
    remindersEnabled().then(setReminders);
    loadStreak().then(setStreak);
    loadAlarms().then(async (list) => {
      const live = list.filter((x) => !isExpiredTemp(x));
      const out: Alarm[] = [];
      const backups = backupsPerAlarm(live);
      for (const x of live) out.push(x.enabled ? { ...x, notifIds: await scheduleAlarm(x, { backups }) } : x);
      for (const x of list.filter((y) => isExpiredTemp(y))) await cancelAlarm(x);
      setAlarms(out);
      saveAlarms(out);
    });
    const syncNative = () => pendingNativeAlarmId().then((id) => id && setTimeout(() => ring(id), 400));
    syncNative();
    const appSub = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        syncNative();
        if (stageRef.current === 'app' && !proRef.current) void maybeShowAppOpen();
      } else if (st === 'background') void markAdSessionCompleted();
    });
    const r = Notifications.addNotificationResponseReceivedListener((x) => ring(x.notification.request.content.data?.alarmId as string));
    const f = Notifications.addNotificationReceivedListener((x) => ring(x.request.content.data?.alarmId as string));
    Notifications.getLastNotificationResponseAsync().then((x) => x && ring(x.notification.request.content.data?.alarmId as string));
    return () => { r.remove(); f.remove(); appSub.remove(); };
  }, [ring]);

  useEffect(() => {
    stageRef.current = stage;
    proRef.current = pro;
    setAdContext({
      entitled: pro,
      onboarding: stage !== 'app',
      paywallVisible: !!overlay || stage === 'paywall',
      alarmActive: !!ringing || !!test,
    });
  }, [stage, pro, overlay, ringing, test]);

  // Ads (ATT + UMP consent, then SDK init) only start once the user is in the app and not Pro.
  useEffect(() => {
    if (stage !== 'app' || !proKnown || pro) return;
    initAds();
    preloadInterstitial(false);
    preloadAppOpen(false);
  }, [stage, proKnown, pro]);

  useEffect(() => {
    if ((stage === 'onboarding' || stage === 'paywall') && pro) saveFlowStage('app').then(() => setStage('app'));
  }, [stage, pro]);

  useEffect(() => {
    if (stage !== 'app' || pro || !proKnown || overlay || autoGateChecked.current) return;
    autoGateChecked.current = true;
    void (async () => {
      const storePaid = purchasesReady() ? await hasStorePremium() : false;
      if (await isLifetimeTrialExpired() && !storePaid) {
        setOverlay({ placement: { context: 'daily' }, initialPlanId: 'lifetime', markAutomatic: true });
        return;
      }
      const reason = await peekAutomaticPaywallReason(storePaid);
      if (reason) setOverlay({ placement: { context: reason }, markAutomatic: true });
    })();
  }, [stage, pro, proKnown, overlay]);

  const save = async (a: Alarm, isNew: boolean) => {
    if (isNew && !canAddAlarm(alarms.filter((x) => !x.temp).length, pro)) {
      if (!(await openPaywall('usage'))) return;
    }
    const edited = applyEdit(a);
    const next = isNew ? [...alarms, edited] : alarms.map((x) => (x.id === a.id ? edited : x));
    const ids = await scheduleAlarm({ ...edited, notifIds: a.notifIds }, { backups: backupsPerAlarm(next) });
    const saved = { ...edited, notifIds: ids };
    await persist(isNew ? [...alarms, saved] : alarms.map((x) => (x.id === a.id ? saved : x)));
    setEditing(null);
    void bumpKeyAction();
    void maybeShowInterstitial(pro);
  };

  const toggle = async (a: Alarm, enabled: boolean) => {
    const n = { ...a, enabled };
    n.notifIds = await scheduleAlarm(n, { backups: backupsPerAlarm(alarms.map((x) => (x.id === a.id ? n : x))) });
    await persist(alarms.map((x) => (x.id === a.id ? n : x)));
    if (enabled) void bumpKeyAction();
  };

  const del = (a: Alarm) => Alert.alert('Delete alarm?', 'This cannot be undone.', [{ text: 'Keep', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { await cancelAlarm(a); await persist(alarms.filter((x) => x.id !== a.id)); setEditing(null); } }]);

  const solved = async () => {
    if (!ringing) return;
    const r = ringing;
    solvedAt.current[r.id] = Date.now();
    ringingId.current = null;
    setRinging(null);
    await silenceFollowUps(r);
    if (r.temp || r.days.length === 0) {
      const rest = alarms.filter((x) => x.id !== r.id || (!r.temp && r.days.length > 0));
      await persist(r.temp ? rest : alarms.map((x) => (x.id === r.id ? { ...x, enabled: false, notifIds: [] } : x)));
    } else {
      const ids = await scheduleAlarm(r, { skipTodayFollowUps: true, backups: backupsPerAlarm(alarms) });
      await persist(alarms.map((x) => (x.id === r.id ? { ...x, notifIds: ids } : x)));
    }
    const ns = nextStreak(streak);
    setStreak(ns);
    await saveStreak(ns);
    void bumpKeyAction();
  };

  const onNeedProMission = async () => {
    if (!rewardedOfferAvailable(pro)) { void openPaywall('usage'); return; }
    Alert.alert('Pro mission', 'Watch a short ad to unlock all Pro missions for 24 hours, or go Pro to unlock them for good.', [
      { text: 'Not now', style: 'cancel' },
      { text: 'Go Pro', onPress: () => { void openPaywall('usage'); } },
      {
        text: 'Watch ad',
        onPress: async () => {
          const r = await showRewardedAd(pro);
          if (r === 'earned') { await grantRewardUnlock('pro_missions'); Alert.alert('Unlocked', 'Pro missions are unlocked for 24 hours.'); }
          else if (r === 'unavailable') Alert.alert('No ad available', 'Try again in a moment, or go Pro.');
        },
      },
    ]);
  };

  const toggleReminders = async (on: boolean) => {
    setReminders(on);
    void trackAnalytics({ name: 'reminders_toggle', enabled: on });
    await setRemindersEnabled(on);
  };

  const onRestore = async () => {
    try {
      if (!purchasesReady()) { Alert.alert('Purchases unavailable', 'The store is not connected yet.'); return; }
      const unlocked = await restore();
      if (unlocked) await syncPremium();
      else Alert.alert('No purchases found', 'This store account has no Alarm Klock Pro purchase to restore.');
    } catch (e) { Alert.alert('Restore failed', e instanceof Error ? e.message : 'Restore did not finish.'); }
  };

  const startSleep = (p: (typeof SLEEP_PRESETS)[number]) => {
    const t = alarmFromDuration(p.label, p.minutes);
    const at = `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`;
    Alert.alert(`${p.emoji} ${p.label}`, `Wake you at ${at}. You will have to finish a mission to stop it.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Start',
        onPress: async () => {
          const ids = await scheduleAlarm(t, { backups: backupsPerAlarm([...alarms, t]) });
          await persist([...alarms, { ...t, notifIds: ids }]);
          void bumpKeyAction();
        },
      },
    ]);
  };

  if (test) return <Ring alarm={test} preview onSolved={() => setTest(null)} />;
  if (ringing) return <Ring alarm={ringing} onSolved={solved} />;

  const flow = stage === 'loading' ? 'loading' : visibleFlow(stage, pro);
  if (flow === 'loading' || ((stage === 'onboarding' || stage === 'paywall') && !proKnown)) {
    return <View style={s.c}><StatusBar style="light" /><Text style={s.h}>Alarm Klock</Text></View>;
  }
  if (flow === 'onboarding') return <Onboarding onDone={finishOnboarding} />;
  if (flow === 'paywall') {
    return (
      <Paywall
        placement={{ context: 'post_onboarding' }}
        onClose={() => { void enterAppFromPaywall(); }}
        onUnlocked={() => { void unlockPro(); }}
      />
    );
  }

  const editor = editing ? (
    <Edit
      initial={editing.a}
      pro={pro || rewardUnlocked}
      onSave={(a) => save(a, editing.isNew)}
      onCancel={() => setEditing(null)}
      onDelete={editing.isNew ? undefined : () => del(editing.a)}
      onNeedPro={() => { void onNeedProMission(); }}
      onTest={setTest}
    />
  ) : null;

  const home = (
    <View style={s.c}>
      <StatusBar style="light" />
      <Text style={s.h}>Alarm Klock</Text>
      <Text style={s.sub}>
        {pro ? 'Pro unlocked' : 'Free plan · Yearly Pro includes a 7-day free trial'}
        {streak.count > 0 ? `  ·  🔥 ${streak.count}-day streak` : ''}
      </Text>
      {!ok && <Text style={s.warn}>Notifications are off. Alarms cannot ring until you allow them in Settings.</Text>}
      <FlatList
        data={alarms}
        ListHeaderComponent={
          <View style={{ marginBottom: 14 }}>
            <Text style={{ color: C.dim, fontWeight: '700', marginBottom: 8 }}>Sleep timer (tap to start)</Text>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={SLEEP_PRESETS}
              keyExtractor={(p) => p.id}
              renderItem={({ item: p }) => (
                <Pressable onPress={() => startSleep(p)} style={s.chip}>
                  <Text style={{ fontSize: 22 }}>{p.emoji}</Text>
                  <Text style={{ color: C.text, fontWeight: '800' }}>{p.minutes < 60 ? `${p.minutes}m` : `${p.minutes / 60}h`}</Text>
                  <Text style={{ color: C.dim, fontSize: 11 }}>{p.label}</Text>
                </Pressable>
              )}
            />
          </View>
        }
        keyExtractor={(a) => a.id}
        contentContainerStyle={{ paddingBottom: pro ? 120 : 190 }}
        ListEmptyComponent={<Text style={{ color: C.dim, textAlign: 'center', marginTop: 60 }}>No alarms yet. Tap + to add one.</Text>}
        ListFooterComponent={
          <View style={{ marginTop: 16, paddingHorizontal: 8 }}>
            {!pro ? <NativeAdCard entitled={pro} /> : null}
            <View style={s.setting}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.text, fontWeight: '700' }}>Daily reminders</Text>
                <Text style={{ color: C.dim, fontSize: 12 }}>Up to 3 helpful notifications a day. Alarms are not affected.</Text>
              </View>
              <Switch value={reminders} onValueChange={toggleReminders} trackColor={{ true: C.accent }} />
            </View>
            <Text style={{ color: C.dim, fontSize: 12, textAlign: 'center', lineHeight: 17 }}>
              Weekly and Monthly renew at the price shown on the Pro screen. Yearly includes a 7-day free trial for eligible new subscribers, then renews automatically until you cancel. Cancel in your Apple ID settings at least 24 hours before a period ends. Lifetime is a one-time purchase after an optional 7-day in-app trial.
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 8 }}>
              <Pressable onPress={() => Linking.openURL(TERMS_URL)} hitSlop={8}><Text style={{ color: C.accent, fontSize: 12, fontWeight: '700' }}>Terms of Use</Text></Pressable>
              <Text style={{ color: C.dim, fontSize: 12 }}>  ·  </Text>
              <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={8}><Text style={{ color: C.accent, fontSize: 12, fontWeight: '700' }}>Privacy Policy</Text></Pressable>
            </View>
          </View>
        }
        renderItem={({ item: a }) => (
          <Pressable onPress={() => setEditing({ a, isNew: false })} style={s.card}>
            <View style={{ flex: 1 }}>
              <Text style={[s.t, !a.enabled && { color: C.dim }]}>{String(a.hour).padStart(2, '0')}:{String(a.minute).padStart(2, '0')}</Text>
              <Text style={s.lab}>{a.label || 'Alarm'} · {a.missions.length} mission{a.missions.length === 1 ? '' : 's'}{a.enabled ? ` · ${nextRing(a)}` : ''}</Text>
            </View>
            <Switch value={a.enabled} onValueChange={(v) => toggle(a, v)} trackColor={{ true: C.accent }} />
          </Pressable>
        )}
      />
      {!pro ? <View style={s.banner} pointerEvents="box-none"><AdBanner entitled={pro} /></View> : null}
      <View style={s.bar}>
        <Pressable onPress={() => (pro ? openSubscriptionManagement() : void openPaywall('settings'))} style={s.ghost}>
          <Text style={{ color: C.text, fontWeight: '700' }}>{pro ? 'Manage' : 'Go Pro'}</Text>
        </Pressable>
        <Pressable onPress={() => setEditing({ a: blank(), isNew: true })} style={s.fab}>
          <Text style={{ fontSize: 34, color: '#1a1200', fontWeight: '800' }}>+</Text>
        </Pressable>
        <Pressable onPress={onRestore} style={s.ghost}><Text style={{ color: C.text, fontWeight: '700' }}>Restore</Text></Pressable>
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      {editor ?? home}
      {overlay ? (
        <View style={StyleSheet.absoluteFill}>
          <Paywall
            key={`${overlay.placement.context}:${overlay.initialPlanId ?? 'default'}`}
            placement={overlay.placement}
            initialPlanId={overlay.initialPlanId}
            onClose={() => { void closeOverlay(false); }}
            onUnlocked={() => { void closeOverlay(true); }}
          />
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  c: { flex: 1, backgroundColor: C.bg, paddingTop: 70, paddingHorizontal: 20 },
  h: { color: C.text, fontSize: 34, fontWeight: '900' },
  sub: { color: C.accent, marginBottom: 16, fontWeight: '700' },
  warn: { color: C.accent2, marginBottom: 12 },
  card: { backgroundColor: C.card, borderRadius: 20, padding: 18, marginBottom: 12, flexDirection: 'row', alignItems: 'center' },
  t: { color: C.text, fontSize: 40, fontWeight: '900' },
  lab: { color: C.dim, marginTop: 2 },
  banner: { position: 'absolute', bottom: 108, left: 0, right: 0, alignItems: 'center' },
  setting: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 14 },
  bar: { position: 'absolute', bottom: 34, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chip: { backgroundColor: C.card, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 14, marginRight: 10, alignItems: 'center', minWidth: 84 },
  fab: { width: 68, height: 68, borderRadius: 34, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  ghost: { backgroundColor: C.card2, paddingVertical: 14, paddingHorizontal: 20, borderRadius: 16 },
});