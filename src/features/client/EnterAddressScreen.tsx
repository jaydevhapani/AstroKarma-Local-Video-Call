import React, {useState} from 'react';
import type {ScreenProps} from '@/app/navigation/types';
import {AppText, Button, GlassPanel, Header, Screen, TextField} from '@/components';
import {localCall} from '@/native/localCall';
import {useTheme} from '@/theme/ThemeProvider';
import {formatRoomCode, isRoomCode, parseAddress} from '@/utils/address';

export function EnterAddressScreen({navigation, route}: ScreenProps<'EnterAddress'>) {
  const {size} = useTheme();
  const [address, setAddress] = useState(route.params?.address ?? '');
  const [code, setCode] = useState(route.params?.code ?? '');
  const [addressError, setAddressError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(
    route.params?.codeRejected
      ? 'That code doesn’t match this room. Check the host’s screen'
      : null,
  );

  const join = () => {
    const target = parseAddress(address);
    const codeOk = isRoomCode(code);
    setAddressError(target ? null : 'Use four numbers, like 192.168.1.24');
    setCodeError(codeOk ? null : 'The code has 6 letters and numbers, like K7M-2QX');
    if (target && codeOk) {
      localCall.join({...target, roomId: code});
    }
  };

  return (
    <Screen
      tint="client"
      testID="screen-enter-address"
      footer={<Button testID="join" label="Join room" onPress={join} />}
    >
      <Header onBack={() => navigation.goBack()} />
      <AppText variant="title">Type the host’s address</AppText>
      <AppText>You’ll find the address and code on the host’s screen.</AppText>
      <GlassPanel style={{gap: size(18)}}>
        <TextField
          testID="address-input"
          code
          label="Address"
          placeholder="192.168.1.24"
          value={address}
          onChangeText={text => {
            setAddress(text.replace(/[^\d.:]/g, ''));
            setAddressError(null);
          }}
          error={addressError}
          // A numeric keypad has no ":" on many phones.
          inputMode="text"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
        />
        <TextField
          testID="code-input"
          code
          label="Room code"
          placeholder="K7M-2QX"
          value={code}
          onChangeText={text => {
            setCode(formatRoomCode(text));
            setCodeError(null);
          }}
          error={codeError}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={join}
        />
      </GlassPanel>
    </Screen>
  );
}
