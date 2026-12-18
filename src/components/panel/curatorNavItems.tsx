import { useTranslation } from 'react-i18next';
import type { PanelNavItem } from '../layout/Sidebar';
import {
  ArtworkIcon,
  BankIcon,
  ChartIcon,
  GalleryIcon,
  HeartIcon,
  OfferMadeIcon,
  PackageIcon,
  PeopleIcon,
  QuestionIcon,
  RemovalRequestIcon,
  RevenueIcon,
  TemplateIcon,
  TruckIcon, UserIcon } from '../layout/icons';

// Shared between CuratorPanel and any standalone page under its
// /dashboard/organization/* namespace (e.g. NewExhibitionPage) so the
// sidebar stays identical whether the curator is on a section tab or a
// dedicated sub-page.
export function useCuratorNavItems(): PanelNavItem[] {
  const { t } = useTranslation();
  return [
    { id: 'exhibitions', label: t('exhibitionListTitle'), icon: <GalleryIcon /> },
    { id: 'exhibition-templates', label: t('exhibitionTemplatesTitle'), icon: <TemplateIcon /> },
    { id: 'artists', label: t('curatorArtistsTitle'), icon: <PeopleIcon /> },
    { id: 'customers', label: t('customersTitle'), icon: <PeopleIcon /> },
    { id: 'sales', label: t('orgSalesTitle'), icon: <TruckIcon /> },
    { id: 'offers', label: t('orgOffersTitle'), icon: <ArtworkIcon /> },
    { id: 'questions', label: t('receivedQuestionsTitle'), icon: <QuestionIcon /> },
    { id: 'orders', label: t('myOrdersTitle'), icon: <PackageIcon /> },
    { id: 'my-offers', label: t('myBuyerOffersTitle'), icon: <OfferMadeIcon /> },
    { id: 'removal-requests', label: t('removalRequestsTitle'), icon: <RemovalRequestIcon /> },
    { id: 'revenue', label: t('revenueTitle'), icon: <RevenueIcon /> },
    { id: 'bank-accounts', label: t('bankAccountsTitle'), icon: <BankIcon /> },
    { id: 'stats', label: t('curatorStatsTitle'), icon: <ChartIcon /> },
    { id: 'my-questions', label: t('myQuestionsTitle'), icon: <QuestionIcon /> },
    { id: 'favorites', label: t('favoritesTitle'), icon: <HeartIcon /> },
    { id: 'account', label: t('accountTitle'), icon: <UserIcon /> },
  ];
}
