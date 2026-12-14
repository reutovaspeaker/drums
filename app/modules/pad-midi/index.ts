// Re-export the native module. On web, it will be resolved to PadMidiModule.web.ts
// and on native platforms to PadMidiModule.ts
export { default } from './src/PadMidiModule';
export * from './src/PadMidi.types';
