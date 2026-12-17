const credentialPatterns = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i,
  /\b(?:sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AIza[A-Za-z0-9_-]{30,}|AKIA[A-Z0-9]{16}|xox[baprs]-[A-Za-z0-9-]{15,}|npm_[A-Za-z0-9]{20,})\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /\b(?:api[_-]?key|client[_-]?secret|access[_-]?token|refresh[_-]?token|password|passwd)\s*[:=]\s*["'`]?[^\s"'`]{8,}/i,
];

export function isCredentialFileName(name) {
  const normalized = String(name || "").toLowerCase();
  return normalized === ".env" ||
    normalized.startsWith(".env.") ||
    /\.(?:pem|key)$/i.test(normalized);
}

export function containsCredentialLikeText(text) {
  return credentialPatterns.some((pattern) => pattern.test(text));
}
