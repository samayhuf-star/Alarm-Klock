import React, { useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { shouldShowAds } from '../ad-gate';
import { trackAdEvent } from '../analytics';
import { bannerUnitId } from './config';
import { areAdsReady, preferNonPersonalizedAds, waitForAdsReady } from './init';

interface Props {
  /** Active Pro entitlement — when true, renders nothing. */
  entitled: boolean;
}

type BannerMod = {
  BannerAd: React.ComponentType<{
    unitId: string;
    size: string;
    requestOptions?: { requestNonPersonalizedAdsOnly?: boolean };
    onAdImpression?: () => void;
    ref?: React.Ref<{ load: () => void } | null>;
  }>;
  BannerAdSize: { LARGE_ANCHORED_ADAPTIVE_BANNER: string };
};

/**
 * Tasteful anchored adaptive banner for free users on main tabs.
 * Hidden immediately when Pro is active (purchase / restore).
 */
export function AdBanner({ entitled }: Props) {
  const show = shouldShowAds(entitled) && Platform.OS !== 'web';
  const [mod, setMod] = useState<BannerMod | null>(null);
  const bannerRef = useRef<{ load: () => void } | null>(null);

  useEffect(() => {
    if (!show) return;
    let cancelled = false;
    void (async () => {
      if (!areAdsReady()) await waitForAdsReady();
      if (cancelled || !areAdsReady()) return;
      try {
        const ads = await import('react-native-google-mobile-ads');
        if (cancelled) return;
        setMod({
          BannerAd: ads.BannerAd as unknown as BannerMod['BannerAd'],
          BannerAdSize: ads.BannerAdSize,
        });
      } catch {
        /* native module missing (Expo Go) — skip */
      }
    })();
    return () => { cancelled = true; };
  }, [show]);

  // iOS: WKWebView banners can go blank after suspend — reload on foreground.
  useEffect(() => {
    if (Platform.OS !== 'ios' || !mod || !show) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') bannerRef.current?.load();
    });
    return () => sub.remove();
  }, [mod, show]);

  if (!show || !mod) return null;

  const { BannerAd, BannerAdSize } = mod;
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <BannerAd
        ref={bannerRef}
        unitId={bannerUnitId()}
        size={BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{
          requestNonPersonalizedAdsOnly: preferNonPersonalizedAds(),
        }}
        onAdImpression={() => trackAdEvent('ad_impression_banner')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
});
