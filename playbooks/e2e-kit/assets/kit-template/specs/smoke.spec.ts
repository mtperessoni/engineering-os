// The kit's own health check (`doctor`): every identity in identities.ts signs in, or reuses its saved login, and
// lands on a signed-in app. One failing here is an environment or identity problem, never a product finding.
import { test, expect } from '../fixtures';
import { IDENTITIES } from '../identities';
import { isSignedIn } from '../capabilities/sign-in';

for (const who of IDENTITIES) {
  test(`${who.name} is signed in`, { tag: ['@smoke'] }, async ({ asIdentity }) => {
    const { page } = await asIdentity(who.name);
    await page.goto('/');
    expect(await isSignedIn(page)).toBe(true);
  });
}
