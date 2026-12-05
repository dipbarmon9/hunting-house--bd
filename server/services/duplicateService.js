/**
 * DUPLICATE LISTING DETECTION SERVICE
 * Compares MongoDB property listings using normalized address tokenization,
 * image signature overlap, and structural/rent proximity.
 */

const STOP_WORDS = new Set([
  'dhaka', 'bangladesh', 'bd', 'road', 'rd', 'house', 'block', 'blk',
  'sector', 'sec', 'avenue', 'ave', 'lane', 'plot', 'flat', 'apt',
  'apartment', 'floor', 'near', 'beside', 'in', 'at', 'of', 'the', 'and'
]);

function normalizeTokens(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token && !STOP_WORDS.has(token));
}

function jaccardSimilarity(tokensA, tokensB) {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

function normalizeImageUrl(url) {
  return String(url || '').trim().split('?')[0].toLowerCase();
}

function computePairSimilarity(propA, propB) {
  const reasons = [];
  let score = 0;

  // 1. Exact/Normalized Address & Location Similarity (max 45 pts)
  const locA = String(propA.location || '').trim().toLowerCase();
  const locB = String(propB.location || '').trim().toLowerCase();
  const addrNormA = String(propA.address || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const addrNormB = String(propB.address || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  const tokensA = normalizeTokens(`${propA.location} ${propA.address}`);
  const tokensB = normalizeTokens(`${propB.location} ${propB.address}`);
  const addrSim = jaccardSimilarity(tokensA, tokensB);

  if (addrNormA && addrNormA === addrNormB) {
    score += 45;
    reasons.push('Exact matching street address');
  } else if (addrSim >= 0.5) {
    const pts = Math.round(addrSim * 40);
    score += pts;
    reasons.push(`${Math.round(addrSim * 100)}% address token overlap`);
  } else if (locA && locA === locB) {
    score += 12;
  }

  // 2. Image Overlap Check (max 35 pts)
  const imgsA = new Set((propA.images || []).map(normalizeImageUrl).filter(Boolean));
  const imgsB = (propB.images || []).map(normalizeImageUrl).filter(Boolean);
  const sharedImages = imgsB.filter((img) => imgsA.has(img));

  if (sharedImages.length > 0) {
    score += 35;
    reasons.push(`${sharedImages.length} identical image URL(s)`);
  }

  // 3. Structural & Rent Proximity (max 20 pts)
  if (propA.propertyType === propB.propertyType) {
    score += 5;
  }
  if (propA.bedrooms === propB.bedrooms && propA.bathrooms === propB.bathrooms) {
    score += 7;
    reasons.push(`Identical layout (${propA.bedrooms} Bed / ${propA.bathrooms} Bath)`);
  }

  const sizeA = Number(propA.size) || 0;
  const sizeB = Number(propB.size) || 0;
  if (sizeA > 0 && sizeB > 0) {
    const sizeDiff = Math.abs(sizeA - sizeB) / Math.max(sizeA, sizeB);
    if (sizeDiff <= 0.1) {
      score += 4;
    }
  }

  const rentA = Number(propA.rent) || 0;
  const rentB = Number(propB.rent) || 0;
  if (rentA > 0 && rentB > 0) {
    const rentDiff = Math.abs(rentA - rentB) / Math.max(rentA, rentB);
    if (rentDiff <= 0.12) {
      score += 4;
      reasons.push('Similar monthly rent (within 12%)');
    }
  }

  const ownerA = propA.ownerId && (propA.ownerId._id || propA.ownerId).toString();
  const ownerB = propB.ownerId && (propB.ownerId._id || propB.ownerId).toString();
  if (ownerA && ownerB && ownerA !== ownerB && score >= 50) {
    reasons.push('Posted by different accounts (potential broker/clone)');
  }

  const clampedScore = Math.min(100, score);
  const severity = clampedScore >= 75 ? 'High' : clampedScore >= 55 ? 'Medium' : 'Low';

  return {
    score: clampedScore,
    severity,
    reasons
  };
}

/**
 * Scan all properties in the list and return flagged duplicate pairs (score >= threshold).
 */
function findDuplicatePairs(properties, threshold = 55) {
  const alerts = [];

  for (let i = 0; i < properties.length; i++) {
    for (let j = i + 1; j < properties.length; j++) {
      const propA = properties[i];
      const propB = properties[j];
      const result = computePairSimilarity(propA, propB);

      if (result.score >= threshold) {
        alerts.push({
          confidence: result.score,
          severity: result.severity,
          reasons: result.reasons,
          propertyA: propA,
          propertyB: propB
        });
      }
    }
  }

  alerts.sort((a, b) => b.confidence - a.confidence);
  return alerts;
}

module.exports = {
  computePairSimilarity,
  findDuplicatePairs
};
