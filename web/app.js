(function () {
  "use strict";

  const formatBaht = value => new Intl.NumberFormat(TaxI18n.locale, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0
  }).format(value) + " " + TaxI18n.translate("baht");
  const formValues = form => Object.fromEntries(new FormData(form).entries());

  function showResult(element, title, amount, detail) {
    element.innerHTML = "";
    const label = document.createElement("span");
    label.className = "result-title";
    label.textContent = title;
    const value = document.createElement("strong");
    value.className = "result-amount";
    value.textContent = formatBaht(amount);
    const note = document.createElement("span");
    note.className = "result-detail";
    note.textContent = detail;
    element.append(label, value, note);
  }

  const pitForm = document.getElementById("pit-form");
  pitForm.addEventListener("submit", event => {
    event.preventDefault();
    const result = TaxEngine.personalIncomeTax(formValues(pitForm));
    const label = result.refundEstimate > 0
      ? TaxI18n.translate("resultPitPayable")
      : TaxI18n.translate("resultPitDue");
    const amount = result.refundEstimate > 0 ? 0 : result.balance;
    const detail = TaxI18n.translate("resultNetIncome") + " " + formatBaht(result.taxableIncome) +
      " · " + TaxI18n.translate("resultTaxComputed") + " " + formatBaht(result.grossTax) +
      (result.refundEstimate > 0 ? " · " + TaxI18n.translate("resultMayRefund") + " " + formatBaht(result.refundEstimate) : "");
    showResult(document.getElementById("pit-result"), label, amount, detail);
  });

  const annuityForm = document.getElementById("annuity-form");
  const paymentMode = annuityForm.elements.mode;
  const paymentCount = annuityForm.elements.payments;

  function updatePaymentMode() {
    const oneOff = paymentMode.value === "single";
    paymentCount.disabled = oneOff;
    if (oneOff) paymentCount.value = "1";
    else if (!paymentCount.value || paymentCount.value === "1") {
      paymentCount.value = paymentMode.value === "lifetime" ? "12" : "4";
    }
  }

  paymentMode.addEventListener("change", () => {
    updatePaymentMode();
    annuityForm.requestSubmit();
  });
  annuityForm.addEventListener("submit", event => {
    event.preventDefault();
    const values = formValues(annuityForm);
    const count = values.mode === "single" ? 1 : Number(values.payments);
    const annualIncome = Number(values.payment) * count;
    const result = TaxEngine.assessableIncomeTax({
      assessableIncome: annualIncome,
      deductions: values.deductions,
      withheld: values.withheld
    });
    const label = result.refundEstimate > 0
      ? TaxI18n.translate("resultAnnuityDue")
      : TaxI18n.translate("resultAnnuity");
    const amount = result.refundEstimate > 0 ? 0 : result.balance;
    const detail = TaxI18n.translate("resultAnnualIncome") + " " + formatBaht(annualIncome) +
      " · " + TaxI18n.translate("resultNormalTax") + " " + formatBaht(result.progressiveTax) +
      " · " + TaxI18n.translate("resultMinimumTax") + " " + formatBaht(result.minimumTax) +
      (result.refundEstimate > 0 ? " · " + TaxI18n.translate("resultMayRefund") + " " + formatBaht(result.refundEstimate) : "");
    showResult(document.getElementById("annuity-result"), label, amount, detail);
  });

  const withholdingForm = document.getElementById("withholding-form");
  const withholdingRates = { service: 3, rent: 5, advertising: 2, shipRental: 1, dividend: 10 };
  const kindInput = withholdingForm.elements.kind;
  const withholdingError = document.getElementById("withholding-error");
  kindInput.addEventListener("change", () => {
    if (kindInput.value !== "custom") withholdingForm.elements.rate.value = withholdingRates[kindInput.value];
  });
  withholdingForm.addEventListener("submit", event => {
    event.preventDefault();
    const values = formValues(withholdingForm);
    if (values.treatment === "permanent" && Number(values.rate) >= 100) {
      withholdingError.textContent = TaxI18n.translate("whtPermanentRateError");
      withholdingError.hidden = false;
      document.getElementById("withholding-result").replaceChildren();
      return;
    }
    withholdingError.hidden = true;
    const result = TaxEngine.withholdingCalculation(values.amount, values.rate, values.treatment);
    const detail = TaxI18n.translate("resultWhtGrossPayment") + " " + formatBaht(result.grossPayment) +
      " · " + TaxI18n.translate("resultRecipientNet") + " " + formatBaht(result.recipientNet) +
      " · " + TaxI18n.translate("resultRate") + " " + values.rate + "%";
    showResult(document.getElementById("withholding-result"), TaxI18n.translate("resultWithheld"), result.withheld, detail);
  });

  const vatForm = document.getElementById("vat-form");
  vatForm.addEventListener("submit", event => {
    event.preventDefault();
    const values = formValues(vatForm);
    const result = TaxEngine.valueAddedTax(values.amount, values.rate, values.mode);
    showResult(document.getElementById("vat-result"), TaxI18n.translate("resultVat"), result.vat,
      TaxI18n.translate("resultBase") + " " + formatBaht(result.base) +
      " · " + TaxI18n.translate("resultTotal") + " " + formatBaht(result.total));
  });

  const corporateForm = document.getElementById("corporate-form");
  corporateForm.addEventListener("submit", event => {
    event.preventDefault();
    const values = formValues(corporateForm);
    const result = TaxEngine.corporateIncomeTax(values.revenue, values.expenses, values.rate);
    showResult(document.getElementById("corporate-result"), TaxI18n.translate("resultCorporate"), result.tax,
      TaxI18n.translate("resultTaxProfit") + " " + formatBaht(result.taxableProfit) +
      " · " + TaxI18n.translate("resultRate") + " " + values.rate + "%");
  });

  document.querySelectorAll(".tool-tab").forEach(button => {
    button.addEventListener("click", () => {
      const selectedTool = button.dataset.tool;
      document.querySelectorAll(".tool-tab").forEach(tab => {
        const selected = tab === button;
        tab.classList.toggle("active", selected);
        tab.setAttribute("aria-selected", String(selected));
      });
      document.querySelectorAll(".tool-panel").forEach(panel => {
        panel.hidden = panel.id !== "panel-" + selectedTool;
      });
    });
  });

  ["pit-form", "annuity-form", "withholding-form", "vat-form", "corporate-form"].forEach(formId => {
    const form = document.getElementById(formId);
    const update = () => form.requestSubmit();
    form.querySelectorAll("input").forEach(input => input.addEventListener("input", update));
    form.querySelectorAll("select").forEach(select => select.addEventListener("change", update));
  });

  ["pit-form", "annuity-form", "withholding-form", "vat-form", "corporate-form"].forEach(id => {
    document.getElementById(id).requestSubmit();
  });
  updatePaymentMode();
  window.addEventListener("tax-language-change", () => {
    ["pit-form", "annuity-form", "withholding-form", "vat-form", "corporate-form"].forEach(id => {
      document.getElementById(id).requestSubmit();
    });
  });
})();
