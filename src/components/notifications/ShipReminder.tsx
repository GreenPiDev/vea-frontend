import { useTranslation } from 'react-i18next';
import { shipByCountdown } from '../../lib/shipByCountdown';
import { useNow } from '../../lib/useNow';
import { formatDateTime } from '../panel/orgDetailFormat';

/**
 * Second line of a "your artwork sold" notification while the order still
 * waits to be shipped: what to do and how long is left (or how late it is).
 */
export default function ShipReminder({ shipBy }: { shipBy: string }) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const { urgency, days, hours, minutes } = shipByCountdown(shipBy, now);
  const overdue = urgency === 'overdue';
  const key =
    days > 0
      ? overdue ? 'notifShipOverdueDays' : 'notifShipLeftDays'
      : overdue ? 'notifShipOverdueHours' : 'notifShipLeftHours';

  return (
    <span className={`mt-1 block text-xs font-medium ${urgency === 'ok' ? 'text-amber-800' : 'text-red-700'}`}>
      {t(key, { days, hours, minutes, date: formatDateTime(shipBy, i18n.language) })}
    </span>
  );
}
