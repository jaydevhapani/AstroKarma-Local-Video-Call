import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import React, {useCallback, useEffect, useRef} from 'react';
import {CallEndedScreen} from '@/features/call/CallEndedScreen';
import {InCallScreen} from '@/features/call/InCallScreen';
import {CallingScreen} from '@/features/client/CallingScreen';
import {ClientRoomScreen} from '@/features/client/ClientRoomScreen';
import {EnterAddressScreen} from '@/features/client/EnterAddressScreen';
import {FindHostScreen} from '@/features/client/FindHostScreen';
import {JoiningScreen} from '@/features/client/JoiningScreen';
import {ErrorScreen} from '@/features/errors/ErrorScreen';
import {HomeScreen} from '@/features/home/HomeScreen';
import {HostLobbyScreen} from '@/features/host/HostLobbyScreen';
import {IncomingScreen} from '@/features/host/IncomingScreen';
import {PermissionsScreen} from '@/features/onboarding/PermissionsScreen';
import {YourNameScreen} from '@/features/onboarding/YourNameScreen';
import {SettingsScreen} from '@/features/settings/SettingsScreen';
import {useErrorStore} from '@/store/errorStore';
import {useSessionStore} from '@/store/sessionStore';
import {useSettingsStore} from '@/store/settingsStore';
import {navigationRef} from './navigationRef';
import {type SessionRoute, sessionRoute} from './sessionRoute';
import type {RootStackParamList} from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

/** Moves the stack whenever the session asks for a different screen. */
function useSessionRouting() {
  const shown = useRef<SessionRoute | null>(null);

  const sync = useCallback(() => {
    if (!navigationRef.isReady()) {
      return;
    }
    const next = sessionRoute(useSessionStore.getState(), useErrorStore.getState().current);
    if (next === shown.current) {
      return;
    }
    shown.current = next;
    navigationRef.reset({
      index: next ? 1 : 0,
      routes: next ? [{name: 'Home'}, {name: next}] : [{name: 'Home'}],
    });
  }, []);

  useEffect(() => {
    const unsubscribers = [useSessionStore.subscribe(sync), useErrorStore.subscribe(sync)];
    return () => unsubscribers.forEach(unsubscribe => unsubscribe());
  }, [sync]);

  return sync;
}

export function RootNavigator() {
  const sync = useSessionRouting();
  const onboarded = useSettingsStore(s => s.onboarded);

  return (
    <NavigationContainer ref={navigationRef} onReady={sync}>
      <Stack.Navigator
        initialRouteName={onboarded ? 'Home' : 'YourName'}
        screenOptions={{headerShown: false, animation: 'fade'}}
      >
        <Stack.Screen name="YourName" component={YourNameScreen} />
        <Stack.Screen name="Permissions" component={PermissionsScreen} />
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="FindHost" component={FindHostScreen} />
        <Stack.Screen name="EnterAddress" component={EnterAddressScreen} />
        <Stack.Group screenOptions={{gestureEnabled: false}}>
          <Stack.Screen name="HostLobby" component={HostLobbyScreen} />
          <Stack.Screen name="Joining" component={JoiningScreen} />
          <Stack.Screen name="ClientRoom" component={ClientRoomScreen} />
          <Stack.Screen name="Calling" component={CallingScreen} />
          <Stack.Screen name="Incoming" component={IncomingScreen} />
          <Stack.Screen name="InCall" component={InCallScreen} />
          <Stack.Screen name="CallEnded" component={CallEndedScreen} />
          <Stack.Screen name="Error" component={ErrorScreen} />
        </Stack.Group>
      </Stack.Navigator>
    </NavigationContainer>
  );
}
