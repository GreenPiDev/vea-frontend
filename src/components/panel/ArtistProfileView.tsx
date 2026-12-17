import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useUpdateArtistProfileBio, type ApiArtistProfile } from '../../lib/api/domains/artistProfiles';
import { ApiError } from '../../lib/api/client';
import PayoutAccountForm from './PayoutAccountForm';
import ProfileCard from './ProfileCard';

interface ArtistProfileViewProps {
  profile: ApiArtistProfile;
}

const READ_ONLY_INPUT =
  'cursor-not-allowed rounded-md border border-brand-300 bg-brand-200/70 px-3 py-2 text-sm text-brand-700 outline-none';

// "Profil" section — displayName/institutionName are read-only here
// (displayName has no editing UI yet; institutionName intentionally never
// does, see ArtistProfileForm.tsx's comment on why it mirrors the inviting
// organization instead of being free text). Only bio is actually editable.
// Layout: account + payout cards stacked on the left, the bio card on the
// right stretching to the left column's height (one column below lg).
export default function ArtistProfileView({ profile }: ArtistProfileViewProps) {
  const { t } = useTranslation();
  const [bio, setBio] = useState(profile.bio ?? '');
  const [error, setError] = useState<string | null>(null);
  const updateBio = useUpdateArtistProfileBio();

  const dirty = bio !== (profile.bio ?? '');

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    updateBio.mutate(bio, {
      onError: (err) => setError(err instanceof ApiError ? err.message : t('profileUpdateError')),
    });
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
        <ProfileCard title={t('profileAccountCardTitle')}>
          <label className="flex flex-col gap-1 text-sm text-brand-100">
            {t('profileDisplayNameLabel')}
            <input readOnly value={profile.displayName} className={READ_ONLY_INPUT} />
          </label>

          {profile.institutionName && (
            <label className="flex flex-col gap-1 text-sm text-brand-100">
              {t('profileInstitutionLabel')}
              <input readOnly value={profile.institutionName} className={READ_ONLY_INPUT} />
            </label>
          )}
        </ProfileCard>

        <PayoutAccountForm profile={profile} />
      </div>

      <ProfileCard title={t('profileBioLabel')}>
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-3">
          <textarea
            aria-label={t('profileBioLabel')}
            maxLength={5000}
            rows={8}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="flex-1 resize-none rounded-md border border-brand-300 bg-brand-200 px-3 py-2 text-sm text-brand-900 outline-none focus:border-brand-500"
          />
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={!dirty || updateBio.isPending}
              className="rounded-md bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"
            >
              {updateBio.isPending ? t('profileSaving') : t('profileSave')}
            </button>
            {updateBio.isSuccess && !dirty && <p className="text-sm text-green-400">{t('profileSaved')}</p>}
            {error && <p className="text-sm text-red-400">{error}</p>}
          </div>
        </form>
      </ProfileCard>
    </div>
  );
}
