// Accounts. ACC-01 one account per email address. ACC-04 passwords are stored hashed.
export function signUp(store, email, password, hash) {
  if (store.byEmail(email)) throw new Error("taken");      // ACC-01
  store.save({ email, hash: hash(password), verified: false });   // ACC-04
}

// ACC-02 a verified email is needed to sign in
export function signIn(store, email, password, check) {
  const a = store.byEmail(email);
  if (!a || !a.verified || !check(password, a.hash)) throw new Error("refused");
  return a;
}
