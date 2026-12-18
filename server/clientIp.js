const VALID_IP_REGEX = /^[0-9a-fA-F:.]{2,45}$/;

function cleanIpCandidate(raw) {
  if (!raw) return '';
  let candidate = String(raw).split(',')[0].trim();
  if (!candidate) return '';
  // Strip IPv6 brackets and optional port (e.g., [::1]:12345)
  if (candidate.startsWith('[')) {
    const endBracket = candidate.indexOf(']');
    if (endBracket > 1) {
      candidate = candidate.slice(1, endBracket);
    }
  } else if (candidate.includes('.') && candidate.includes(':') && !candidate.startsWith('::ffff:')) {
    // Strip IPv4:port
    candidate = candidate.split(':')[0];
  }
  if (candidate.startsWith('::ffff:')) {
    candidate = candidate.slice(7);
  }
  return VALID_IP_REGEX.test(candidate) ? candidate : '';
}

export function extractClientIp(req) {
  const headers = req?.headers || {};
  const candidates = [
    headers['x-vercel-forwarded-for'],
    headers['cf-connecting-ip'],
    headers['x-forwarded-for'],
    headers['x-real-ip'],
    req?.ip,
    req?.socket?.remoteAddress,
    req?.connection?.remoteAddress,
  ];

  for (const raw of candidates) {
    const cleaned = cleanIpCandidate(raw);
    if (cleaned) {
      return cleaned;
    }
  }

  return 'unknown';
}
