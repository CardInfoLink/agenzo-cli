import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';

vi.mock('@inquirer/prompts', () => ({
  input: vi.fn(),
  password: vi.fn(),
  select: vi.fn(),
  confirm: vi.fn(),
}));

import { input, confirm } from '@inquirer/prompts';
import { exitCodeFor } from '@agenzo/cli-core';
import { AuthService } from '../src/auth/auth-service.js';
import { TERMS_URL } from '../src/auth/terms.js';
import { captureStdout, captureStderr } from './helpers.js';

const consumed = {
  status: 'CONSUMED',
  organization_id: 'org_1',
  organization: { id: 'org_1', name: 'Acme' },
  access_token: 'at',
  refresh_token: 'rt',
  expires_at: 4102444800,
};

/** Build an AuthService whose /auth/login result is controlled by `loginResult`. */
function build(loginResult: Record<string, unknown>) {
  const post = vi.fn().mockImplementation((path: string) => {
    if (path === '/auth/login') return Promise.resolve(loginResult);
    if (path === '/auth/register') {
      return Promise.resolve({ success: true, data: { magic_link_token: 'ml_new' } });
    }
    return Promise.resolve({ success: true, data: {} });
  });
  const get = vi.fn().mockResolvedValue({ success: true, data: consumed });
  const apiClient = { post, get };
  const credentialStore = { save: vi.fn() };
  const configManager = {
    setActiveOrg: vi.fn(),
    getApiHost: vi.fn().mockResolvedValue('https://agent.agenzo.com'),
  };
  const service = new AuthService(apiClient as any, credentialStore as any, configManager as any);
  return { service, post };
}

const unregistered = { success: false, errorCode: 1007, errorMessage: 'not registered' };
const registered = { success: true, data: { magic_link_token: 'ml_old' } };
const registerCalls = (post: ReturnType<typeof vi.fn>) =>
  post.mock.calls.filter((c) => c[0] === '/auth/register');

beforeEach(() => {
  vi.mocked(input).mockResolvedValue('Acme');
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(input).mockReset();
  vi.mocked(confirm).mockReset();
});

describe('auth login: Terms of Service', () => {
  it('new email + agree: shows link, asks (default No), then calls /auth/register', async () => {
    vi.mocked(confirm).mockResolvedValue(true);
    const { service, post } = build(unregistered);
    captureStdout();
    const err = captureStderr();

    const result = await service.login('new@example.com', { quiet: true });

    expect(result.isNewRegistration).toBe(true);
    expect(err.text()).toContain(TERMS_URL);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(vi.mocked(confirm).mock.calls[0][0]).toMatchObject({ default: false });
    // prompt goes to stderr, not stdout
    expect(vi.mocked(confirm).mock.calls[0][1]).toMatchObject({ output: process.stderr });
    expect(registerCalls(post)).toHaveLength(1);
  });

  it('new email + decline: throws CLIENT_ABORTED (exit 5), never calls /auth/register', async () => {
    vi.mocked(confirm).mockResolvedValue(false);
    const { service, post } = build(unregistered);
    captureStdout();
    captureStderr();

    const e = await service.login('new@example.com', { quiet: true }).catch((x) => x);

    expect(e).toMatchObject({ code: 'CLIENT_ABORTED' });
    expect(e.message).toContain('Terms of Service not accepted');
    expect(exitCodeFor(e)).toBe(5);
    expect(registerCalls(post)).toHaveLength(0);
    // no org-name prompt, no polling (magic link never requested)
    expect(input).not.toHaveBeenCalled();
  });

  it('new email + --yes: prints link, no confirm prompt, continues to register', async () => {
    const { service, post } = build(unregistered);
    captureStdout();
    const err = captureStderr();

    await service.login('new@example.com', { quiet: true, assumeYes: true });

    expect(err.text()).toContain(TERMS_URL);
    expect(confirm).not.toHaveBeenCalled();
    expect(registerCalls(post)).toHaveLength(1);
  });

  it('existing email: prints link only, no confirm prompt, no register', async () => {
    const { service, post } = build(registered);
    captureStdout();
    const err = captureStderr();

    const result = await service.login('old@example.com', { quiet: true });

    expect(result.isNewRegistration).toBe(false);
    expect(err.text()).toContain(TERMS_URL);
    expect(confirm).not.toHaveBeenCalled();
    expect(registerCalls(post)).toHaveLength(0);
  });

  it('json mode: stdout carries no terms text (new and existing email)', async () => {
    vi.mocked(confirm).mockResolvedValue(true);
    const out = captureStdout();
    const err = captureStderr();

    await build(unregistered).service.login('new@example.com', { quiet: true });
    await build(registered).service.login('old@example.com', { quiet: true });

    expect(out.text()).not.toContain(TERMS_URL);
    expect(out.text().toLowerCase()).not.toContain('terms');
    expect(err.text()).toContain(TERMS_URL);
  });
});
