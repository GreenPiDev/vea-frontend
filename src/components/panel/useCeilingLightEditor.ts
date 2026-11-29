import { useRef, useState } from 'react';
import type { CeilingLightPoint } from '../../lib/api/domains/exhibitionTemplates';

// Mirrors vea-api's src/exhibitions/dto/scene-config.dto.ts's MAX_CEILING_LIGHTS —
// same cross-repo-sync caveat as SOCKET_EVENTS/SUPPORTED_CURRENCIES (no shared
// package between the two repos).
export const MAX_CEILING_LIGHTS = 24;

// Mirrors vea-api's CeilingLightDto width/depth limits.
export const PANEL_SIZE_RANGE = { min: 0.3, max: 10 };
const DEFAULT_PANEL_SIZE = { width: '2', depth: '1' };

export type CeilingLightType = NonNullable<CeilingLightPoint['type']>;

interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Keeps a panel's centre far enough from the edges for the whole panel to stay inside; centred if it can't fit. */
export function clampPanelCenter(x: number, z: number, width: number, depth: number, bounds: Bounds) {
  const clamp = (v: number, min: number, max: number) => (min > max ? (min + max) / 2 : Math.min(Math.max(v, min), max));
  return {
    x: clamp(x, bounds.minX + width / 2, bounds.maxX - width / 2),
    z: clamp(z, bounds.minZ + depth / 2, bounds.maxZ - depth / 2),
  };
}

const isValidPanelSize = (v: number) => v >= PANEL_SIZE_RANGE.min && v <= PANEL_SIZE_RANGE.max;

interface PlacedLight extends CeilingLightPoint {
  /** Local-only, for React keys/removal — never sent to the backend (see `lights` below). */
  id: number;
}

/**
 * Free-placement state behind CeilingLightEditor.tsx: click an empty point on
 * the floor plan to add a light, click an existing marker to remove it —
 * shared by ExhibitionTemplateForm.tsx (rectangle + custom room shapes) and
 * ExhibitionForm.tsx's ad-hoc "kendi salonumu çizeyim" custom room. Omitted/
 * empty on submit falls back to galleryLayout.ts's auto-generated grid (see
 * buildRoomLayout/buildCustomRoomLayout's ceilingLights param), so a curator
 * who never opens this editor sees no behavior change at all.
 */
export function useCeilingLightEditor(initial?: CeilingLightPoint[]) {
  const [placed, setPlaced] = useState<PlacedLight[]>(
    () => (initial ?? []).map((p, i) => ({ ...p, id: i }))
  );
  const nextId = useRef(placed.length);
  // What the next click places. Sizes are kept as typed (strings) so a half-typed value isn't rewritten.
  const [type, setType] = useState<CeilingLightType>('spot');
  const [panelSize, setPanelSize] = useState(DEFAULT_PANEL_SIZE);
  const width = Number(panelSize.width);
  const depth = Number(panelSize.depth);
  const isPanelSizeValid = isValidPanelSize(width) && isValidPanelSize(depth);

  /** The fixture a click at (x, z) would add — also drives the editor's hover preview. Null while the size is invalid. */
  function draftAt(x: number, z: number, bounds: Bounds): CeilingLightPoint | null {
    if (type === 'spot') return { x, z };
    if (!isPanelSizeValid) return null;
    return { ...clampPanelCenter(x, z, width, depth, bounds), type, width, depth };
  }

  function addLight(x: number, z: number, bounds: Bounds) {
    const draft = draftAt(x, z, bounds);
    if (!draft) return;
    setPlaced((prev) => {
      if (prev.length >= MAX_CEILING_LIGHTS) return prev;
      return [...prev, { id: nextId.current++, ...draft }];
    });
  }

  function rotatePanel() {
    setPanelSize((prev) => ({ width: prev.depth, depth: prev.width }));
  }

  function removeLight(id: number) {
    setPlaced((prev) => prev.filter((p) => p.id !== id));
  }

  return {
    placed,
    lights: placed.map(({ id: _id, ...light }): CeilingLightPoint => light),
    type,
    setType,
    panelSize,
    setPanelSize,
    isPanelSizeValid,
    rotatePanel,
    draftAt,
    canAddMore: placed.length < MAX_CEILING_LIGHTS,
    addLight,
    removeLight,
  };
}

export type CeilingLightEditorState = ReturnType<typeof useCeilingLightEditor>;
