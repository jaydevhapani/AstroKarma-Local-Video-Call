import {createNavigationContainerRef} from '@react-navigation/native';
import type {RootStackParamList} from './types';

/** For navigation that outlives the screen asking for it, such as leaving an error. */
export const navigationRef = createNavigationContainerRef<RootStackParamList>();
