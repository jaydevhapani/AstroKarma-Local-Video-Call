jest.mock('@/native/specs/NativeLocalCall', () => ({
  __esModule: true,
  default: require('./nativeMock').nativeMock,
}));

jest.mock('@/native/specs/LocalCallVideoViewNativeComponent', () => ({
  __esModule: true,
  default: 'LocalCallVideoView',
}));

jest.mock('react-native-mmkv', () => {
  const data = new Map<string, string>();
  return {
    createMMKV: () => ({
      getString: (key: string) => data.get(key),
      set: (key: string, value: string) => data.set(key, value),
      remove: (key: string) => data.delete(key),
    }),
  };
});

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
