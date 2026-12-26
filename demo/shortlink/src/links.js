// Creating and deleting links.
// LNK-01 a short code of 6 to 8 characters; the same address gives the same code (see ADR 0001)
// LNK-02 refuse addresses with no scheme, or a scheme other than http or https
// LNK-04 only the owner deletes
// LNK-05 a code is never issued twice

export function createLink(store, account, address) {
  const url = checkAddress(address);                       // LNK-02
  const old = store.find(account, url);
  if (old) return old.code;                                // LNK-01 same address, same code
  let code;
  do code = randomCode(); while (store.issued(code));      // LNK-05
  store.save({ code, account, url });
  return code;
}

export function deleteLink(store, account, code) {
  const link = store.get(code);
  if (!link || link.account !== account) throw new Error("refused");   // LNK-04
  store.remove(code);
}

function checkAddress(address) {
  const m = /^(\w+):\/\//.exec(address || "");
  if (!m) throw new Error("the address has no scheme");
  if (m[1] !== "http" && m[1] !== "https") throw new Error("only http and https");
  return address;
}

function randomCode() {
  const abc = "abcdefghijkmnpqrstuvwxyz23456789", n = 6 + Math.floor(Math.random() * 3);
  return Array.from({ length: n }, () => abc[Math.floor(Math.random() * abc.length)]).join("");
}
