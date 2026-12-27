import { Elevation, Palette, Spacing } from '@/shared/constants/theme';
import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Main action of a screen. Place it after the scroll view: it takes its own space, so it never covers the content. */
export function WellcomeBottomBar({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const horizontalPadding = width < 375 ? 16 : width >= 414 ? 24 : 20;

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 16), paddingHorizontal: horizontalPadding }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingTop: Spacing.md,
    backgroundColor: Palette.surface,
    borderTopWidth: 1,
    borderTopColor: Palette.lineSoft,
    ...Elevation.floating,
  },
});
