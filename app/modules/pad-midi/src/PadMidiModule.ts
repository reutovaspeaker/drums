import { NativeModule, requireOptionalNativeModule } from 'expo';

import { PadMidiModuleEvents } from './PadMidi.types';

declare class PadMidiModule extends NativeModule<PadMidiModuleEvents> {
  start(): string[];
  devices(): string[];
  showBluetooth(): Promise<void>;
  requestNotifications(): Promise<boolean>;
  scheduleReminders(hour: number, minute: number, title: string, body: string, skipToday: boolean): void;
  cancelReminders(): void;
  lockZoom(): Promise<void>;
}

// null в Expo Go и на платформах без модуля.
export default requireOptionalNativeModule<PadMidiModule>('PadMidi');
