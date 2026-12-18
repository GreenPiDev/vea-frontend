import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMyArtistProfile } from '../../lib/api/domains/artistProfiles';
import { ApiError } from '../../lib/api/client';
import ArtistProfileForm from './ArtistProfileForm';
import ArtistProfileView from './ArtistProfileView';
import ArtworkList from './ArtworkList';
import ArtistOfferTable from './ArtistOfferTable';
import ArtistStatsTable from './ArtistStatsTable';
import FavoriteArtworkList from './FavoriteArtworkList';
import BuyerOfferTable from './BuyerOfferTable';
import MyOrdersList from './orders/MyOrdersList';
import SalesList from './orders/SalesList';
import PanelLayout from '../layout/PanelLayout';
import AccountSettings from './account/AccountSettings';
import { MyQuestionList, ReceivedQuestionList } from './questions/QuestionList';
import { useArtistNavItems } from './artistNavItems';

interface ArtistPanelProps {
  onBack: () => void;
}

type Section = 'profile' | 'artworks' | 'sales' | 'offers' | 'orders' | 'my-offers' | 'stats' | 'questions' | 'my-questions' | 'favorites' | 'account';

const SECTIONS: Section[] = ['profile', 'artworks', 'sales', 'offers', 'orders', 'my-offers', 'stats', 'questions', 'my-questions', 'favorites', 'account'];

export default function ArtistPanel({ onBack }: ArtistPanelProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { section: sectionParam } = useParams<{ section: string }>();
  const { data: profile, isLoading, error } = useMyArtistProfile();
  const navItems = useArtistNavItems();

  const hasNoProfile = error instanceof ApiError && error.status === 404;

  if (!sectionParam || !SECTIONS.includes(sectionParam as Section)) {
    return <Navigate to="/dashboard/artist/artworks" replace />;
  }
  const section = sectionParam as Section;

  return (
    <PanelLayout
      title={t('artistPanelTitle')}
      navItems={navItems}
      activeSectionId={section}
      onSelectSection={(id) => navigate(`/dashboard/artist/${id}`)}
      onBack={onBack}
      fullWidth={
        section === 'profile' ||
        section === 'offers' ||
        section === 'sales' ||
        section === 'orders' ||
        section === 'my-offers' ||
        section === 'artworks' ||
        section === 'stats' ||
        section === 'questions' ||
        section === 'my-questions' ||
        section === 'favorites' ||
        section === 'account'
      }
    >
      {isLoading && null}

      {/* Favorites don't depend on an ArtistProfile — a seller can browse and
          favorite others' work before/without filling in their own profile. */}
      {section === 'favorites' && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-white">{t('favoritesTitle')}</h2>
          <FavoriteArtworkList />
        </div>
      )}

      {/* Purchases this seller made, and sales of their own works — like
          favorites, not tied to an ArtistProfile (no profile = no sales). */}
      {section === 'orders' && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-white">{t('myOrdersTitle')}</h2>
          <MyOrdersList />
        </div>
      )}

      {section === 'sales' && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-white">{t('mySalesTitle')}</h2>
          <SalesList scope="artist" />
        </div>
      )}

      {/* Offers this seller made on others' work — like favorites, not tied to
          an ArtistProfile. */}
      {section === 'my-offers' && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-white">{t('myBuyerOffersTitle')}</h2>
          <BuyerOfferTable />
        </div>
      )}

      {section === 'questions' && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-white">{t('receivedQuestionsTitle')}</h2>
          <ReceivedQuestionList />
        </div>
      )}

      {section === 'my-questions' && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-white">{t('myQuestionsTitle')}</h2>
          <MyQuestionList />
        </div>
      )}

      {section === 'account' && <AccountSettings />}

      {hasNoProfile && section !== 'account' && <ArtistProfileForm />}

      {profile && section === 'profile' && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-white">{t('artistProfileSectionTitle')}</h2>
          <ArtistProfileView profile={profile} />
        </div>
      )}

      {profile && section === 'artworks' && (
        <div className="flex flex-col gap-6">
          <p className="text-brand-100">{t('profileWelcome', { name: profile.displayName })}</p>

          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">{t('artworkListTitle')}</h2>
            <button
              onClick={() => navigate('/dashboard/artist/artworks/new-artwork')}
              className="rounded-md bg-brand-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-800"
            >
              {t('artworkNew')}
            </button>
          </div>

          <p className="rounded-md border border-brand-300 bg-brand-100 px-3 py-2 text-sm text-brand-800">
            {t('artworkPublishHint')}
          </p>

          <ArtworkList onEdit={(artwork) => navigate(`/dashboard/artist/artworks/edit/${artwork.id}`)} />
        </div>
      )}

      {profile && section === 'offers' && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-white">{t('artistOffersTitle')}</h2>
          <ArtistOfferTable />
        </div>
      )}

      {profile && section === 'stats' && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-white">{t('artistStatsTitle')}</h2>
          <ArtistStatsTable />
        </div>
      )}
    </PanelLayout>
  );
}
