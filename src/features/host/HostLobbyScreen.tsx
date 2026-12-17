import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {
  AppText,
  Avatar,
  Button,
  ConfirmSheet,
  Divider,
  GlassPanel,
  Header,
  Icon,
  ListItem,
  RoundButton,
  Screen,
  StatusPill,
} from '@/components';
import {useHardwareBack} from '@/hooks/useHardwareBack';
import {localCall} from '@/native/localCall';
import {useSessionStore} from '@/store/sessionStore';
import {useSettingsStore} from '@/store/settingsStore';
import {useTheme} from '@/theme/ThemeProvider';

function RoomCard({roomId, address}: {roomId: string; address: string}) {
  const {size} = useTheme();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <GlassPanel>
      <View style={styles.codeRow}>
        <View style={styles.grow}>
          <AppText variant="caption">Room code</AppText>
          <AppText
            testID="room-code"
            variant="code"
            numberOfLines={1}
            adjustsFontSizeToFit
            accessibilityLabel={`Room code ${roomId.split('').join(' ')}`}
          >
            {roomId}
          </AppText>
        </View>
        <RoundButton
          icon={copied ? 'check' : 'copy'}
          label={copied ? 'Copied' : 'Copy room code'}
          onPress={() => {
            localCall.copy(roomId);
            setCopied(true);
          }}
        />
      </View>
      <Divider />
      <AppText variant="caption">Address</AppText>
      <AppText testID="room-address" variant="codeSmall" selectable style={{marginTop: size(2)}}>
        {address}
      </AppText>
    </GlassPanel>
  );
}

/** The host's base screen: waiting for a guest, or with a guest who has not called yet. */
export function HostLobbyScreen() {
  const {colors, size} = useTheme();
  const {phase, roomId, address, port, peerName, departedPeer} = useSessionStore();
  const myName = useSettingsStore(s => s.name);
  const [confirming, setConfirming] = useState(false);
  const askToStop = () => setConfirming(true);
  useHardwareBack(askToStop);

  const guestHere = phase === 'IN_ROOM';
  const starting = phase === 'HOST_STARTING';

  const title = guestHere
    ? `${peerName} is in your room`
    : departedPeer
    ? `${departedPeer} left`
    : starting
    ? 'Opening your room…'
    : 'Your room is open';
  const body = guestHere
    ? `You’ll see a call screen when ${peerName} calls.`
    : departedPeer
    ? `Your room is still open. ${departedPeer} can join again with the same code.`
    : `On the other phone, tap Join a room and pick ${myName}.`;

  return (
    <Screen
      tint="host"
      testID="screen-host-lobby"
      footer={
        <Button testID="stop-hosting" label="Stop hosting" kind="glass" onPress={askToStop} />
      }
    >
      <Header
        onBack={askToStop}
        right={
          <StatusPill
            label={guestHere ? 'Guest connected' : starting ? 'Opening' : 'Room open'}
            tone={guestHere ? 'client' : 'host'}
          />
        }
      />
      <AppText variant="title">{title}</AppText>
      <AppText>{body}</AppText>

      {guestHere && (
        <GlassPanel>
          <ListItem
            title={peerName}
            subtitle="Connected"
            left={<Avatar name={peerName} role="client" />}
          />
        </GlassPanel>
      )}
      <RoomCard roomId={roomId} address={starting ? '…' : `${address}:${port}`} />
      {!guestHere && (
        <GlassPanel>
          <ListItem
            title="Waiting for someone to join"
            subtitle="Keep both phones on the same Wi-Fi"
            left={<Icon name="clock" size={size(24)} color={colors.text} />}
          />
        </GlassPanel>
      )}

      <ConfirmSheet
        visible={confirming}
        title="Stop hosting?"
        body={
          guestHere
            ? `The room closes and ${peerName} is disconnected. You can open a new room any time.`
            : 'The room closes. You can open a new room any time.'
        }
        confirmLabel="Stop hosting"
        cancelLabel="Keep room open"
        onConfirm={() => {
          setConfirming(false);
          localCall.stopHosting();
        }}
        onCancel={() => setConfirming(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  codeRow: {flexDirection: 'row', alignItems: 'center', gap: 12},
  grow: {flex: 1},
});
