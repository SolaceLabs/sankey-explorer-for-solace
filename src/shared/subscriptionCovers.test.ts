import { describe, expect, it } from "vitest";
import { hasWildcard, subscriptionCovers } from "./subscriptionCovers.js";

describe("subscriptionCovers", () => {
  it("a multi-level wildcard covers a more specific literal subscription (the reported bug)", () => {
    expect(subscriptionCovers("acme/sales/>", "acme/sales/orders")).toBe(true);
  });

  it("covers arbitrarily deep literal topics under the wildcard", () => {
    expect(subscriptionCovers("acme/>", "acme/sales/orders/created")).toBe(true);
  });

  it("does not cover the wildcard's own exact prefix (\">\" requires >=1 more level)", () => {
    expect(subscriptionCovers("acme/sales/>", "acme/sales")).toBe(false);
  });

  it("is not symmetric: the literal does not cover the wildcard", () => {
    expect(subscriptionCovers("acme/sales/orders", "acme/sales/>")).toBe(false);
  });

  it("does not cover a sibling branch outside the wildcarded prefix", () => {
    expect(subscriptionCovers("acme/sales/>", "acme/support/tickets")).toBe(false);
  });

  it("a single-level wildcard covers a matching literal at that position", () => {
    expect(subscriptionCovers("acme/*/orders", "acme/sales/orders")).toBe(true);
  });

  it("a single-level wildcard does not cover a different length topic", () => {
    expect(subscriptionCovers("acme/*/orders", "acme/sales/orders/created")).toBe(false);
  });

  it("a single-level wildcard does not cover a mismatched trailing segment", () => {
    expect(subscriptionCovers("acme/*/orders", "acme/sales/cancellations")).toBe(false);
  });

  it("an exact (non-wildcarded) filter only covers itself, not anything deeper", () => {
    expect(subscriptionCovers("acme/sales", "acme/sales/orders")).toBe(false);
  });

  it("an exact filter covers the identical topic", () => {
    expect(subscriptionCovers("acme/sales/orders", "acme/sales/orders")).toBe(true);
  });

  it("two different wildcards can nest (broader '>' covers a narrower '>')", () => {
    expect(subscriptionCovers("acme/>", "acme/sales/>")).toBe(true);
  });

  it("a narrower '>' is not covered by a same-depth non-'>' broader segment", () => {
    expect(subscriptionCovers("acme/sales/orders", "acme/sales/>")).toBe(false);
  });

  it("completely unrelated topics don't cover each other", () => {
    expect(subscriptionCovers("acme/sales/orders", "other/topic")).toBe(false);
  });

  describe("prefix wildcards (\"abc*\" = prefix and zero or more characters at that level)", () => {
    it("covers a literal level that starts with the prefix", () => {
      expect(subscriptionCovers("acme/sal*/orders", "acme/sales/orders")).toBe(true);
    });

    it("covers a literal level equal to the prefix itself (zero more characters)", () => {
      expect(subscriptionCovers("acme/sal*/orders", "acme/sal/orders")).toBe(true);
    });

    it("does not cover a literal level with a different prefix", () => {
      expect(subscriptionCovers("acme/sal*/orders", "acme/support/orders")).toBe(false);
    });

    it("covers a longer prefix wildcard at the same level", () => {
      expect(subscriptionCovers("acme/sa*/orders", "acme/sales*/orders")).toBe(true);
    });

    it("does not cover a shorter prefix wildcard or a bare '*'", () => {
      expect(subscriptionCovers("acme/sales*/orders", "acme/sa*/orders")).toBe(false);
      expect(subscriptionCovers("acme/sal*/orders", "acme/*/orders")).toBe(false);
    });

    it("is itself covered by a bare '*' at the same level", () => {
      expect(subscriptionCovers("acme/*/orders", "acme/sal*/orders")).toBe(true);
    });

    it("is not covered by a literal level, even an equal-looking one", () => {
      expect(subscriptionCovers("acme/sal/orders", "acme/sal*/orders")).toBe(false);
    });

    it("works as the last level", () => {
      expect(subscriptionCovers("acme/sales/ord*", "acme/sales/orders")).toBe(true);
    });
  });

  describe("characters Solace treats literally", () => {
    it("treats a '*' that is not the last character of a level as a literal", () => {
      expect(subscriptionCovers("acme/*les/orders", "acme/sales/orders")).toBe(false);
      expect(subscriptionCovers("acme/*les/orders", "acme/*les/orders")).toBe(true);
    });

    it("treats a '>' that is not the last level as a literal", () => {
      expect(subscriptionCovers("acme/>/orders", "acme/sales/orders")).toBe(false);
      expect(subscriptionCovers("acme/>/orders", "acme/>/orders")).toBe(true);
    });

    it("treats a '>' sharing its level with other characters as a literal", () => {
      expect(subscriptionCovers("acme/sales>", "acme/salesX")).toBe(false);
    });
  });

  describe("shared (#share) and non-exported (#noexport) subscriptions", () => {
    it("matches on the topic filter of a shared broader subscription", () => {
      expect(subscriptionCovers("#share/billing/acme/>", "acme/sales/orders")).toBe(true);
    });

    it("matches on the topic filter of a shared narrower subscription", () => {
      expect(subscriptionCovers("acme/>", "#share/billing/acme/sales/orders")).toBe(true);
    });

    it("matches on the topic filter of a non-exported subscription", () => {
      expect(subscriptionCovers("#noexport/#share/g/acme/*/orders", "#noexport/acme/sales/orders")).toBe(true);
    });

    it("does not match when the topic filters don't", () => {
      expect(subscriptionCovers("#share/billing/acme/support/>", "acme/sales/orders")).toBe(false);
    });
  });
});

describe("hasWildcard", () => {
  it("is true for '*', prefix wildcards and a trailing '>'", () => {
    expect(hasWildcard("acme/*/orders")).toBe(true);
    expect(hasWildcard("acme/sal*/orders")).toBe(true);
    expect(hasWildcard("acme/>")).toBe(true);
    expect(hasWildcard("#share/g/acme/>")).toBe(true);
  });

  it("is false when every '*' and '>' is literal", () => {
    expect(hasWildcard("acme/sales/orders")).toBe(false);
    expect(hasWildcard("acme/*les/orders")).toBe(false);
    expect(hasWildcard("acme/>/orders")).toBe(false);
  });
});
