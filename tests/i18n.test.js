const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const messages = require("../web/i18n.js");

const page = fs.readFileSync(path.join(__dirname, "..", "web", "index.html"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "..", "web", "app.js"), "utf8");
const htmlKeys = [...page.matchAll(/data-i18n(?:-aria-label|-alt)?="([^"]+)"/g)].map(match => match[1]);
const appKeys = [...app.matchAll(/TaxI18n\.translate\("([^"]+)"\)/g)].map(match => match[1]);

test("Thai, English, Chinese, and Japanese contain every UI translation", () => {
  for (const language of ["th", "en", "zh", "ja"]) {
    for (const key of htmlKeys) {
      assert.ok(messages[language][key], `${language} is missing ${key}`);
    }
    for (const key of appKeys) {
      assert.ok(messages[language][key], `${language} is missing ${key}`);
    }
    assert.equal(messages[language].guideIncomes.length, 8);
    assert.equal(messages[language].guidePayments.length, 3);
    assert.equal(messages[language].guideTaxes.length, 4);
  }
});

test("translated guide cards contain a title and explanation in each language", () => {
  for (const language of ["th", "en", "zh", "ja"]) {
    for (const collection of ["guideIncomes", "guidePayments", "guideTaxes"]) {
      for (const [marker, title, explanation] of messages[language][collection]) {
        assert.ok(title, `${language}/${collection} has a title`);
        assert.ok(explanation, `${language}/${collection}/${title} has an explanation`);
        assert.equal(typeof marker, "string");
      }
    }
  }
});
