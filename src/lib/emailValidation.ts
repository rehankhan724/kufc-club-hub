const STRICT_EMAIL_REGEX = /^[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9])?@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i;

const TYPO_DOMAINS: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "outlok.com": "outlook.com",
  "hotmal.com": "hotmail.com",
  "hotmial.com": "hotmail.com",
};

const BLOCKED_FAKE_DOMAINS = new Set([
  "test.com",
  "example.com",
  "fake.com",
  "dummy.com",
  "asdf.com",
  "abc.com",
  "xyz.com",
  "mailinator.com",
  "yopmail.com",
  "tempmail.com",
  "temp-mail.org",
  "guerrillamail.com",
  "10minutemail.com",
  "trashmail.com",
]);

export function validateStrictEmail(
  raw: string
): { ok: true; email: string } | { ok: false; error: string } {
  const email = raw.trim().toLowerCase();

  if (!email) {
    return { ok: false, error: "Email address is required" };
  }
  if (email.includes(" ") || email.includes("..") || !STRICT_EMAIL_REGEX.test(email)) {
    return { ok: false, error: "Please enter a valid email (e.g. name@gmail.com)" };
  }

  const parts = email.split("@");
  const local = parts[0] || "";
  const domain = parts[1] || "";

  if (local.length < 2) {
    return { ok: false, error: "Email username is too short" };
  }

  if (TYPO_DOMAINS[domain]) {
    return {
      ok: false,
      error: `Check email spelling — did you mean @${TYPO_DOMAINS[domain]}?`,
    };
  }

  if (BLOCKED_FAKE_DOMAINS.has(domain)) {
    return { ok: false, error: "Please enter your real personal email address" };
  }

  return { ok: true, email };
}
