// The ship-by countdown in the sales tables ("Satışlarım" / "Satışlar"):
// time left until ApiOrder.shipBy (payment + the promised business days),
// or how late the order is once it has passed. Pure — the ticking lives in
// lib/useNow.ts, the rendering in panel/orders/ShipByCountdown.tsx.

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Under this much time left the countdown turns to a warning tone. */
export const SHIP_BY_WARNING_MS = DAY_MS;

export type ShipByUrgency = 'ok' | 'soon' | 'overdue';

export interface ShipByCountdown {
  urgency: ShipByUrgency;
  /** Whole parts of the time left (or, when overdue, of the time past the deadline). */
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function shipByCountdown(shipBy: string | Date, now: number): ShipByCountdown {
  const left = new Date(shipBy).getTime() - now;
  const overdue = left <= 0;
  // Counted in whole seconds, rounded the way a clock reads: 1.4 s left still shows 00:00:01.
  const total = overdue ? Math.floor(-left / SECOND_MS) : Math.ceil(left / SECOND_MS);
  const ms = total * SECOND_MS;
  return {
    urgency: overdue ? 'overdue' : left <= SHIP_BY_WARNING_MS ? 'soon' : 'ok',
    days: Math.floor(ms / DAY_MS),
    hours: Math.floor((ms % DAY_MS) / HOUR_MS),
    minutes: Math.floor((ms % HOUR_MS) / MINUTE_MS),
    seconds: Math.floor((ms % MINUTE_MS) / SECOND_MS),
  };
}

/** "04:07:09" — the clock part under a day. */
export function formatClock({ hours, minutes, seconds }: ShipByCountdown): string {
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}
