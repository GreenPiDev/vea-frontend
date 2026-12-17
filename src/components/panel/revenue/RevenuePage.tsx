import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import Tabs, { TabPanel } from '../../common/Tabs';
import RevenueReportTab from './RevenueReportTab';
import RevenueCalculator from './RevenueCalculator';
import RevenueRatesForm from './RevenueRatesForm';

type TabId = 'report' | 'calculator' | 'rates';
const TAB_IDS: TabId[] = ['report', 'calculator', 'rates'];

/**
 * "Gelir Dağılımı" (gallery admins): what each completed sale brought the
 * artist, Agora and Green Pi Enerji; a calculator at today's rates; and the
 * rates themselves (versioned — a change applies to new sales only). The
 * active tab lives in ?tab= so it can be linked and survives a refresh.
 */
export default function RevenuePage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab') as TabId | null;
  const active: TabId = requested && TAB_IDS.includes(requested) ? requested : 'report';

  return (
    <div className="flex flex-col">
      <Tabs
        idPrefix="revenue"
        activeId={active}
        onChange={(id) => setParams(id === 'report' ? {} : { tab: id }, { replace: true })}
        tabs={[
          { id: 'report', label: t('revenueTabReport') },
          { id: 'calculator', label: t('revenueTabCalculator') },
          { id: 'rates', label: t('revenueTabRates') },
        ]}
      />
      <TabPanel idPrefix="revenue" tabId={active}>
        {active === 'report' && <RevenueReportTab />}
        {active === 'calculator' && <RevenueCalculator />}
        {active === 'rates' && <RevenueRatesForm />}
      </TabPanel>
    </div>
  );
}
