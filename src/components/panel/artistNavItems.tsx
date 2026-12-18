import { useTranslation } from 'react-i18next';
import type { PanelNavItem } from '../layout/Sidebar';
import {
  ArtworkIcon,
  ChartIcon,
  GalleryIcon,
  HeartIcon,
  OfferMadeIcon,
  PackageIcon,
  PeopleIcon,
  QuestionIcon,
  TruckIcon, UserIcon } from '../layout/icons';

// Shared between ArtistPanel and any standalone page under its
// /dashboard/artist/* namespace (e.g. NewArtworkPage) so the sidebar stays
// identical whether the seller is on a section tab or a dedicated sub-page.
export function useArtistNavItems(): PanelNavItem[] {
  const { t } = useTranslation();
  return [
    { id: 'profile', label: t('artistProfileSectionTitle'), icon: <PeopleIcon /> },
    { id: 'artworks', label: t('artworkListTitle'), icon: <ArtworkIcon /> },
    { id: 'sales', label: t('mySalesTitle'), icon: <TruckIcon /> },
    { id: 'offers', label: t('artistOffersTitle'), icon: <GalleryIcon /> },
    { id: 'questions', label: t('receivedQuestionsTitle'), icon: <QuestionIcon /> },
    { id: 'orders', label: t('myOrdersTitle'), icon: <PackageIcon /> },
    { id: 'my-offers', label: t('myBuyerOffersTitle'), icon: <OfferMadeIcon /> },
    { id: 'stats', label: t('artistStatsTitle'), icon: <ChartIcon /> },
    { id: 'my-questions', label: t('myQuestionsTitle'), icon: <QuestionIcon /> },
    { id: 'favorites', label: t('favoritesTitle'), icon: <HeartIcon /> },
    { id: 'account', label: t('accountTitle'), icon: <UserIcon /> },
  ];
}
