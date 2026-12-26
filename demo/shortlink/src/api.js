// The JSON API (ADR 0002). API-01 every answer is JSON. API-02 60 requests a minute.
export const LIMIT = 60;
export function answer(status, body) { return { status, type: "application/json", body: JSON.stringify(body) }; }
