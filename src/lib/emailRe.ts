// Kept apart from intakeOptions so client bundles that only need the email
// check do not ship the intake budget strings.
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
