import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import OrganizationList from './OrganizationList';
import AllUsersList from './users/AllUsersList';
import PanelLayout from '../layout/PanelLayout';
import AccountSettings from './account/AccountSettings';
import { useSuperAdminNavItems } from './superAdminNavItems';

interface SuperAdminPanelProps {
  onBack: () => void;
  section?: 'organizations' | 'users' | 'account';
}

// Platform-vendor screen (SUPERADMIN role only): create Organizations and
// assign/remove their ADMIN users — the thing that lets several ADMIN
// accounts at the same firm share one CuratorPanel exhibition pool (see
// vea-api's Exhibition.organizationId).
// OrganizationList.tsx rows open the organization's detail page
// (OrganizationDetailPage.tsx). The second section lists every user. Routes:
// /dashboard/admin/{organizations,users} (see Dashboard.tsx).
export default function SuperAdminPanel({ onBack, section = 'organizations' }: SuperAdminPanelProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const navItems = useSuperAdminNavItems();

  return (
    <PanelLayout
      title={t('orgPanelTitle')}
      navItems={navItems}
      activeSectionId={section}
      onSelectSection={(id) => navigate(`/dashboard/admin/${id}`)}
      onBack={onBack}
      fullWidth
    >
      {section === 'organizations' && <OrganizationList />}
      {section === 'account' && <AccountSettings />}
      {section === 'users' && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-white">{t('usersTitle')}</h2>
          <AllUsersList />
        </div>
      )}
    </PanelLayout>
  );
}
