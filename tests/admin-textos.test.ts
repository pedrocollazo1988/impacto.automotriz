import { describe, expect, it } from "vitest";
import { ADMIN_TEXTOS, admT } from "@/lib/admin/textos";

describe("textos del panel", () => {
  it("español e inglés tienen las mismas claves y ninguna vacía", () => {
    const es = Object.keys(ADMIN_TEXTOS.es).sort();
    const en = Object.keys(ADMIN_TEXTOS.en).sort();
    expect(en).toEqual(es);
    const vacias = es.filter((k) => !(ADMIN_TEXTOS.es as Record<string, string>)[k].trim() || !(ADMIN_TEXTOS.en as Record<string, string>)[k].trim());
    expect(vacias).toEqual([]);
  });
  it("rellena las variables", () => {
    expect(admT("es")("dt.showing", { from: 1, to: 25, total: 80 })).toBe("1–25 de 80");
    expect(admT("en")("dt.page", { p: 2, n: 4 })).toBe("Page 2 of 4");
  });
});
