import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../lib/i18n';
import type { ApiExhibitionTemplate } from '../../lib/api/domains/exhibitionTemplates';
import { ROOM_PRESETS } from '../3d/roomPresets';
import ExhibitionTemplateForm from './ExhibitionTemplateForm';

const create = vi.fn();
const update = vi.fn();
vi.mock('../../lib/api/domains/exhibitionTemplates', async (original) => ({
  ...(await original<object>()),
  useExhibitionTemplateMutations: () => ({ create: { mutate: create, isPending: false }, update: { mutate: update, isPending: false } }),
}));
vi.mock('../../lib/api/domains/furnitureAssets', async (original) => {
  const idle = () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false });
  return {
    ...(await original<object>()),
    useMyFurnitureAssets: () => ({ data: [] }),
    useFurnitureAssetMutations: () => ({ create: idle(), update: idle(), remove: idle() }),
    useUploadFurnitureModel: idle,
    useUploadFurnitureThumbnail: idle,
  };
});

const submit = (key: string) => fireEvent.click(screen.getByRole('button', { name: i18n.t(key) }));
/** What JSON would carry: drops undefined fields. */
const sent = (value: unknown) => JSON.parse(JSON.stringify(value));

describe('ExhibitionTemplateForm', () => {
  beforeEach(() => {
    create.mockReset();
    update.mockReset();
  });

  it.each(ROOM_PRESETS.map((p) => [p.id, p] as const))('picking the ready-made room %s and saving sends exactly that room', (_id, preset) => {
    render(<ExhibitionTemplateForm onDone={() => {}} />);
    fireEvent.click(screen.getByText(i18n.t(preset.nameKey)));
    submit('exhibitionTemplateFormSubmitCreate');
    expect(create).toHaveBeenCalledTimes(1);
    const payload = sent(create.mock.calls[0][0]);
    expect(payload.roomShape).toEqual({ ceilingLightsEnabled: true, ceilingLights: [], ...sent(preset.roomShape) });
    expect(payload).toMatchObject({
      name: i18n.t(preset.nameKey),
      wallHeight: preset.wallHeight,
      wallColor: preset.wallColor,
      floorColor: preset.floorColor,
      ceilingColor: preset.ceilingColor,
      textureIds: sent({ floor: preset.floorTextureId, wall: preset.wallTextureId, ceiling: preset.ceilingTextureId }),
    });
  });

  it('a blank new template sends none of the new fields', () => {
    render(<ExhibitionTemplateForm onDone={() => {}} />);
    fireEvent.change(screen.getByLabelText(i18n.t('exhibitionTemplateFormName')), { target: { value: 'Düz oda' } });
    submit('exhibitionTemplateFormSubmitCreate');
    const shape = sent(create.mock.calls[0][0]).roomShape;
    for (const key of ['skylight', 'partitions', 'look', 'artworkLighting', 'outdoor', 'glassFront']) expect(shape).not.toHaveProperty(key);
  });

  it('saving a template in use keeps its walls, and they refuse to be removed', () => {
    const preset = ROOM_PRESETS.find((p) => p.id === 'lacivert')!;
    const editing = { ...preset, id: 't1', name: 'Salon', _count: { exhibitions: 1 } } as unknown as ApiExhibitionTemplate;
    const { container } = render(<ExhibitionTemplateForm editing={editing} onDone={() => {}} />);
    expect(screen.queryByText(i18n.t('roomPresetTitle'))).toBeNull();
    const grip = container.querySelector('rect[fill="transparent"].cursor-move');
    expect(grip).not.toBeNull();
    submit('exhibitionTemplateFormSubmitUpdate');
    expect(sent(update.mock.calls[0][0]).updates.roomShape.partitions).toEqual(preset.roomShape.partitions);
  });
});
