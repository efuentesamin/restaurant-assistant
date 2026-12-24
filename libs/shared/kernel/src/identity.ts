declare const idBrand: unique symbol;

/** Compile-time identifier separation; validation of external IDs stays at the boundary. */
export type Id<Kind extends string> = string & { readonly [idBrand]: Kind };
export type UuidV7 = Id<'uuid-v7'>;

export interface Clock {
    now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };

/** RFC 9562 UUIDv7: 48-bit Unix milliseconds followed by CSPRNG bits. */
export function createUuidV7(clock: Clock = systemClock): UuidV7 {
    const timestamp = clock.now().getTime();
    if (!Number.isSafeInteger(timestamp) || timestamp < 0 || timestamp > 0xffffffffffff) {
        throw new RangeError(
            'UUIDv7 clock must provide a nonnegative 48-bit millisecond timestamp',
        );
    }

    const bytes = crypto.getRandomValues(new Uint8Array(16));
    let remaining = timestamp;
    for (let index = 5; index >= 0; index--) {
        bytes[index] = remaining % 256;
        remaining = Math.floor(remaining / 256);
    }
    bytes[6] = (bytes[6] & 0x0f) | 0x70;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}` as UuidV7;
}
