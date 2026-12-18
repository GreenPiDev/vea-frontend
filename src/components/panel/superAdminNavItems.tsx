import { useTranslation } from 'react-i18next';
import type { PanelNavItem } from '../layout/Sidebar';
import { OrganizationIcon, PeopleIcon, UserIcon } from '../layout/icons';

// Shared by SuperAdminPanel (the organizations list) and
// OrganizationDetailPage so the sidebar is identical on both — same idea as
// curatorNavItems.tsx.
export function useSuperAdminNavItems(): PanelNavItem[] {
  const { t } = useTranslation();
  // `id` is also the URL segment: /dashboard/admin/<id>.
  return [
    { id: 'organizations', label: t('orgListTitle'), icon: <OrganizationIcon /> },
    { id: 'users', label: t('usersTitle'), icon: <PeopleIcon /> },
    { id: 'account', label: t('accountTitle'), icon: <UserIcon /> },
  ];
}
