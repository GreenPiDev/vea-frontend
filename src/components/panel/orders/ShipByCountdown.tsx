import { useTranslation } from 'react-i18next';
import { formatClock, shipByCountdown, type ShipByUrgency } from '../../../lib/shipByCountdown';
import { useNow } from '../../../lib/useNow';
import { formatDateTime } from '../orgDetailFormat';

const TONE: Record<ShipByUrgency, string> = {
  ok: 'bg-brand-100 text-brand-900',
  soon: 'bg-amber-100 text-amber-900',
  overdue: 'bg-red-100 text-red-800',
};

/**
 * Live countdown to an order's ship-by deadline (payment + the business days
 * the seller promised on the artwork); turns amber under a day and red,
 * counting up, once late. All rows share one 1-second clock (useNow).
 */
export default function ShipByCountdown({ shipBy }: { shipBy: string }) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const countdown = shipByCountdown(shipBy, now);
  const clock = formatClock(countdown);
  const overdue = countdown.urgency === 'overdue';
  const label =
    countdown.days > 0
      ? t(overdue ? 'shipByOverdueDays' : 'shipByLeftDays', { days: countdown.days, clock })
      : t(overdue ? 'shipByOverdue' : 'shipByLeft', { clock });

  return (
    <div className="whitespace-nowrap">
      <span
        className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium tabular-nums ${TONE[countdown.urgency]}`}
        role="timer"
      >
        {label}
      </span>
      <p className="mt-1 text-xs text-brand-500">
        {t('shipByDeadline', { date: formatDateTime(shipBy, i18n.language) })}
      </p>
    </div>
  );
}
