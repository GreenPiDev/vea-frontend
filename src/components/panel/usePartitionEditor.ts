import { useState } from 'react';
import { fittedPartitions } from '../3d/backendAdapter';
import { MAX_PARTITIONS, type PartitionSpec } from '../3d/partitions';

/** The room the walls stand in, as the editor needs it. */
export interface PartitionRoom {
  size: [number, number];
  wallHeight: number;
  spawn?: { x: number; z: number; yaw: number };
}

/** `noRoom`: on another wall, on the entrance, or the room is too small. `locked`: its faces may carry works. */
export type PartitionRefusal = 'noRoom' | 'locked' | 'max';

const NEW_LENGTH = 2.6;
const NEW_HEIGHT = 3;

/** The wall `id` as it would really stand among `specs`, or null when the room drops it or any other (partitions.ts). */
function settle(specs: PartitionSpec[], id: string, room: PartitionRoom): PartitionSpec | null {
  const fitted = fittedPartitions(room.size, room.wallHeight, specs, room.spawn);
  const own = fitted.find((p) => p.id === id);
  if (!own || fitted.length < specs.length) return null;
  const { color, ...rest } = own;
  const asked = specs.find((p) => p.id === id)!;
  return asked.color ? { ...rest, color } : rest;
}

/**
 * State behind PartitionEditor.tsx (rectangle templates): free-standing walls. Every change is settled with the same
 * rules the room is built with and refused, leaving the previous state, when it wouldn't stand. `stored` = the walls of
 * a template an exhibition already uses: those can't be removed or made smaller (vea-api enforces it too).
 */
export function usePartitionEditor(initial: PartitionSpec[] = [], stored: PartitionSpec[] = []) {
  const [partitions, setPartitions] = useState<PartitionSpec[]>(initial);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  function add(x: number, z: number, room: PartitionRoom): PartitionRefusal | null {
    if (partitions.length >= MAX_PARTITIONS) return 'max';
    const id = String(partitions.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0) + 1);
    const next = [...partitions, { id, x, z, axis: 'x' as const, length: NEW_LENGTH, height: NEW_HEIGHT }];
    const settled = settle(next, id, room);
    if (!settled) return 'noRoom';
    setPartitions([...partitions, settled]);
    setSelectedId(id);
    return null;
  }

  function update(id: string, patch: Partial<Omit<PartitionSpec, 'id'>>, room: PartitionRoom): PartitionRefusal | null {
    const settled = settle(partitions.map((p) => (p.id === id ? { ...p, ...patch } : p)), id, room);
    if (!settled) return 'noRoom';
    const used = stored.find((p) => p.id === id);
    if (used && (settled.length < used.length || settled.height < used.height)) return 'locked';
    setPartitions((prev) => prev.map((p) => (p.id === id ? settled : p)));
    return null;
  }

  function remove(id: string): PartitionRefusal | null {
    if (stored.some((p) => p.id === id)) return 'locked';
    setPartitions((prev) => prev.filter((p) => p.id !== id));
    setSelectedId(null);
    return null;
  }

  return {
    partitions,
    selected: partitions.find((p) => p.id === selectedId) ?? null,
    select: setSelectedId,
    add,
    update,
    remove,
  };
}

export type PartitionEditorState = ReturnType<typeof usePartitionEditor>;
