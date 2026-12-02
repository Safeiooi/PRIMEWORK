const assert = require("node:assert/strict");
const test = require("node:test");
const TaxEngine = require("../web/tax-engine.js");

test("progressive personal tax applies marginal rates at every boundary", () => {
  assert.equal(TaxEngine.progressiveTax(150000), 0);
  assert.equal(TaxEngine.progressiveTax(300000), 7500);
  assert.equal(TaxEngine.progressiveTax(500000), 27500);
  assert.equal(TaxEngine.progressiveTax(1000000), 115000);
  assert.equal(TaxEngine.progressiveTax(5000000), 1265000);
  assert.equal(TaxEngine.progressiveTax(6000000), 1615000);
});

test("salary tax includes capped employment expense and personal allowance", () => {
  const result = TaxEngine.personalIncomeTax({ salary: 1000000 });
  assert.equal(result.expenseDeduction, 100000);
  assert.equal(result.personalAllowance, 60000);
  assert.equal(result.taxableIncome, 840000);
  assert.equal(result.grossTax, 83000);
  assert.equal(result.balance, 83000);
});

test("salary expense deduction is limited by income and credits may create a refund estimate", () => {
  const lowIncome = TaxEngine.personalIncomeTax({ salary: 50000 });
  assert.equal(lowIncome.expenseDeduction, 25000);
  assert.equal(lowIncome.taxableIncome, 0);
  const overpaid = TaxEngine.personalIncomeTax({ salary: 1000000, withheld: 90000 });
  assert.equal(overpaid.balance, 0);
  assert.equal(overpaid.refundEstimate, 7000);
});

test("annual or one-off assessable income applies personal allowance and the minimum-tax comparison", () => {
  const lifetimePayments = TaxEngine.assessableIncomeTax({ assessableIncome: 10000 * 12 });
  assert.equal(lifetimePayments.taxableIncome, 60000);
  assert.equal(lifetimePayments.progressiveTax, 0);
  assert.equal(lifetimePayments.minimumTax, 600);
  assert.equal(lifetimePayments.grossTax, 600);

  const singlePayment = TaxEngine.assessableIncomeTax({ assessableIncome: 100000 });
  assert.equal(singlePayment.taxableIncome, 40000);
  assert.equal(singlePayment.minimumTax, 500);
  assert.equal(singlePayment.grossTax, 500);
});

test("withholding applies the selected percentage and rejects rates over 100", () => {
  assert.equal(TaxEngine.withholdingTax(10000, 3), 300);
  assert.throws(() => TaxEngine.withholdingTax(10000, 101), RangeError);
});

test("withholding gross-up modes match the permanent-payment example", () => {
  assert.deepEqual(TaxEngine.withholdingCalculation(10000, 3, "deduct"), {
    baseAmount: 10000,
    grossPayment: 10000,
    withheld: 300,
    recipientNet: 9700
  });
  assert.deepEqual(TaxEngine.withholdingCalculation(10000, 3, "once"), {
    baseAmount: 10000,
    grossPayment: 10300,
    withheld: 309,
    recipientNet: 9991
  });
  assert.deepEqual(TaxEngine.withholdingCalculation(10000, 3, "permanent"), {
    baseAmount: 10000,
    grossPayment: 10309.28,
    withheld: 309.28,
    recipientNet: 10000
  });
});

test("permanent withholding gross-up rejects a 100% rate", () => {
  assert.throws(() => TaxEngine.withholdingCalculation(10000, 100, "permanent"), RangeError);
  assert.throws(() => TaxEngine.withholdingCalculation(10000, 3, "unknown"), RangeError);
});

test("VAT calculation supports inclusive and exclusive prices", () => {
  const inclusive = TaxEngine.valueAddedTax(1070, 7, "inclusive");
  assert.equal(inclusive.base, 1000);
  assert.equal(inclusive.vat, 70);
  const exclusive = TaxEngine.valueAddedTax(1000, 7, "exclusive");
  assert.equal(exclusive.vat, 70);
  assert.equal(exclusive.total, 1070);
});

test("corporate estimate floors losses at zero taxable profit", () => {
  assert.deepEqual(TaxEngine.corporateIncomeTax(3000000, 2200000), {
    revenue: 3000000,
    deductibleExpenses: 2200000,
    taxableProfit: 800000,
    tax: 160000
  });
  assert.equal(TaxEngine.corporateIncomeTax(100, 200).tax, 0);
  assert.equal(TaxEngine.corporateIncomeTax(3000000, 2200000, 15).tax, 120000);
  assert.throws(() => TaxEngine.corporateIncomeTax(100, 0, 101), RangeError);
});

test("negative and non-finite inputs are rejected", () => {
  assert.throws(() => TaxEngine.personalIncomeTax({ salary: -1 }), RangeError);
  assert.throws(() => TaxEngine.progressiveTax(Infinity), RangeError);
});
