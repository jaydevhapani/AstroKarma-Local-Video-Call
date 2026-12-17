import React, {Fragment} from 'react';
import type {ScreenProps} from '@/app/navigation/types';
import {
  AppText,
  Avatar,
  Button,
  Divider,
  GlassPanel,
  Header,
  ListItem,
  Screen,
  StatusPill,
} from '@/components';
import {useRoomDiscovery} from '@/hooks/useRoomDiscovery';
import {localCall} from '@/native/localCall';
import {useSettingsStore} from '@/store/settingsStore';
import {PulseRings} from './PulseRings';

export function FindHostScreen({navigation}: ScreenProps<'FindHost'>) {
  const rooms = useRoomDiscovery();
  const found = rooms.length > 0;
  const recentHosts = useSettingsStore(s => s.recentHosts);
  // Someone already in the list above does not need a second entry.
  const recent = recentHosts.filter(r => !rooms.some(room => room.host === r.host));

  return (
    <Screen
      tint="client"
      testID="screen-find-host"
      footer={
        <Button
          testID="type-address"
          label="Type an address instead"
          kind="glass"
          onPress={() => navigation.navigate('EnterAddress')}
        />
      }
    >
      <Header
        onBack={() => navigation.goBack()}
        right={
          <StatusPill
            tone="client"
            label={found ? `${rooms.length} ${rooms.length === 1 ? 'room' : 'rooms'}` : 'Searching'}
          />
        }
      />
      <AppText variant="title">{found ? 'Pick a room' : 'Looking for rooms nearby'}</AppText>
      <AppText>
        {found
          ? 'Check that the code matches the other phone.'
          : 'Open a room on the other phone. It shows up here in a few seconds.'}
      </AppText>

      {found ? (
        <GlassPanel>
          {rooms.map((room, i) => (
            <Fragment key={room.roomId}>
              {i > 0 && <Divider />}
              <ListItem
                testID={`room-${room.roomId}`}
                title={room.name}
                subtitle={room.roomId}
                subtitleVariant="codeCaption"
                left={<Avatar name={room.name} role="host" />}
                onPress={() => localCall.join(room)}
              />
            </Fragment>
          ))}
        </GlassPanel>
      ) : (
        <PulseRings />
      )}

      {recent.length > 0 && (
        <>
          <AppText variant="label">Last used</AppText>
          <GlassPanel>
            {recent.map((host, i) => (
              <Fragment key={host.host}>
                {i > 0 && <Divider />}
                <ListItem
                  title={host.name}
                  subtitle={`${host.host}:${host.port}`}
                  subtitleVariant="codeCaption"
                  left={<Avatar name={host.name} role="host" />}
                  // Room codes change every time, so only the address can be reused.
                  onPress={() =>
                    navigation.navigate('EnterAddress', {address: `${host.host}:${host.port}`})
                  }
                />
              </Fragment>
            ))}
          </GlassPanel>
        </>
      )}
    </Screen>
  );
}
