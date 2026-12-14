import { instagram } from './instagram';
import { linkedin } from './linkedin';
import type { PlatformDef, PlatformId } from './types';
import { x } from './x';
import { youtube } from './youtube';

/** In priority order. */
export const PLATFORMS: readonly PlatformDef[] = [youtube, x, linkedin, instagram];

export const PLATFORM_IDS: readonly PlatformId[] = PLATFORMS.map((p) => p.id);

export function getPlatform(id: PlatformId): PlatformDef {
  const platform = PLATFORMS.find((p) => p.id === id);
  if (!platform) throw new Error(`Unknown platform: ${id}`);
  return platform;
}

export type { PlatformDef, PlatformId, RouteKind } from './types';
