# Lessons learned — engineering-basics

- Session vs JWT (interview favourite; the cheat sheet only covers JWT signing): a session is stateful (server stores it; easy to revoke; needs shared storage when scaled out). A JWT is stateless (server only checks the signature; revoking before expiry needs a denylist or short expiry plus refresh tokens). The payload is only Base64, so anyone can read it; never put secrets in it. Storage: an HttpOnly + Secure + SameSite cookie resists XSS theft but needs CSRF protection; localStorage is open to XSS. Verify `alg` against an allowlist and never accept `none`.
- Database examples found online are often MySQL: translate them to the user's engine and check the query plan before and after.
