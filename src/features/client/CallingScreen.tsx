import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, RoundButton} from '@/components';
import {CallLabel} from '@/features/call/OverlayParts';
import {VideoStage} from '@/features/call/VideoStage';
import {useHardwareBack} from '@/hooks/useHardwareBack';
import {localCall} from '@/native/localCall';
import {VideoView} from '@/native/VideoView';
import {useSessionStore} from '@/store/sessionStore';
import {type Theme, useStyles} from '@/theme/ThemeProvider';

/** Ringing. Your own camera fills the screen so you can check how you look. */
export function CallingScreen() {
  const styles = useStyles(createStyles);
  const {peerName, micOn, frontCamera} = useSessionStore();
  useHardwareBack(localCall.endCall);

  return (
    <VideoStage
      testID="screen-calling"
      background={<VideoView source="local" mirror={frontCamera} style={StyleSheet.absoluteFill} />}
    >
      <CallLabel name={peerName} status="Ringing…" tone="warning" />
      <View style={styles.spacer} />
      <View style={styles.panel}>
        <AppText variant="caption" color="onOverlay" align="center">
          This is your camera. {peerName} sees you after accepting.
        </AppText>
        <View style={styles.actions}>
          <RoundButton
            testID="toggle-mic"
            icon={micOn ? 'mic' : 'micOff'}
            label={micOn ? 'Mute' : 'Unmute'}
            kind={micOn ? 'overlay' : 'selected'}
            diameter={58}
            showLabel
            onPress={localCall.toggleMicrophone}
          />
          <RoundButton
            testID="switch-camera"
            icon="flip"
            label="Flip"
            kind="overlay"
            diameter={58}
            showLabel
            onPress={localCall.switchCamera}
          />
          <RoundButton
            testID="cancel-call"
            icon="hangUp"
            label="Cancel"
            kind="danger"
            diameter={58}
            showLabel
            onPress={localCall.endCall}
          />
        </View>
      </View>
    </VideoStage>
  );
}

const createStyles = ({colors, size}: Theme) =>
  StyleSheet.create({
    spacer: {flex: 1},
    panel: {
      alignSelf: 'center',
      width: '100%',
      maxWidth: 420,
      gap: size(16),
      padding: size(20),
      borderRadius: size(30),
      borderWidth: 1,
      borderColor: colors.overlayEdge,
      backgroundColor: colors.overlay,
    },
    actions: {flexDirection: 'row', justifyContent: 'space-evenly'},
  });
