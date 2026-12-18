const KEY = 'vea_device_id';

/** Random id for this browser, so vea-api can tell a new device from a known one (the "new sign-in" mail). */
export function getDeviceId(): string | undefined {
  try {
    const known = localStorage.getItem(KEY);
    if (known) return known;
    // Not crypto.randomUUID: it's missing on plain-http origins (testing from a phone on the LAN).
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(KEY, id);
    return id;
  } catch {
    return undefined;
  }
}
