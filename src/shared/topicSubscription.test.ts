import { describe, expect, it } from "vitest";
import { parseSubscription, subscriptionDecoration } from "./topicSubscription.js";

describe("parseSubscription", () => {
  it("returns a plain subscription unchanged as its own topic filter", () => {
    expect(parseSubscription("acme/sales/>")).toEqual({
      raw: "acme/sales/>",
      topicFilter: "acme/sales/>",
      shareName: null,
      noExport: false,
    });
  });

  it("strips the #share/<ShareName>/ prefix of a shared subscription", () => {
    expect(parseSubscription("#share/billing/acme/sales/orders")).toEqual({
      raw: "#share/billing/acme/sales/orders",
      topicFilter: "acme/sales/orders",
      shareName: "billing",
      noExport: false,
    });
  });

  it("strips #noexport/ from a non-exported subscription", () => {
    expect(parseSubscription("#noexport/acme/*/orders")).toMatchObject({
      topicFilter: "acme/*/orders",
      shareName: null,
      noExport: true,
    });
  });

  it("strips both prefixes of a non-exported shared subscription", () => {
    expect(parseSubscription("#noexport/#share/audit/acme/>")).toMatchObject({
      topicFilter: "acme/>",
      shareName: "audit",
      noExport: true,
    });
  });

  it("keeps a #share subscription without a topic filter literal (malformed, nothing to strip)", () => {
    expect(parseSubscription("#share/billing")).toMatchObject({
      topicFilter: "#share/billing",
      shareName: null,
    });
    expect(parseSubscription("#share/billing/")).toMatchObject({
      topicFilter: "#share/billing/",
      shareName: null,
    });
  });

  it("keeps a bare #noexport/ literal (no topic filter after it)", () => {
    expect(parseSubscription("#noexport/")).toMatchObject({ topicFilter: "#noexport/", noExport: false });
  });

  it("does not treat #share in a later level as a shared subscription", () => {
    expect(parseSubscription("acme/#share/x/y")).toMatchObject({ topicFilter: "acme/#share/x/y", shareName: null });
  });

  it("does not strip #noexport after #share (only the documented order is special)", () => {
    expect(parseSubscription("#share/g/#noexport/a")).toMatchObject({
      topicFilter: "#noexport/a",
      shareName: "g",
      noExport: false,
    });
  });
});

describe("subscriptionDecoration", () => {
  it("is null for a plain subscription", () => {
    expect(subscriptionDecoration("acme/sales/>")).toBeNull();
  });

  it("is the stripped prefix of a shared and/or non-exported subscription", () => {
    expect(subscriptionDecoration("#share/billing/acme/orders")).toBe("#share/billing");
    expect(subscriptionDecoration("#noexport/acme/orders")).toBe("#noexport");
    expect(subscriptionDecoration("#noexport/#share/audit/acme/>")).toBe("#noexport/#share/audit");
  });
});
