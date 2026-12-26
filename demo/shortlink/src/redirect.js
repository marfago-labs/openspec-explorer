// Opening a code. LNK-03: redirect when known, "not found" otherwise.
export function open(store, code) {
  const link = store.get(code);
  return link ? { status: 302, location: link.url } : { status: 404 };
}
