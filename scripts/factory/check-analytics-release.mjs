import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const target = process.argv[2] ?? fileURLToPath(new URL('../../public/factory-analytics', import.meta.url));
const approvalFile = new URL('../../content/factory/analytics-disclosure-approvals.json', import.meta.url);
const approvals = new Map();
if (fs.existsSync(approvalFile)) {
  const data = JSON.parse(fs.readFileSync(approvalFile, 'utf8'));
  if (data.version !== 1 || !data.digests || typeof data.digests !== 'object' || Array.isArray(data.digests)) {
    throw Error('Invalid public analytics disclosure approvals.');
  }
  for (const [slug, digest] of Object.entries(data.digests)) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest)) {
      throw Error('Invalid approval for an original prompt.');
    }
    approvals.set(slug, { approvedContentDigestIfApproved: digest });
  }
}

if (fs.existsSync(target)) {
  const { verifyAnalyticsDelivery } = await import('./analytics-publication.mjs');
  const checked = verifyAnalyticsDelivery(target, approvals);
  console.log('Validated ' + checked.files + ' static Factory analytics datasets.');
} else if (process.argv[2]) {
  throw Error('Static Factory analytics delivery is missing.');
}
