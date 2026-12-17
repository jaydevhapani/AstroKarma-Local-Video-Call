import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Icon, type IconName} from '@/components';
import {type Theme, useStyles, useTheme} from '@/theme/ThemeProvider';

type CallLabelProps = {name: string; status: string; tone: 'good' | 'warning'};

/** Who you are talking to, and for how long. */
export function CallLabel({name, status, tone}: CallLabelProps) {
  const styles = useStyles(createStyles);
  const {colors} = useTheme();
  return (
    <View style={styles.label}>
      <AppText variant="label" color="onOverlay" numberOfLines={1}>
        {name}
      </AppText>
      <View style={styles.status}>
        <View
          style={[styles.dot, {backgroundColor: tone === 'good' ? colors.client : colors.host}]}
        />
        <AppText testID="call-status" variant="caption" color="onOverlayMuted">
          {status}
        </AppText>
      </View>
    </View>
  );
}

type NoticeProps = {icon: IconName; title: string; body: string; children?: React.ReactNode};

/** Explains an interruption in the middle of the picture. */
export function CallNotice({icon, title, body, children}: NoticeProps) {
  const styles = useStyles(createStyles);
  const {colors, size} = useTheme();
  return (
    <View testID="call-notice" style={styles.notice} accessibilityLiveRegion="polite">
      <Icon name={icon} size={size(34)} color={colors.host} />
      <AppText variant="heading" color="onOverlay" align="center">
        {title}
      </AppText>
      <AppText color="onOverlayMuted" align="center">
        {body}
      </AppText>
      {children}
    </View>
  );
}

type HintProps = {icon: IconName; text: string};

/** One quiet line above the controls. */
export function CallHint({icon, text}: HintProps) {
  const styles = useStyles(createStyles);
  const {colors, size} = useTheme();
  return (
    <View style={styles.hint} accessibilityLiveRegion="polite">
      <Icon name={icon} size={size(22)} color={colors.host} />
      <AppText variant="caption" color="onOverlay" style={styles.hintText}>
        {text}
      </AppText>
    </View>
  );
}

const createStyles = ({colors, size}: Theme) =>
  StyleSheet.create({
    label: {
      flexShrink: 1,
      alignSelf: 'flex-start',
      gap: 2,
      paddingVertical: size(10),
      paddingHorizontal: size(16),
      borderRadius: size(22),
      borderWidth: 1,
      borderColor: colors.overlayEdge,
      backgroundColor: colors.overlay,
    },
    status: {flexDirection: 'row', alignItems: 'center', gap: size(7)},
    dot: {width: 8, height: 8, borderRadius: 4},
    notice: {
      alignSelf: 'center',
      width: '100%',
      maxWidth: 420,
      alignItems: 'center',
      gap: size(10),
      padding: size(22),
      borderRadius: size(28),
      borderWidth: 1,
      borderColor: colors.overlayEdge,
      backgroundColor: colors.overlayStrong,
    },
    hint: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'center',
      maxWidth: 420,
      gap: size(12),
      paddingVertical: size(12),
      paddingHorizontal: size(16),
      borderRadius: size(22),
      borderWidth: 1,
      borderColor: colors.overlayEdge,
      backgroundColor: colors.overlay,
    },
    hintText: {flexShrink: 1},
  });
