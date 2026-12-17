import React from 'react';
import {StyleSheet, View} from 'react-native';
import {RoundButton} from '@/components';
import {localCall} from '@/native/localCall';
import {useSessionStore} from '@/store/sessionStore';
import {type Theme, useStyles} from '@/theme/ThemeProvider';

/** Bottom dock in portrait, side dock in landscape. */
export function CallControls({vertical}: {vertical: boolean}) {
  const styles = useStyles(createStyles);
  const micOn = useSessionStore(s => s.micOn);
  const cameraOn = useSessionStore(s => s.cameraOn);
  const speakerOn = useSessionStore(s => s.speakerOn);
  const common = {diameter: vertical ? 48 : 52, showLabel: !vertical, fill: !vertical};

  return (
    <View style={[styles.dock, vertical ? styles.vertical : styles.horizontal]}>
      <RoundButton
        {...common}
        testID="toggle-mic"
        icon={micOn ? 'mic' : 'micOff'}
        label={micOn ? 'Mute' : 'Unmute'}
        kind={micOn ? 'overlay' : 'selected'}
        onPress={localCall.toggleMicrophone}
      />
      <RoundButton
        {...common}
        testID="toggle-camera"
        icon={cameraOn ? 'video' : 'videoOff'}
        label={cameraOn ? 'Stop video' : 'Start video'}
        caption="Camera"
        kind={cameraOn ? 'overlay' : 'selected'}
        onPress={localCall.toggleCamera}
      />
      <RoundButton
        {...common}
        testID="switch-camera"
        icon="flip"
        label="Flip"
        kind="overlay"
        disabled={!cameraOn}
        onPress={localCall.switchCamera}
      />
      <RoundButton
        {...common}
        testID="toggle-speaker"
        icon={speakerOn ? 'speaker' : 'earpiece'}
        label="Speaker"
        kind={speakerOn ? 'selected' : 'overlay'}
        onPress={localCall.toggleSpeaker}
      />
      <RoundButton
        {...common}
        testID="end-call"
        icon="hangUp"
        label="End"
        kind="danger"
        onPress={localCall.endCall}
      />
    </View>
  );
}

const createStyles = ({colors, size}: Theme) =>
  StyleSheet.create({
    dock: {
      justifyContent: 'space-between',
      borderRadius: size(30),
      borderWidth: 1,
      borderColor: colors.overlayEdge,
      backgroundColor: colors.overlay,
    },
    horizontal: {
      flexDirection: 'row',
      alignSelf: 'center',
      width: '100%',
      maxWidth: 420,
      paddingVertical: size(14),
      paddingHorizontal: size(10),
    },
    vertical: {
      flex: 1,
      justifyContent: 'space-evenly',
      paddingVertical: size(8),
      paddingHorizontal: size(10),
    },
  });
