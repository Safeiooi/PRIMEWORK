(function (root, factory) {
  const engine = factory();
  if (typeof module === "object" && module.exports) module.exports = engine;
  if (root) root.TaxEngine = engine;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const PIT_BRACKETS = [
    { limit: 150000, rate: 0 },
    { limit: 300000, rate: 0.05 },
    { limit: 500000, rate: 0.10 },
    { limit: 750000, rate: 0.15 },
    { limit: 1000000, rate: 0.20 },
    { limit: 2000000, rate: 0.25 },
    { limit: 5000000, rate: 0.30 },
    { limit: Infinity, rate: 0.35 }
  ];

  function roundMoney(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  function nonNegative(value, field) {
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0) {
      throw new RangeError(field + " must be a non-negative number");
    }
    return number;
  }

  function progressiveTax(taxableIncome) {
    const income = nonNegative(taxableIncome, "taxableIncome");
    let remaining = income;
    let lowerLimit = 0;
    let tax = 0;
    for (const bracket of PIT_BRACKETS) {
      const taxableInBracket = Math.max(0, Math.min(remaining, bracket.limit - lowerLimit));
      tax += taxableInBracket * bracket.rate;
      remaining -= taxableInBracket;
      lowerLimit = bracket.limit;
      if (remaining <= 0) break;
    }
    return roundMoney(tax);
  }

  function personalIncomeTax({ salary = 0, allowances = 0, withheld = 0 } = {}) {
    const grossIncome = nonNegative(salary, "salary");
    const otherAllowances = nonNegative(allowances, "allowances");
    const taxWithheld = nonNegative(withheld, "withheld");
    const expenseDeduction = Math.min(grossIncome * 0.5, 100000);
    const personalAllowance = 60000;
    const taxableIncome = Math.max(0, grossIncome - expenseDeduction - personalAllowance - otherAllowances);
    const grossTax = progressiveTax(taxableIncome);
    return {
      grossIncome,
      expenseDeduction: roundMoney(expenseDeduction),
      personalAllowance,
      otherAllowances,
      taxableIncome: roundMoney(taxableIncome),
      grossTax,
      withheld: taxWithheld,
      balance: roundMoney(Math.max(0, grossTax - taxWithheld)),
      refundEstimate: roundMoney(Math.max(0, taxWithheld - grossTax))
    };
  }

  function assessableIncomeTax({
    assessableIncome = 0,
    deductions = 0,
    allowances = 0,
    withheld = 0
  } = {}) {
    const grossIncome = nonNegative(assessableIncome, "assessableIncome");
    const allowableDeductions = nonNegative(deductions, "deductions");
    const otherAllowances = nonNegative(allowances, "allowances");
    const taxWithheld = nonNegative(withheld, "withheld");
    const personalAllowance = 60000;
    const taxableIncome = Math.max(0, grossIncome - allowableDeductions - otherAllowances - personalAllowance);
    const progressive = progressiveTax(taxableIncome);
    const minimumTax = grossIncome > 60000 ? roundMoney(grossIncome * 0.005) : 0;
    const grossTax = Math.max(progressive, minimumTax);
    return {
      grossIncome,
      deductions: allowableDeductions,
      personalAllowance,
      otherAllowances,
      taxableIncome: roundMoney(taxableIncome),
      progressiveTax: progressive,
      minimumTax,
      grossTax,
      withheld: taxWithheld,
      balance: roundMoney(Math.max(0, grossTax - taxWithheld)),
      refundEstimate: roundMoney(Math.max(0, taxWithheld - grossTax))
    };
  }

  function withholdingTax(amount, ratePercent) {
    const base = nonNegative(amount, "amount");
    const rate = nonNegative(ratePercent, "ratePercent");
    if (rate > 100) throw new RangeError("ratePercent must not exceed 100");
    return roundMoney(base * rate / 100);
  }

  function withholdingCalculation(baseAmount, ratePercent, treatment) {
    const base = nonNegative(baseAmount, "baseAmount");
    const rate = nonNegative(ratePercent, "ratePercent");
    if (rate > 100) throw new RangeError("ratePercent must not exceed 100");

    const rateFraction = rate / 100;
    let grossPayment;
    if (treatment === "deduct") {
      grossPayment = base;
    } else if (treatment === "once") {
      grossPayment = base * (1 + rateFraction);
    } else if (treatment === "permanent") {
      if (rateFraction >= 1) {
        throw new RangeError("Permanent tax gross-up requires a rate below 100%");
      }
      grossPayment = base / (1 - rateFraction);
    } else {
      throw new RangeError("Unknown withholding treatment");
    }

    grossPayment = roundMoney(grossPayment);
    const withheld = roundMoney(grossPayment * rateFraction);
    return {
      baseAmount: roundMoney(base),
      grossPayment,
      withheld,
      recipientNet: roundMoney(grossPayment - withheld)
    };
  }

  function valueAddedTax(amount, ratePercent, mode) {
    const value = nonNegative(amount, "amount");
    const rate = nonNegative(ratePercent, "ratePercent");
    if (rate > 100) throw new RangeError("ratePercent must not exceed 100");
    if (mode === "inclusive") {
      const base = roundMoney(value / (1 + rate / 100));
      return { base, vat: roundMoney(value - base), total: value };
    }
    if (mode === "exclusive") {
      const vat = roundMoney(value * rate / 100);
      return { base: value, vat, total: roundMoney(value + vat) };
    }
    throw new RangeError("mode must be inclusive or exclusive");
  }

  function corporateIncomeTax(revenue, deductibleExpenses, ratePercent = 20) {
    const income = nonNegative(revenue, "revenue");
    const expenses = nonNegative(deductibleExpenses, "deductibleExpenses");
    const rate = nonNegative(ratePercent, "ratePercent");
    if (rate > 100) throw new RangeError("ratePercent must not exceed 100");
    const taxableProfit = Math.max(0, income - expenses);
    return {
      revenue: income,
      deductibleExpenses: expenses,
      taxableProfit: roundMoney(taxableProfit),
      tax: roundMoney(taxableProfit * rate / 100)
    };
  }

  return {
    PIT_BRACKETS,
    progressiveTax,
    personalIncomeTax,
    assessableIncomeTax,
    withholdingTax,
    withholdingCalculation,
    valueAddedTax,
    corporateIncomeTax
  };
});
