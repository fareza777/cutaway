/**
 * Settings: language, appearance, 3D graphics quality, tactile feedback,
 * Remove Ads IAP, data controls, and About Cutaway / F7 Developer.
 */

import { useEffect, useState } from 'react';
import Constants from 'expo-constants';
import { Linking, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import type { QualityPreset } from '@/engine/RenderScale';
import { LOCALES, type Locale } from '@/i18n/strings';
import { useColors, useLocale, useReadableAccent, useSettings, useT, useThemeMode } from '@/state/settings';
import { useFavourites } from '@/state/favorites';
import { useProgress } from '@/state/progress';
import { GhostButton, Label, PrimaryButton, Text, Touchable } from '@/ui/primitives';
import { alpha, radius, space } from '@/ui/theme';
import { loadRemoveAdsProduct, purchaseRemoveAds, restoreRemoveAds } from '@/monetization/billing';
import { AdFreeOffer } from '@/monetization/AdFreeOffer';
import { useMonetization } from '@/state/monetization';
import { showAdPrivacyOptions } from '@/monetization/ads';

const ACCENT = '#FF9F45';
const MARKET_URL = 'market://details?id=com.cutaway.explorer';
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.cutaway.explorer';

async function openUrl(url: string) {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

export default function Settings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const accentText = useReadableAccent(ACCENT);
  const t = useT();
  const locale = useLocale();
  const mode = useThemeMode();
  const quality = useSettings((state) => state.quality);
  const tactileEnabled = useSettings((state) => state.tactileEnabled);
  const setLocale = useSettings((state) => state.setLocale);
  const setMode = useSettings((state) => state.setMode);
  const setQuality = useSettings((state) => state.setQuality);
  const setTactileEnabled = useSettings((state) => state.setTactileEnabled);
  const clearFavourites = useFavourites((state) => state.clear);
  const resetProgress = useProgress((state) => state.reset);
  const removeAds = useMonetization((state) => state.removeAds);
  const privacyOptionsRequired = useMonetization((state) => state.privacyOptionsRequired);
  const [privacyFailed, setPrivacyFailed] = useState(false);
  const [linkFailed, setLinkFailed] = useState(false);
  const [productPrice, setProductPrice] = useState<string | null>(null);
  const [purchaseBusy, setPurchaseBusy] = useState(false);
  const [purchaseFailed, setPurchaseFailed] = useState(false);
  const privacyPolicyUrl = (Constants.expoConfig?.extra as { privacyPolicyUrl?: string } | undefined)?.privacyPolicyUrl;
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  useEffect(() => {
    let active = true;
    void loadRemoveAdsProduct().then((product) => {
      if (active && product?.displayPrice) setProductPrice(product.displayPrice);
    });
    return () => {
      active = false;
    };
  }, []);

  const handlePurchase = async () => {
    setPurchaseBusy(true);
    setPurchaseFailed(false);
    try {
      await purchaseRemoveAds();
      await restoreRemoveAds();
    } catch {
      setPurchaseFailed(true);
    } finally {
      setPurchaseBusy(false);
    }
  };

  const handleRestore = async () => {
    setPurchaseBusy(true);
    setPurchaseFailed(false);
    try {
      await restoreRemoveAds();
    } catch {
      setPurchaseFailed(true);
    } finally {
      setPurchaseBusy(false);
    }
  };

  const handleRate = async () => {
    setLinkFailed(false);
    if (!(await openUrl(PLAY_STORE_URL)) && !(await openUrl(MARKET_URL))) setLinkFailed(true);
  };

  const handleShare = async () => {
    setLinkFailed(false);
    try {
      await Share.share({ message: t('settings.shareMessage', { link: PLAY_STORE_URL }) });
    } catch {
      setLinkFailed(true);
    }
  };

  const Row = ({
    label,
    selected,
    onPress,
    hint,
  }: {
    label: string;
    selected: boolean;
    onPress: () => void;
    hint?: string;
  }) => (
    <Touchable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[
        styles.row,
        {
          backgroundColor: selected ? alpha(ACCENT, 0.12) : colors.surface,
          borderColor: selected ? alpha(ACCENT, 0.5) : colors.hairline,
        },
      ]}
    >
      <View style={{ flex: 1 }}>
        <Text variant="heading" color={selected ? accentText : colors.text}>
          {label}
        </Text>
        {hint ? (
          <Text variant="caption" color={colors.textFaint} style={{ marginTop: 2 }}>
            {hint}
          </Text>
        ) : null}
      </View>
      {selected ? <Ionicons name="checkmark-circle" size={20} color={accentText} /> : null}
    </Touchable>
  );

  const QUALITY_OPTIONS: { id: QualityPreset; label: string; hint: string }[] = [
    { id: 'auto', label: t('settings.qualityAuto'), hint: t('settings.qualityAutoHint') },
    { id: 'balanced', label: t('settings.qualityBalanced'), hint: t('settings.qualityBalancedHint') },
    { id: 'high', label: t('settings.qualityHigh'), hint: t('settings.qualityHighHint') },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={{ height: insets.top, backgroundColor: colors.bg }} />
      <ScrollView
        contentContainerStyle={{
          paddingTop: space.md,
          paddingBottom: insets.bottom + space.xxl,
          paddingHorizontal: space.xl,
          gap: space.xl,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.head}>
          <Touchable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t('common.goBack')}
            style={[styles.round, { backgroundColor: colors.surfaceHigh, borderColor: colors.hairline }]}
          >
            <Ionicons name="chevron-back" size={19} color={colors.textMuted} />
          </Touchable>
          <Text variant="display">{t('settings.title')}</Text>
        </View>

        <View style={{ gap: space.sm }}>
          <Label>{t('settings.language')}</Label>
          {LOCALES.map((entry) => (
            <Row
              key={entry.code}
              label={entry.label}
              hint={entry.code === locale ? undefined : entry.english}
              selected={locale === entry.code}
              onPress={() => setLocale(entry.code as Locale)}
            />
          ))}
        </View>

        <View style={{ gap: space.sm }}>
          <Label>{t('settings.appearance')}</Label>
          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Row label={t('settings.light')} selected={mode === 'light'} onPress={() => setMode('light')} />
            </View>
            <View style={{ flex: 1 }}>
              <Row label={t('settings.dark')} selected={mode === 'dark'} onPress={() => setMode('dark')} />
            </View>
          </View>
        </View>

        <View style={{ gap: space.sm }}>
          <Label>{t('settings.graphics')}</Label>
          {QUALITY_OPTIONS.map((option) => (
            <Row
              key={option.id}
              label={option.label}
              hint={option.hint}
              selected={quality === option.id}
              onPress={() => setQuality(option.id)}
            />
          ))}
        </View>

        <View style={{ gap: space.sm }}>
          <Label>{t('settings.tactile')}</Label>
          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Row label={t('settings.on')} selected={tactileEnabled} onPress={() => setTactileEnabled(true)} />
            </View>
            <View style={{ flex: 1 }}>
              <Row label={t('settings.off')} selected={!tactileEnabled} onPress={() => setTactileEnabled(false)} />
            </View>
          </View>
          <Text variant="caption" color={colors.textFaint} style={styles.justified}>
            {t('settings.tactileHint')}
          </Text>
        </View>

        <View style={{ gap: space.sm }}>
          <Label>{t('settings.ads')}</Label>
          <View style={[styles.purchaseCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
            <Ionicons
              name={removeAds ? 'checkmark-circle' : 'megaphone-outline'}
              size={22}
              color={removeAds ? colors.correct : ACCENT}
            />
            <View style={{ flex: 1, gap: 3 }}>
              <Text variant="heading">{removeAds ? t('settings.removeAdsPurchased') : t('settings.removeAds')}</Text>
              <Text variant="caption" color={colors.textFaint}>
                {t('settings.removeAdsHint')}
              </Text>
            </View>
          </View>
          {!removeAds ? (
            <PrimaryButton
              label={
                purchaseBusy
                  ? t('settings.purchaseLoading')
                  : productPrice
                    ? `${t('settings.removeAds')} · ${productPrice}`
                    : t('settings.removeAdsCta')
              }
              accent={ACCENT}
              onPress={() => void handlePurchase()}
              disabled={purchaseBusy}
            />
          ) : null}
          {!removeAds ? (
            <GhostButton label={t('settings.restorePurchases')} onPress={() => void handleRestore()} />
          ) : null}
          <AdFreeOffer showActive />
          {purchaseFailed ? (
            <Text variant="caption" color={colors.wrong}>
              {t('settings.purchaseFailed')}
            </Text>
          ) : null}
        </View>

        <View style={{ gap: space.sm }}>
          <Label>{t('settings.data')}</Label>
          <Touchable
            onPress={() => {
              resetProgress();
              clearFavourites();
            }}
            accessibilityRole="button"
            style={[styles.row, { backgroundColor: colors.surface, borderColor: alpha(colors.wrong, 0.4) }]}
          >
            <Ionicons name="trash-outline" size={18} color={colors.wrong} />
            <Text variant="heading" color={colors.wrong} style={{ flex: 1 }}>
              {t('settings.clearProgress')}
            </Text>
          </Touchable>
          <Text variant="caption" color={colors.textFaint} style={styles.justified}>
            {t('settings.clearHint')}
          </Text>
        </View>

        <View style={{ gap: space.sm }}>
          <Label>{t('settings.more')}</Label>
          <Touchable
            onPress={() => void handleRate()}
            accessibilityRole="button"
            style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
          >
            <Ionicons name="star-outline" size={18} color={accentText} />
            <Text variant="heading" style={{ flex: 1 }}>
              {t('settings.rate')}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Touchable>
          <Touchable
            onPress={() => void handleShare()}
            accessibilityRole="button"
            style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
          >
            <Ionicons name="share-social-outline" size={18} color={accentText} />
            <Text variant="heading" style={{ flex: 1 }}>
              {t('settings.share')}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Touchable>
          {linkFailed ? (
            <Text variant="caption" color={colors.wrong}>
              {t('settings.linkFailed')}
            </Text>
          ) : null}
        </View>

        {privacyOptionsRequired ? (
          <View style={{ gap: space.sm }}>
            <GhostButton
              label={t('settings.adPrivacy')}
              onPress={() => {
                setPrivacyFailed(false);
                void showAdPrivacyOptions().catch(() => setPrivacyFailed(true));
              }}
            />
            {privacyFailed ? (
              <Text variant="caption" color={colors.wrong}>
                {t('settings.adPrivacyFailed')}
              </Text>
            ) : null}
          </View>
        ) : null}

        <View style={[styles.aboutCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
          <Text variant="heading">{t('settings.aboutTitle')}</Text>
          <Text variant="caption" color={accentText}>
            {t('settings.version', { version: appVersion })}
          </Text>
          <Text variant="caption" color={colors.textMuted} style={styles.justified}>
            {t('settings.about')}
          </Text>
          {privacyPolicyUrl ? (
            <Touchable onPress={() => void Linking.openURL(privacyPolicyUrl)} accessibilityRole="link" style={{ marginTop: space.xs }}>
              <Text variant="caption" color={accentText}>
                {t('settings.privacy')}
              </Text>
            </Touchable>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  round: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  twoCol: { flexDirection: 'row', gap: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  purchaseCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  aboutCard: {
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: space.xs,
  },
  justified: { textAlign: 'justify', lineHeight: 20 },
});
