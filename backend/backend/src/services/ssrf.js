import dns from 'node:dns/promises';
import net from 'node:net';

const BLOCKED_HOSTS = new Set([
  'localhost',
  'metadata.google.internal',
  'metadata',
]);

function fail(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

export function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    );
  }
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    if (l === '::1' || l === '::') return true;
    if (l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe80')) return true;
    if (l.startsWith('::ffff:')) {
      const v4 = l.slice(7);
      return net.isIPv4(v4) ? isPrivateIp(v4) : true;
    }
  }
  return false;
}

export async function assertSafeUrl(input) {
  let url;
  try {
    url = new URL(input);
  } catch {
    throw fail('The URL format is invalid');
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    throw fail('Only http or https URLs are allowed');
  }
  if (url.username || url.password) {
    throw fail('A username or password is not allowed in the URL');
  }

  const host = url.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host) || host.endsWith('.local') || host.endsWith('.internal')) {
    throw fail('This address is not allowed');
  }

  let addresses;
  try {
    addresses = await dns.lookup(host, { all: true });
  } catch {
    throw fail('Could not resolve this domain');
  }

  if (addresses.some((a) => isPrivateIp(a.address))) {
    throw fail('Private or internal addresses are not allowed');
  }

  return url.href;
}