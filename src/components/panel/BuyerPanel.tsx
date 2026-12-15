import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PanelLayout from '../layout/PanelLayout';
import { ArtworkIcon, HeartIcon } from '../layout/icons';
import FavoriteArtworkList from './FavoriteArtworkList';
import BuyerOfferTable from './BuyerOfferTable';

interface BuyerPanelProps {
  onBack: () => void;
}

// Landing panel for an authenticated user who is neither SUPERADMIN, ADMIN,
// nor an invited ARTIST — i.e. a plain visitor/buyer. Previously "Panel"
// dumped every such user into ArtistPanel, forcing an unwanted "create an
// artist profile" form on someone who just wants to track their offers.
// Read-only: accept/pay/deliver/release are seller/backend-owned state
// transitions, out of scope here (see offer creation's own scope note in
// ArtworkDetailCard.tsx). Third GenericTable consumer after
// OrgOfferTable.tsx/ArtistOfferTable.tsx — same fullWidth pattern as those
// two panels' offers tab.
export default function BuyerPanel({ onBack }: BuyerPanelProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { section } = useParams<{ section: string }>();

  const navItems = [
    { id: 'my-offers', label: t('buyerPanelTitle'), icon: <ArtworkIcon /> },
    { id: 'favorites', label: t('favoritesTitle'), icon: <HeartIcon /> },
  ];

  // 'my-offers' matches the artist/organization panels' URL for the same
  // list (offers this user made); 'offers' there means incoming offers. Any
  // other section — incl. the old /dashboard/buyer/offers — lands here.
  if (section !== 'my-offers' && section !== 'favorites') {
    return <Navigate to="/dashboard/buyer/my-offers" replace />;
  }

  return (
    <PanelLayout
      title={t('buyerPanelHeaderTitle')}
      navItems={navItems}
      activeSectionId={section}
      onSelectSection={(id) => navigate(`/dashboard/buyer/${id}`)}
      onBack={onBack}
      fullWidth
    >
      {section === 'favorites' && (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-white">{t('favoritesTitle')}</h2>
          <FavoriteArtworkList />
        </div>
      )}

      {section === 'my-offers' && (
      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-white">{t('buyerPanelTitle')}</h2>

        <BuyerOfferTable />
      </div>
      )}
    </PanelLayout>
  );
}
