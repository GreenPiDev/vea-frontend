import { useTranslation } from 'react-i18next';
import type { PanelNavItem } from '../layout/Sidebar';
import { ArtworkIcon, HeartIcon, PackageIcon, QuestionIcon, UserIcon } from '../layout/icons';

// Shared between BuyerPanel and its sub-pages (the order detail page), same
// as artistNavItems/curatorNavItems.
export function useBuyerNavItems(): PanelNavItem[] {
  const { t } = useTranslation();
  return [
    { id: 'orders', label: t('myOrdersTitle'), icon: <PackageIcon /> },
    { id: 'my-offers', label: t('buyerPanelTitle'), icon: <ArtworkIcon /> },
    { id: 'my-questions', label: t('myQuestionsTitle'), icon: <QuestionIcon /> },
    { id: 'favorites', label: t('favoritesTitle'), icon: <HeartIcon /> },
    { id: 'account', label: t('accountTitle'), icon: <UserIcon /> },
  ];
}
