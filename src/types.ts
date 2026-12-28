export interface Character {
  id: string; name: string; persona: string; tags: string[];
  example?: boolean; lockedBody: boolean; version: number;
  createdAt: number; updatedAt: number; imageUrl?: string;
  style?: string; accessory?: string;
  body: { gender: string; age: string; faceShape: string; eyes: string; skin: string; height: string; build: string; feature: string; temperament: string };
  hair: { style: string; color: string; length: string };
  makeup: { style: string; intensity: number; lip: string; brow: string };
  costume: { outfit: string; material: string; color: string; era: string };
  expression: { base: string; intensity: number };
  voice: { timbre: string; pitch: number; rate: number; accent: string; emotion: string };
  action: { posture: string; gesture: string; signature: string };
  personaLayer: { personality: string; speech: string; catchphrase: string; background: string };
}
export type LayerKey = 'body'|'hair'|'makeup'|'costume'|'expression'|'voice'|'action'|'personaLayer';
export interface Settings {
  provider: 'grooroute' | 'custom';
  baseUrl: string; apiKey: string; model: string; imageModel: string;
  enabledModels: string[]; availableModels: string[]; modelsFetchedAt: number;
}
