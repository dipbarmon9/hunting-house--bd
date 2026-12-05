/**
 * SMART HOUSE MATCHING SERVICE
 * Scores and ranks verified MongoDB properties according to tenant preferences:
 * location, budget, bedrooms, facilities, and property type.
 */
const { calculateTotalCost } = require('./totalCostService');

function matchProperties(properties, preferences = {}) {
  const prefLocation = String(preferences.location || '').trim().toLowerCase();
  const maxBudget = Number(preferences.maxBudget) || 0;
  const prefBedrooms = preferences.bedrooms !== undefined && preferences.bedrooms !== ''
    ? Number(preferences.bedrooms)
    : null;
  const prefType = String(preferences.propertyType || '').trim().toLowerCase();
  const prefFacilities = Array.isArray(preferences.facilities)
    ? preferences.facilities.map((f) => String(f).trim().toLowerCase()).filter(Boolean)
    : [];

  const scored = properties.map((propDoc) => {
    const prop = typeof propDoc.toObject === 'function' ? propDoc.toObject() : propDoc;
    const costBreakdown = calculateTotalCost(prop);
    const reasons = [];
    let score = 0;

    // 1. Location Match (30 pts)
    const propLoc = String(prop.location || '').toLowerCase();
    const propAddr = String(prop.address || '').toLowerCase();
    if (!prefLocation) {
      score += 20;
    } else if (propLoc === prefLocation) {
      score += 30;
      reasons.push(`Exact neighborhood match (${prop.location})`);
    } else if (propLoc.includes(prefLocation) || propAddr.includes(prefLocation)) {
      score += 22;
      reasons.push(`Near preferred zone (${prop.location})`);
    }

    // 2. Budget Match (30 pts) - checks base rent & total estimated cost
    if (!maxBudget || maxBudget <= 0) {
      score += 20;
    } else if (costBreakdown.totalMonthlyCost <= maxBudget) {
      score += 30;
      reasons.push(`Total cost (${costBreakdown.totalMonthlyCost} BDT) fits within budget`);
    } else if (prop.rent <= maxBudget) {
      score += 22;
      reasons.push(`Base rent fits budget (utilities add ${costBreakdown.totalMonthlyCost - prop.rent} BDT)`);
    } else if (prop.rent <= maxBudget * 1.15) {
      score += 10;
      reasons.push('Slightly above target budget (within 15%)');
    }

    // 3. Bedrooms Match (20 pts)
    if (prefBedrooms === null || Number.isNaN(prefBedrooms)) {
      score += 15;
    } else if (prop.bedrooms === prefBedrooms) {
      score += 20;
      reasons.push(`Exact ${prop.bedrooms} bedroom match`);
    } else if (prop.bedrooms > prefBedrooms && prop.bedrooms <= prefBedrooms + 1) {
      score += 12;
      reasons.push(`${prop.bedrooms} bedrooms (1 extra room)`);
    } else if (Math.abs(prop.bedrooms - prefBedrooms) === 1) {
      score += 8;
    }

    // 4. Facilities Match (15 pts)
    const propFacilities = (prop.facilities || []).map((f) => String(f).toLowerCase());
    if (prefFacilities.length === 0) {
      score += 15;
    } else {
      const matched = prefFacilities.filter((reqFac) =>
        propFacilities.some((pf) => pf.includes(reqFac) || reqFac.includes(pf))
      );
      const ratio = matched.length / prefFacilities.length;
      score += Math.round(ratio * 15);
      if (matched.length > 0) {
        reasons.push(`Matches ${matched.length}/${prefFacilities.length} desired facilities`);
      }
    }

    // 5. Property Type Bonus (5 pts)
    if (!prefType || String(prop.propertyType || '').toLowerCase() === prefType) {
      score += 5;
      if (prefType) reasons.push(`Matches ${prop.propertyType}`);
    }

    return {
      ...prop,
      matchScore: Math.min(100, score),
      matchReasons: reasons,
      costBreakdown
    };
  });

  scored.sort((a, b) => b.matchScore - a.matchScore || a.costBreakdown.totalMonthlyCost - b.costBreakdown.totalMonthlyCost);
  return scored;
}

module.exports = {
  matchProperties
};
