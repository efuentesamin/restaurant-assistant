import { describe, expect, it } from 'vitest';
import { AggregateRoot, createUuidV7, type DomainEvent } from './index.js';

class ExampleAggregate extends AggregateRoot {
    recordFact(event: DomainEvent): void {
        this.record(event);
    }
}

describe('domain event immutability and order', () => {
    it('copies and freezes nested payloads while retaining FIFO order across drains', () => {
        const root = new ExampleAggregate();
        const details = { items: [{ quantity: 1 }] };
        root.recordFact({ type: 'first', payload: details });
        root.recordFact({ type: 'second', payload: { ordinal: 2 } });
        details.items[0].quantity = 99;

        const pending = root.domainEvents;
        expect(pending.map((event) => event.type)).toEqual(['first', 'second']);
        expect(pending[0].payload).toEqual({ items: [{ quantity: 1 }] });
        expect(Object.isFrozen(pending)).toBe(true);
        expect(Object.isFrozen(pending[0])).toBe(true);
        expect(Object.isFrozen(pending[0].payload)).toBe(true);
        const items = pending[0].payload.items;
        if (!Array.isArray(items) || items.length === 0) throw new Error('Expected event items');
        const firstItem: unknown = items[0];
        if (firstItem === null || typeof firstItem !== 'object') {
            throw new Error('Expected an object in event items');
        }
        expect(Object.isFrozen(items)).toBe(true);
        expect(Object.isFrozen(firstItem)).toBe(true);
        expect(() => Object.assign(firstItem, { quantity: 5 })).toThrow();
        expect(() => Object.assign(pending, { 0: { type: 'corrupt', payload: {} } })).toThrow();

        const drained = root.drainDomainEvents();
        expect(drained).toEqual(pending);
        expect(root.domainEvents).toEqual([]);
        root.recordFact({ type: 'third', payload: {} });
        expect(root.drainDomainEvents().map((event) => event.type)).toEqual(['third']);
        expect(drained.map((event) => event.type)).toEqual(['first', 'second']);
    });
});

describe('UUIDv7 clock injection', () => {
    it('encodes injected Unix milliseconds, version 7 and RFC variant with fresh randomness', () => {
        const instant = new Date('2025-04-05T06:07:08.123Z');
        const clock = { now: () => instant };
        const first = createUuidV7(clock);
        const second = createUuidV7(clock);
        expect(first).toMatch(
            /^[a-f0-9]{8}-[a-f0-9]{4}-7[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
        );
        expect(first).not.toBe(second);
        expect(Number.parseInt(first.replaceAll('-', '').slice(0, 12), 16)).toBe(instant.getTime());
        expect(createUuidV7({ now: () => new Date(0) }).startsWith('00000000-0000-7')).toBe(true);
    });

    it('rejects invalid clock values instead of emitting malformed identifiers', () => {
        expect(() => createUuidV7({ now: () => new Date(Number.NaN) })).toThrow(RangeError);
        expect(() => createUuidV7({ now: () => new Date(-1) })).toThrow(RangeError);
        expect(() => createUuidV7({ now: () => new Date(0x1000000000000) })).toThrow(RangeError);
    });
});
