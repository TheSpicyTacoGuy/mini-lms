// Mirrors auth.minimum_password_length in supabase/config.jsonc.
// Supabase Auth is the authority; this keeps the on-screen rule in step with it.
// 8 is the NIST SP 800-63B floor for subscriber-chosen passwords.
export const PASSWORD_MIN_LENGTH = 8;
