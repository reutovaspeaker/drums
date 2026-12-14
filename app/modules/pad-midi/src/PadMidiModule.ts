import { NativeModule, requireOptionalNativeModule } from 'expo';

import { PadMidiModuleEvents } from './PadMidi.types';

declare class PadMidiModule extends NativeModule<PadMidiModuleEvents> {
  start(): string[];
  devices(): string[];
  showBluetooth(): Promise<void>;
}

// null в Expo Go и на платформах без модуля.
export default requireOptionalNativeModule<PadMidiModule>('PadMidi');
