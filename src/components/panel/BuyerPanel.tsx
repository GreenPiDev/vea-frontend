import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PanelLayout from '../layout/PanelLayout';
import FavoriteArtworkList from './FavoriteArtworkList';
import BuyerOfferTable from './BuyerOfferTable';
import MyOrdersList from './orders/MyOrdersList';
import AccountSettings from './account/AccountSettings';
import { MyQuestionList } from './questions/QuestionList';
import { useBuyerNavItems } from './buyerNavItems';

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

  const navItems = useBuyerNavItems();

  // 'my-offers' matches the artist/organization panels' URL for the same
  // list (offers this user made); 'offers' there means incoming offers. Any
  // other section — incl. the old /dashboard/buyer/offers — lands here.
  if (section !== 'orders' && section !== 'my-offers' && section !== 'my-questions' && section !== 'favorites' && section !== 'account') {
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
      {section === 'account' && <AccountSettings />}

      {section === 'orders' && (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-white">{t('myOrdersTitle')}</h2>
          <MyOrdersList />
        </div>
      )}

      {section === 'my-questions' && (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-white">{t('myQuestionsTitle')}</h2>
          <MyQuestionList />
        </div>
      )}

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
