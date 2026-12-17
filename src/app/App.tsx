import React, {useEffect} from 'react';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {connectNativeEvents} from '@/native/eventBridge';
import {ThemeProvider} from '@/theme/ThemeProvider';
import {RootNavigator} from './navigation/RootNavigator';

export function App() {
  useEffect(() => connectNativeEvents(), []);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <RootNavigator />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
