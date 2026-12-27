import { familyAddressNameSchema } from '@number-island/shared';
import { eq, sql } from 'drizzle-orm';
import type { MiddlewareHandler } from 'hono';
import { families } from '../db/schema';
import type { AppBindings } from '../env';
import { ApiError } from '../lib/errors';

const dnsLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

function unknownAddress(): never {
  throw new ApiError('unknown_family', 'No island at this address.');
}

/** Only the URL that reached the Worker names the family. Ignore forwarded hosts and ports. */
function addressName(host: string, base: string): string {
  if (host.length > 253 || !base.split('.').every((part) => dnsLabel.test(part))) {
    return unknownAddress();
  }
  if (host === base) return '';
  if (!host.endsWith(`.${base}`)) return unknownAddress();
  const name = familyAddressNameSchema.safeParse(host.slice(0, -base.length - 1));
  return name.success ? name.data : unknownAddress();
}

/** Run before route handlers, validation and rate limits. Address alone never authenticates. */
export const resolveFamily: MiddlewareHandler<AppBindings> = async (c, next) => {
  const base = c.env.FAMILY_ADDRESS_BASE?.trim().toLowerCase();
  if (!base) {
    // Single-family deployments accept any host. Inline this in the credential lookups so public
    // routes (including health) need no extra query, even with an empty database.
    c.set('addressFamilyId', sql<string>`(SELECT id FROM families WHERE address_name = '')`);
    return next();
  }

  const name = addressName(new URL(c.req.url).hostname.toLowerCase(), base);
  const db = c.get('db');
  const [family] = await db
    .select({ id: families.id })
    .from(families)
    .where(eq(families.addressName, name));
  if (family) {
    c.set('addressFamilyId', family.id);
  } else if (name !== '' || c.req.method !== 'POST' || c.req.path !== '/api/setup') {
    return unknownAddress();
  }
  await next();
};
