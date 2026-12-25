import { errorMessage, functionErrorMessage } from '../src/lib/errors';

const http = (status: number, body: unknown) => ({
  name: 'FunctionsHttpError',
  context: { status, json: async () => body },
});

describe('errorMessage', () => {
  it('explains network failures', () => {
    expect(errorMessage(new TypeError('Network request failed'))).toMatch(/connection/);
  });

  it('keeps other messages and has a fallback', () => {
    expect(errorMessage(new Error('Invalid login credentials'))).toBe('Invalid login credentials');
    expect(errorMessage(null)).toMatch(/went wrong/);
  });
});

describe('functionErrorMessage', () => {
  it('uses the message the function sent', async () => {
    await expect(functionErrorMessage(http(429, { error: 'Daily limit' }))).resolves.toBe('Daily limit');
  });

  it('handles an expired session, being offline and unreadable replies', async () => {
    await expect(functionErrorMessage(http(401, { message: 'Invalid JWT' }))).resolves.toMatch(/log in/);
    await expect(functionErrorMessage({ name: 'FunctionsFetchError' })).resolves.toMatch(/connection/);
    await expect(functionErrorMessage(http(500, null))).resolves.toMatch(/went wrong/);
  });
});
