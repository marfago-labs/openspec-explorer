// Counting visits. AN-01 one visit for each redirect. AN-02 no IP address or other personal data is kept.
export function count(store, code, day) { store.add(code, day, 1); }
