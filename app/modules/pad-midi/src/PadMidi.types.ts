export type NoteEvent = { note: number; velocity: number };
export type DevicesEvent = { names: string[] };

export type PadMidiModuleEvents = {
  onNote: (e: NoteEvent) => void;
  onDevices: (e: DevicesEvent) => void;
};
