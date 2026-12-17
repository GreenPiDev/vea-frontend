import { describe, expect, it } from 'vitest';
import { formatClock, shipByCountdown } from './shipByCountdown';

const SHIP_BY = '2026-12-22T09:00:00.000Z';
const at = (iso: string) => new Date(iso).getTime();

describe('shipByCountdown', () => {
  it('splits the time left into days and a clock', () => {
    const c = shipByCountdown(SHIP_BY, at('2026-12-19T04:52:51.000Z'));
    expect(c).toMatchObject({ urgency: 'ok', days: 3, hours: 4, minutes: 7, seconds: 9 });
    expect(formatClock(c)).toBe('04:07:09');
  });

  it('warns under a day left', () => {
    expect(shipByCountdown(SHIP_BY, at('2026-12-21T09:00:01.000Z')).urgency).toBe('soon');
    expect(shipByCountdown(SHIP_BY, at('2026-12-21T08:59:59.000Z')).urgency).toBe('ok');
  });

  it('rounds a partial second up while time is left', () => {
    const c = shipByCountdown(SHIP_BY, at('2026-12-22T08:59:58.600Z'));
    expect(c).toMatchObject({ urgency: 'soon', days: 0, hours: 0, minutes: 0, seconds: 2 });
  });

  it('counts how late the order is once the deadline has passed', () => {
    expect(shipByCountdown(SHIP_BY, at(SHIP_BY)).urgency).toBe('overdue');
    const c = shipByCountdown(SHIP_BY, at('2026-12-23T11:30:00.000Z'));
    expect(c).toMatchObject({ urgency: 'overdue', days: 1, hours: 2, minutes: 30, seconds: 0 });
  });
});
