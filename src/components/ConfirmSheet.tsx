import React from 'react';
import {Modal, Pressable, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {MAX_CONTENT_WIDTH} from '@/theme/responsive';
import {useTheme} from '@/theme/ThemeProvider';
import {AppText} from './AppText';
import {Button} from './Button';

type Props = {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmSheet(props: Props) {
  const {visible, title, body, confirmLabel, cancelLabel, onConfirm, onCancel} = props;
  const {colors, size} = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={styles.root}>
        <Pressable
          accessibilityLabel={cancelLabel}
          accessibilityRole="button"
          style={styles.scrim}
          onPress={onCancel}
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.glassSolid,
              borderColor: colors.glassEdge,
              marginBottom: insets.bottom + size(16),
              padding: size(22),
              gap: size(12),
            },
          ]}
        >
          <AppText variant="title">{title}</AppText>
          <AppText>{body}</AppText>
          <Button testID="confirm" label={confirmLabel} kind="danger" onPress={onConfirm} />
          <Button testID="cancel" label={cancelLabel} kind="glass" onPress={onCancel} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 16},
  scrim: {...StyleSheet.absoluteFill, backgroundColor: 'rgba(4,14,18,0.62)'},
  sheet: {width: '100%', maxWidth: MAX_CONTENT_WIDTH, borderRadius: 30, borderWidth: 1},
});
