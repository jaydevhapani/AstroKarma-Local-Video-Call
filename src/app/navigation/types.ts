import type {NativeStackScreenProps} from '@react-navigation/native-stack';

export type RootStackParamList = {
  YourName: undefined;
  Permissions: undefined;
  Home: undefined;
  Settings: undefined;
  FindHost: undefined;
  EnterAddress: {address?: string; code?: string; codeRejected?: boolean} | undefined;
  HostLobby: undefined;
  Joining: undefined;
  ClientRoom: undefined;
  Calling: undefined;
  Incoming: undefined;
  InCall: undefined;
  CallEnded: undefined;
  Error: undefined;
};

export type ScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<
  RootStackParamList,
  T
>;
