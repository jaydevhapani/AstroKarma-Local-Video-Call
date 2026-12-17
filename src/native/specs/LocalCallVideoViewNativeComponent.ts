import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';
import {codegenNativeComponent} from 'react-native';

export interface NativeProps extends ViewProps {
  source?: CodegenTypes.WithDefault<'local' | 'remote', 'remote'>;
  mirror?: CodegenTypes.WithDefault<boolean, false>;
}

export default codegenNativeComponent<NativeProps>(
  'LocalCallVideoView',
) as HostComponent<NativeProps>;
