/**
 * Cash Flow for IRR calculation
 */
export interface CashFlow {
  date: Date;
  amount: number; // Positive for deposits, negative for withdrawals
}

/**
 * Calculate XIRR (Extended Internal Rate of Return) using Newton-Raphson method
 *
 * XIRR is the annualized return rate that makes the NPV (Net Present Value) of all cash flows equal to zero.
 * It accounts for irregular cash flow dates, making it more accurate than simple IRR.
 *
 * @param cashFlows - Array of cash flows with dates and amounts
 * @param guess - Initial guess for the rate (default: 0.1 = 10%)
 * @param tolerance - Convergence tolerance (default: 0.0001)
 * @param maxIterations - Maximum iterations to prevent infinite loops (default: 100)
 * @returns IRR as a percentage (e.g., 12.5 for 12.5%)
 */
export function calculateXIRR(
  cashFlows: CashFlow[],
  guess: number = 0.1,
  tolerance: number = 0.0001,
  maxIterations: number = 100
): number {
  // Validate inputs
  if (!cashFlows || cashFlows.length === 0) {
    throw new Error('Cash flows array is empty');
  }

  if (cashFlows.length === 1) {
    throw new Error('Need at least 2 cash flows to calculate IRR');
  }

  // Sort cash flows by date (oldest first)
  const sortedFlows = [...cashFlows].sort((a, b) => a.date.getTime() - b.date.getTime());

  // Check that we have both positive and negative cash flows
  const hasPositive = sortedFlows.some(cf => cf.amount > 0);
  const hasNegative = sortedFlows.some(cf => cf.amount < 0);

  if (!hasPositive || !hasNegative) {
    throw new Error('Cash flows must include both deposits (positive) and withdrawals (negative)');
  }

  const startDate = sortedFlows[0].date;

  // Helper function to calculate days between dates
  const daysBetween = (date1: Date, date2: Date): number => {
    const diffTime = date2.getTime() - date1.getTime();
    return diffTime / (1000 * 60 * 60 * 24);
  };

  // Calculate NPV for a given rate
  const calculateNPV = (rate: number): number => {
    return sortedFlows.reduce((npv, cf) => {
      const days = daysBetween(startDate, cf.date);
      const years = days / 365;
      const discount = Math.pow(1 + rate, years);
      return npv + cf.amount / discount;
    }, 0);
  };

  // Calculate derivative of NPV (for Newton-Raphson method)
  const calculateDerivative = (rate: number): number => {
    return sortedFlows.reduce((deriv, cf) => {
      const days = daysBetween(startDate, cf.date);
      const years = days / 365;
      const discount = Math.pow(1 + rate, years);
      return deriv - (cf.amount * years) / (discount * (1 + rate));
    }, 0);
  };

  // Newton-Raphson iteration
  let rate = guess;
  let iteration = 0;

  while (iteration < maxIterations) {
    const npv = calculateNPV(rate);
    const derivative = calculateDerivative(rate);

    // Check for convergence
    if (Math.abs(npv) < tolerance) {
      // Convert to percentage and return
      return rate * 100;
    }

    // Prevent division by zero
    if (Math.abs(derivative) < 1e-10) {
      throw new Error('Derivative too close to zero, cannot calculate IRR');
    }

    // Newton-Raphson step: x_new = x_old - f(x) / f'(x)
    const newRate = rate - npv / derivative;

    // Check if rate is converging (prevent wild oscillations)
    if (Math.abs(newRate - rate) < tolerance) {
      return newRate * 100;
    }

    rate = newRate;
    iteration++;
  }

  throw new Error(`IRR calculation did not converge after ${maxIterations} iterations`);
}

/**
 * Calculate simple IRR for current holdings only (no cash flows)
 * This is the annualized return based on current gain/loss
 *
 * @param totalInvested - Total amount invested
 * @param currentValue - Current portfolio value
 * @param yearsInvested - Number of years invested (default: 1)
 * @returns IRR as a percentage
 */
export function calculateSimpleIRR(
  totalInvested: number,
  currentValue: number,
  yearsInvested: number = 1
): number {
  if (totalInvested <= 0) {
    return 0;
  }

  const totalReturn = (currentValue - totalInvested) / totalInvested;
  const annualizedReturn = Math.pow(1 + totalReturn, 1 / yearsInvested) - 1;

  return annualizedReturn * 100;
}
