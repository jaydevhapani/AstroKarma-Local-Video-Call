import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Icon} from '@/components';
import {VideoView} from '@/native/VideoView';
import {useSessionStore} from '@/store/sessionStore';
import {useTheme} from '@/theme/ThemeProvider';

/** Your own camera in the corner. The front camera is mirrored, as people expect of a mirror. */
export function SelfPreview() {
  const {colors, size, isLandscape} = useTheme();
  const cameraOn = useSessionStore(s => s.cameraOn);
  const frontCamera = useSessionStore(s => s.frontCamera);
  const [short, long] = [size(104), size(146)];

  return (
    <View
      testID="self-preview"
      accessible
      accessibilityLabel={cameraOn ? 'Your video' : 'Your camera is off'}
      style={[
        styles.frame,
        {
          width: isLandscape ? long : short,
          height: isLandscape ? short : long,
          backgroundColor: colors.glassSolid,
        },
      ]}
    >
      {cameraOn ? (
        <VideoView source="local" mirror={frontCamera} style={StyleSheet.absoluteFill} />
      ) : (
        <View style={[styles.off, {backgroundColor: colors.videoGround}]}>
          <Icon name="videoOff" size={size(26)} color={colors.onOverlay} />
          <AppText variant="caption" color="onOverlay" align="center">
            Camera off
          </AppText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: 22,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.6)',
    // Separates the preview from a picture as bright as its border.
    boxShadow: '0 4 14 0 rgba(8,24,29,0.45)',
    overflow: 'hidden',
  },
  off: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8},
});
