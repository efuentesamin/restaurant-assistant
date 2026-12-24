import { snapshotEvent, type DomainEvent } from './domain-event.js';

/** Records local facts in mutation order; dispatch and persistence belong to the UoW. */
export abstract class AggregateRoot {
    readonly #pending: DomainEvent[] = [];

    protected record(event: DomainEvent): void {
        this.#pending.push(snapshotEvent(event));
    }

    get domainEvents(): readonly DomainEvent[] {
        return Object.freeze([...this.#pending]);
    }

    /** Take the current batch in FIFO order; events recorded afterwards form the next batch. */
    drainDomainEvents(): readonly DomainEvent[] {
        const events = Object.freeze([...this.#pending]);
        this.#pending.length = 0;
        return events;
    }
}
