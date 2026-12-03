import { confirm } from '@inquirer/prompts';
import { Formatter, UserCancelError } from '@agenzo/cli-core';

/** Terms of Service link shown during `auth login`. A fixed constant: not configurable. */
export const TERMS_URL = 'https://agenzo-token.agenzo.com/en/terms';

/**
 * Existing account: show the link only. No confirmation, no blocking.
 * stderr only, so the stdout payload (`--format json`) is never affected.
 */
export function showTermsLink(): void {
  console.error(Formatter.status('info', `Terms of Service: ${TERMS_URL}`));
}

/**
 * New email (about to create an organization): show the link and require
 * agreement before anything is sent to /auth/register.
 *
 * - Interactive: ask "y/N" (default No); declining throws UserCancelError
 *   (CLIENT_ABORTED, exit 5).
 * - `assumeYes` (global `--yes`): print the link and continue without asking.
 *
 * Both the notice and the prompt go to stderr so `--format json` stdout stays clean.
 */
export async function requireTermsAgreement(assumeYes: boolean): Promise<void> {
  console.error(
    Formatter.status(
      'info',
      `Creating a new organization. By continuing, you agree to the Terms of Service: ${TERMS_URL}`,
    ),
  );
  if (assumeYes) {
    return;
  }

  const agreed = await confirm(
    { message: 'Do you agree to the Terms of Service?', default: false },
    { output: process.stderr },
  );
  if (!agreed) {
    throw new UserCancelError(
      'Terms of Service not accepted. An organization cannot be created without agreeing to the terms.',
    );
  }
}
