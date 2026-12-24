export type JsonValue = string | number | boolean | null | JsonObject | readonly JsonValue[];
export type JsonObject = { readonly [key: string]: JsonValue };

/** An aggregate-local fact, not a transport or outbox envelope. */
export interface DomainEvent<Payload extends JsonObject = JsonObject> {
    readonly type: string;
    readonly payload: Payload;
}

function freezeCopy(value: JsonValue): JsonValue {
    if (Array.isArray(value)) {
        return Object.freeze(value.map((item) => freezeCopy(item)));
    }
    if (value !== null && typeof value === 'object') {
        return Object.freeze(
            Object.fromEntries(Object.entries(value).map(([key, item]) => [key, freezeCopy(item)])),
        );
    }
    return value;
}

/** Own and freeze event data so later caller mutations cannot change recorded facts. */
export function snapshotEvent(event: DomainEvent): DomainEvent {
    if (event.payload === null || Array.isArray(event.payload)) {
        throw new TypeError('Domain event payload must be a JSON object');
    }
    const payload = Object.freeze(
        Object.fromEntries(
            Object.entries(event.payload).map(([key, value]) => [key, freezeCopy(value)]),
        ),
    );
    return Object.freeze({ type: event.type, payload });
}
