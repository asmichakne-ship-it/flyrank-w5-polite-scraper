import fs from "node:fs/promises";

const cases = JSON.parse(await fs.readFile(new URL("./cases.json", import.meta.url), "utf8"));
const baseUrl = process.env.EVAL_BASE_URL || "http://localhost:3000";
let passed = 0;
const failed = [];

for (const testCase of cases) {
  try {
    const response = await fetch(`${baseUrl}/enrich`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(testCase.input)
    });
    const body = await response.json();
    if (response.ok && body.category === testCase.expected_category) {
      passed += 1;
      console.log(`PASS ${testCase.id}: ${body.category}`);
    } else {
      failed.push({ id: testCase.id, status: response.status, expected: testCase.expected_category, actual: body.category ?? body.error });
      console.log(`FAIL ${testCase.id}`);
    }
  } catch (error) {
    failed.push({ id: testCase.id, error: error.message });
    console.log(`FAIL ${testCase.id}: ${error.message}`);
  }
}

console.log(JSON.stringify({
  prompt_version: "book-enrichment-v1",
  evaluated_at: new Date().toISOString(),
  total: cases.length,
  passed,
  score: `${passed}/${cases.length}`,
  percentage: Number((passed / cases.length * 100).toFixed(1)),
  failed
}, null, 2));
