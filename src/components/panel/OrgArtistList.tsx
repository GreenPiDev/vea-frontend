import { currentIntlLocale } from '../../lib/i18n';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAddMyOrgArtist, useMyOrgArtists, useRemoveMyOrgArtist, type ApiOrgArtist } from '../../lib/api/domains/organizations';
import { ApiError } from '../../lib/api/client';
import GenericTable, { type GenericTableColumn } from '../common/GenericTable';
import ConfirmModal from '../common/ConfirmModal';
import Tooltip from '../layout/Tooltip';
import { CopyIcon, TrashIcon } from '../layout/icons';
import toast from 'react-hot-toast';
import { copyToClipboard } from '../../lib/copyToClipboard';

// Same list+add+remove shape as OrgAdminList.tsx, but "mine" — the ADMIN's
// own organization, no id prop needed (backend derives it from the JWT).
// A row opens that artist's detail page (OrgArtistDetailPage.tsx).
export default function OrgArtistList() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: artists, isLoading } = useMyOrgArtists();
  const addArtist = useAddMyOrgArtist();
  const removeArtist = useRemoveMyOrgArtist();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  // Same confirm-before-remove step as OrgAdminList.tsx.
  const [pendingRemove, setPendingRemove] = useState<ApiOrgArtist | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    addArtist.mutate(email, {
      onSuccess: () => setEmail(''),
      onError: (err: unknown) => setError(err instanceof ApiError ? err.message : t('artistAddError')),
    });
  }

  const columns: GenericTableColumn<ApiOrgArtist>[] = [
    {
      key: 'name',
      header: t('artistColName'),
      render: (artist) =>
        artist.artistProfile ? (
          <span className="text-brand-900">{artist.artistProfile.displayName}</span>
        ) : (
          <span className="text-xs text-brand-500">{t('artistProfilePending')}</span>
        ),
    },
    {
      key: 'email',
      header: t('artistColEmail'),
      render: (artist) => (
        <span className="inline-flex items-center gap-1.5 text-brand-900">
          {artist.email}
          <Tooltip label={t('copyEmail')} placement="top">
            <button
              type="button"
              onClick={(e) => {
                // Row click navigates to the detail page; copying must not.
                e.stopPropagation();
                void copyToClipboard(artist.email).then((ok) =>
                  ok ? toast.success(t('emailCopied')) : toast.error(t('copyFailed')),
                );
              }}
              aria-label={t('copyEmail')}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-brand-500 transition-colors hover:bg-brand-100 hover:text-brand-800"
            >
              <CopyIcon className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
        </span>
      ),
    },
    {
      key: 'joined',
      header: t('artistColJoined'),
      render: (artist) => (
        <span className="text-brand-700">{new Date(artist.createdAt).toLocaleDateString(currentIntlLocale())}</span>
      ),
    },
    {
      key: 'artworkCount',
      header: t('artistColArtworkCount'),
      render: (artist) => (
        <span className="text-brand-700">{artist.artistProfile?._count.artworks ?? 0}</span>
      ),
    },
    {
      key: 'actions',
      header: t('artworkListColActions'),
      render: (artist) => (
        <Tooltip label={t('artistRemove')} placement="top">
          <button
            type="button"
            onClick={(e) => {
              // The row itself navigates to the detail page (see GenericTable's onRowClick).
              e.stopPropagation();
              setPendingRemove(artist);
            }}
            aria-label={t('artistRemove')}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-red-300 text-red-600 transition-colors hover:bg-red-50 hover:text-red-800"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        </Tooltip>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-white">{t('curatorArtistsTitle')}</h2>

      <GenericTable
        columns={columns}
        data={artists}
        getRowKey={(artist) => artist.id}
        isLoading={isLoading}
        emptyMessage={t('artistEmpty')}
        onRowClick={(artist) => navigate(`/dashboard/organization/artists/${artist.id}`)}
      />

      <form onSubmit={handleSubmit} className="flex w-full flex-col gap-2 rounded-md bg-brand-50 p-4 shadow-sm">
        <label className="flex flex-col gap-1 text-sm text-brand-800">
          {t('artistEmailLabel')}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-md border border-brand-300 bg-white px-3 py-2 text-sm text-brand-900 outline-none focus:border-brand-500"
          />
        </label>
        <button
          type="submit"
          disabled={addArtist.isPending}
          className="self-start rounded-md bg-brand-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"
        >
          {addArtist.isPending ? t('artistAdding') : t('artistAdd')}
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>

      {pendingRemove && (
        <ConfirmModal
          message={t('artistRemoveConfirm', { email: pendingRemove.email })}
          confirmLabel={t('artistRemove')}
          tone="danger"
          isSubmitting={removeArtist.isPending}
          onConfirm={() =>
            // Success/error toasts come from the mutation's meta (global MutationCache).
            removeArtist.mutate(pendingRemove.id, { onSettled: () => setPendingRemove(null) })
          }
          onCancel={() => setPendingRemove(null)}
        />
      )}
    </div>
  );
}
