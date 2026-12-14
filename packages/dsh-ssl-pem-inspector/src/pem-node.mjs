import { createPublicKey, X509Certificate } from 'node:crypto';
import { scanPemBlocks } from './pem-browser.mjs';

export function inspectPemDocument(rawPem, nowMs = Date.now()) {
  const scan = scanPemBlocks(rawPem);
  const warnings = [];
  if (scan.hasPrivateKey) {
    warnings.push('PRIVATE KEY block detected! Secret material is redacted and never echoed.');
  }

  const certs = [];
  const publicKeys = [];

  for (const blk of scan.blocks) {
    if (blk.isPrivate || !blk.pem) continue;
    if (blk.label === 'CERTIFICATE') {
      try {
        const x = new X509Certificate(blk.pem);
        const validToMs = Date.parse(x.validTo);
        const daysRemaining = Number.isFinite(validToMs)
          ? Math.floor((validToMs - nowMs) / 86_400_000)
          : null;
        const status = daysRemaining === null
          ? 'unknown'
          : daysRemaining < 0
            ? 'expired'
            : daysRemaining <= 30
              ? 'expiring_soon'
              : 'valid';
        certs.push({
          subject: x.subject,
          issuer: x.issuer,
          validFrom: x.validFrom,
          validTo: x.validTo,
          daysRemaining,
          status,
          ca: Boolean(x.ca),
          serialNumber: x.serialNumber,
          fingerprint256: x.fingerprint256,
          subjectAltName: x.subjectAltName || '',
          keyType: x.publicKey?.asymmetricKeyType || 'unknown',
          keySize: x.publicKey?.asymmetricKeyDetails?.modulusLength
            || x.publicKey?.asymmetricKeyDetails?.namedCurve
            || null,
        });
      } catch (err) {
        warnings.push(`Certificate decode failed: ${err.message}`);
      }
    } else if (blk.label.includes('PUBLIC KEY')) {
      try {
        const pk = createPublicKey(blk.pem);
        publicKeys.push({
          label: blk.label,
          keyType: pk.asymmetricKeyType || 'unknown',
          details: pk.asymmetricKeyDetails || {},
          byteLength: blk.byteLength,
        });
      } catch (err) {
        warnings.push(`Public key decode failed: ${err.message}`);
      }
    }
  }

  return {
    blockCount: scan.count,
    hasPrivateKey: scan.hasPrivateKey,
    certs,
    publicKeys,
    warnings,
  };
}
