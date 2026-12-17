import {useConnectionStore} from '@/store/connectionStore';
import {useSettingsStore} from '@/store/settingsStore';
import type {JoinTarget} from '@/types/session';
import Native from './specs/NativeLocalCall';

/** Commands to the native call engine. Results arrive through the stores (see eventBridge). */
export const localCall = {
  startHosting() {
    const {name, startOnSpeaker} = useSettingsStore.getState();
    Native.setDefaultSpeaker(startOnSpeaker);
    Native.startLocalServer(name);
  },
  stopHosting: () => Native.stopLocalServer(),

  startDiscovery: () => Native.startDiscovery(),
  stopDiscovery: () => Native.stopDiscovery(),
  join(target: JoinTarget) {
    const {name, startOnSpeaker} = useSettingsStore.getState();
    useConnectionStore.setState({lastTarget: target});
    Native.setDefaultSpeaker(startOnSpeaker);
    Native.connectToHost(target.host, target.port, target.roomId, name);
  },
  leaveRoom: () => Native.leaveRoom(),

  startVideoCall: () => Native.startVideoCall(),
  acceptCall: () => Native.acceptCall(),
  rejectCall: () => Native.rejectCall(),
  endCall: () => Native.endCall(),
  clearLastCall: () => Native.clearLastCall(),

  switchCamera: () => Native.switchCamera(),
  toggleMicrophone: () => Native.toggleMicrophone(),
  toggleCamera: () => Native.toggleCamera(),
  toggleSpeaker: () => Native.toggleSpeaker(),

  copy: (text: string) => Native.copyToClipboard(text),
};
