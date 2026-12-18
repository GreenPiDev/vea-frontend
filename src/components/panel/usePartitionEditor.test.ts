import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { usePartitionEditor, type PartitionRoom } from './usePartitionEditor';

const room: PartitionRoom = { size: [16, 12], wallHeight: 4 };
const wall = { id: '1', x: 0, z: 0, axis: 'x' as const, length: 2.6, height: 3 };

describe('usePartitionEditor', () => {
  it('adds a wall where the room lets it stand, with a fresh id, and selects it', () => {
    const { result } = renderHook(() => usePartitionEditor([wall]));
    act(() => void expect(result.current.add(99, -3, room)).toBeNull());
    const added = result.current.partitions[1];
    expect(added.id).toBe('2');
    expect(added.x).toBeLessThan(7);
    expect(result.current.selected?.id).toBe('2');
  });

  it('refuses one on another wall or on the entrance, leaving the rest alone', () => {
    const { result } = renderHook(() => usePartitionEditor([wall]));
    act(() => void expect(result.current.add(0, 0, room)).toBe('noRoom'));
    act(() => void expect(result.current.update('1', { z: 4 }, room)).toBe('noRoom'));
    expect(result.current.partitions).toEqual([wall]);
  });

  it('a wall of a template in use can move and grow, not shrink or go', () => {
    const { result } = renderHook(() => usePartitionEditor([wall], [wall]));
    act(() => void expect(result.current.update('1', { x: 2, axis: 'z', length: 3 }, room)).toBeNull());
    act(() => void expect(result.current.update('1', { length: 2 }, room)).toBe('locked'));
    act(() => void expect(result.current.remove('1')).toBe('locked'));
    expect(result.current.partitions[0]).toMatchObject({ x: 2, axis: 'z', length: 3 });
  });
});
