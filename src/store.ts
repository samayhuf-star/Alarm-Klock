import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alarm } from './types';
import { Streak } from './logic';
import { FlowStage } from './flow';
const K = 'alarms.v1';
const FLOW = 'flow.v1';
export async function loadAlarms(): Promise<Alarm[]> {
  try { return JSON.parse((await AsyncStorage.getItem(K)) || '[]'); } catch { return []; }
}
export async function saveAlarms(a: Alarm[]) { await AsyncStorage.setItem(K, JSON.stringify(a)); }
export async function loadStreak(): Promise<Streak> {
  try { return JSON.parse((await AsyncStorage.getItem('streak.v1')) || '{"count":0,"last":""}'); } catch { return { count: 0, last: '' }; }
}
export async function saveStreak(s: Streak) { await AsyncStorage.setItem('streak.v1', JSON.stringify(s)); }
export async function loadFlowStage(): Promise<FlowStage> {
  try {
    const v = await AsyncStorage.getItem(FLOW);
    if (v === 'onboarding' || v === 'app') return v;
    if (v === 'paywall') return 'app';
    if (v === 'first_paywall') return 'onboarding';
    return 'onboarding';
  } catch { return 'onboarding'; }
}
export async function saveFlowStage(stage: FlowStage) { await AsyncStorage.setItem(FLOW, stage); }