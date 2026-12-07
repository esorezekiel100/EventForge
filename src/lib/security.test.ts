import { describe, expect, it } from "vitest";
import { escapeHtml, preventSpreadsheetFormula } from "@/lib/security";

describe("security helpers", () => {
  it("escapes user-controlled HTML", () => {
    expect(escapeHtml(`<script>"x"&'y'</script>`)).toBe(
      "&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;",
    );
  });

  it("prevents spreadsheet formulas in exports", () => {
    expect(preventSpreadsheetFormula("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(preventSpreadsheetFormula("Ada Lovelace")).toBe("Ada Lovelace");
  });
});
