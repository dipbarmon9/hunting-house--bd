/**
 * TOTAL COST CALCULATION SERVICE
 * Computes transparent monthly out-of-pocket living costs for Bangladeshi rentals.
 */

const GAS_COST_MAP = {
  'Titas Pipeline': 1080,
  'Karnaphuli Gas': 1080,
  'LPG Cylinder': 1600,
  'LPG Central': 1600,
  None: 0
};

function getGasCost(gasType = 'Titas Pipeline') {
  return GAS_COST_MAP[gasType] ?? 1080;
}

function calculateTotalCost({
  rent = 0,
  serviceCharge = 0,
  utilitiesEstimate = 0,
  gasType = 'Titas Pipeline',
  additionalCosts = 0,
  advanceMonths = 2,
  size = 0
}) {
  const baseRent = Math.max(0, Number(rent) || 0);
  const service = Math.max(0, Number(serviceCharge) || 0);
  const utilities = Math.max(0, Number(utilitiesEstimate) || 0);
  const gasCost = getGasCost(gasType);
  const extra = Math.max(0, Number(additionalCosts) || 0);
  const months = Math.max(0, Number(advanceMonths) || 0);
  const sqft = Math.max(0, Number(size) || 0);

  const totalMonthlyCost = baseRent + service + utilities + gasCost + extra;
  const securityDeposit = baseRent * months;
  const rentPerSqFt = sqft > 0 ? Math.round((baseRent / sqft) * 100) / 100 : 0;

  return {
    baseRent,
    serviceCharge: service,
    utilitiesEstimate: utilities,
    gasType,
    gasCost,
    additionalCosts: extra,
    totalMonthlyCost,
    advanceMonths: months,
    securityDeposit,
    rentPerSqFt
  };
}

module.exports = {
  GAS_COST_MAP,
  getGasCost,
  calculateTotalCost
};
