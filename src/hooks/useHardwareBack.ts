import {useIsFocused} from '@react-navigation/native';
import {useEffect, useRef} from 'react';
import {BackHandler} from 'react-native';

/** Replaces the Android back action while this screen is focused. */
export function useHardwareBack(onBack: () => void) {
  const focused = useIsFocused();
  const handler = useRef(onBack);
  useEffect(() => {
    handler.current = onBack;
  });

  useEffect(() => {
    if (!focused) {
      return;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      handler.current();
      return true;
    });
    return () => subscription.remove();
  }, [focused]);
}
