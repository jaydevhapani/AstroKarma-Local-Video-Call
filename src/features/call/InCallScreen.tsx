import React from 'react';
import {BackHandler, StyleSheet, View} from 'react-native';
import {AppText, Avatar, Button} from '@/components';
import {useHardwareBack} from '@/hooks/useHardwareBack';
import {useNow} from '@/hooks/useNow';
import {localCall} from '@/native/localCall';
import {VideoView} from '@/native/VideoView';
import {useErrorStore} from '@/store/errorStore';
import {useSessionStore} from '@/store/sessionStore';
import {useTheme} from '@/theme/ThemeProvider';
import {CallControls} from './CallControls';
import {describeCall} from './callView';
import {CallHint, CallLabel, CallNotice} from './OverlayParts';
import {SelfPreview} from './SelfPreview';
import {VideoStage} from './VideoStage';

function RemotePicture({visible}: {visible: boolean}) {
  const {size} = useTheme();
  const peerName = useSessionStore(s => s.peerName);
  const peerRole = useSessionStore(s => (s.role === 'HOST' ? 'client' : 'host'));
  const cameraOff = useSessionStore(s => !s.peerCameraOn);
  if (visible) {
    return <VideoView source="remote" style={StyleSheet.absoluteFill} />;
  }
  return (
    <View style={[styles.center, {gap: size(12)}]}>
      <Avatar name={peerName} role={peerRole} diameter={116} />
      {cameraOff && (
        <AppText variant="heading" color="onOverlay" align="center">
          {peerName}’s camera is off
        </AppText>
      )}
    </View>
  );
}

export function InCallScreen() {
  const {isLandscape, size} = useTheme();
  const session = useSessionStore();
  const cameraUnavailable = useErrorStore(s => s.cameraUnavailable);
  const now = useNow(true);
  const view = describeCall(session, cameraUnavailable, now);

  // Back leaves the app, not the call: audio continues and the notification leads back here.
  useHardwareBack(() => BackHandler.exitApp());

  const notice = view.notice && (
    <CallNotice {...view.notice}>
      {cameraUnavailable && (
        <View style={[styles.noticeActions, {gap: size(8)}]}>
          <Button label="Try again" icon="retry" onPress={localCall.toggleCamera} />
          <Button
            label="Continue with audio"
            kind="text"
            onPress={() => useErrorStore.getState().clearCamera()}
          />
        </View>
      )}
    </CallNotice>
  );

  return (
    <VideoStage
      testID="screen-in-call"
      background={<RemotePicture visible={view.showRemoteVideo} />}
    >
      <View style={[styles.fill, isLandscape && styles.row]}>
        <View style={styles.fill} pointerEvents="box-none">
          <View style={styles.top}>
            <CallLabel name={session.peerName} status={view.status} tone={view.tone} />
            {!isLandscape && <SelfPreview />}
          </View>
          <View style={styles.middle}>{notice}</View>
          {view.hint && <CallHint {...view.hint} />}
          {isLandscape && <SelfPreview />}
        </View>
        <View style={isLandscape ? {marginLeft: size(12)} : {marginTop: size(12)}}>
          <CallControls vertical={isLandscape} />
        </View>
      </View>
    </VideoStage>
  );
}

const styles = StyleSheet.create({
  fill: {flex: 1},
  row: {flexDirection: 'row'},
  top: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12},
  middle: {flex: 1, justifyContent: 'center'},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  noticeActions: {alignSelf: 'stretch', marginTop: 4},
});
