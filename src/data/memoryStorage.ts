import { MemoryEntry, MemoryRoom, PlaceMeta } from '../types';
import { STARTER_ROOMS } from './cues';

const KEYS = {
  MEMORIES: 'kriptomnezi_memories_v2',
  ROOMS: 'kriptomnezi_rooms_v2',
  PLACE_META: 'kriptomnezi_place_meta_v2',
} as const;

export function loadMemories(): MemoryEntry[] {
  try {
    const raw = localStorage.getItem(KEYS.MEMORIES);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MemoryEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMemories(memories: MemoryEntry[]): void {
  try {
    localStorage.setItem(KEYS.MEMORIES, JSON.stringify(memories));
  } catch {
    // ignore quota error
  }
}

export function loadRooms(): MemoryRoom[] {
  try {
    const raw = localStorage.getItem(KEYS.ROOMS);
    if (!raw) return STARTER_ROOMS;
    const parsed = JSON.parse(raw) as MemoryRoom[];
    if (!Array.isArray(parsed) || parsed.length === 0) return STARTER_ROOMS;

    // Seamlessly migrate legacy percentage-based rooms (0..100%) into unbounded world pixels
    return parsed.map((r) => {
      if (r.coordSpace === 'px') {
        return { ...r, floorName: r.floorName || 'Zemin Kat' };
      }
      return {
        ...r,
        floorName: r.floorName || 'Zemin Kat',
        coordSpace: 'px' as const,
        x: Math.round(r.x * 5.8),
        y: Math.round(r.y * 4.5),
        w: Math.max(100, Math.round(r.w * 5.6)),
        h: Math.max(72, Math.round(r.h * 4.3)),
      };
    });
  } catch {
    return STARTER_ROOMS;
  }
}

export function saveRooms(rooms: MemoryRoom[]): void {
  try {
    localStorage.setItem(KEYS.ROOMS, JSON.stringify(rooms));
  } catch {
    // ignore
  }
}

export function loadPlaceMetaMap(): Record<string, PlaceMeta> {
  try {
    const raw = localStorage.getItem(KEYS.PLACE_META);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, PlaceMeta>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function savePlaceMetaMap(map: Record<string, PlaceMeta>): void {
  try {
    localStorage.setItem(KEYS.PLACE_META, JSON.stringify(map));
  } catch {
    // ignore quota error
  }
}

export function exportVaultPayload(
  memories: MemoryEntry[],
  rooms: MemoryRoom[],
  placeMeta: Record<string, PlaceMeta> = {}
): string {
  return JSON.stringify(
    {
      app: 'Kriptomnezi — Derin Hatırlama ve Şifa',
      version: 3,
      exportedAt: new Date().toISOString(),
      memories,
      rooms,
      placeMeta,
    },
    null,
    2
  );
}

export function clearAllVaultData(): void {
  try {
    localStorage.removeItem(KEYS.MEMORIES);
    localStorage.removeItem(KEYS.ROOMS);
    localStorage.removeItem(KEYS.PLACE_META);
  } catch {
    // ignore
  }
}
