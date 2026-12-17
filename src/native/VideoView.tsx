import React from 'react';
import type {StyleProp, ViewStyle} from 'react-native';
import LocalCallVideoView from './specs/LocalCallVideoViewNativeComponent';

type Props = {
  source: 'local' | 'remote';
  mirror?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Live video, cropped to fill. Can be mounted at any time, before or after the call starts. */
export function VideoView(props: Props) {
  return <LocalCallVideoView {...props} />;
}
