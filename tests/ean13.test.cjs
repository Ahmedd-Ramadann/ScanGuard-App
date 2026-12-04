const { equal } = require("node:assert/strict");
const test = require("node:test");
const { hasValidEan13CheckDigit } = require("../src/model/services/Ean13.ts");

test("EAN-13 check digit", () => {
  equal(hasValidEan13CheckDigit("6224001972072"), true);
  equal(hasValidEan13CheckDigit("6224001972073"), false);
});
