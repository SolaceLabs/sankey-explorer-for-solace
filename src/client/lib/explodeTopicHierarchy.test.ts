import { describe, expect, it } from "vitest";
import { explodeTopicHierarchy } from "./explodeTopicHierarchy";
import type { SankeyEdge } from "../../shared/toSankeyEdges";

describe("explodeTopicHierarchy", () => {
  it("splits a multi-level topic into a chain of prefix nodes", () => {
    const edges: SankeyEdge[] = [
      { source: "acme/sales/orders/>", target: "Queue: XY", value: 1 },
    ];

    const result = explodeTopicHierarchy(edges);

    expect(result).toEqual(
      expect.arrayContaining([
        { source: "acme", target: "acme/sales", value: 1 },
        { source: "acme/sales", target: "acme/sales/orders", value: 1 },
        { source: "acme/sales/orders", target: "acme/sales/orders/>", value: 1 },
        { source: "acme/sales/orders/>", target: "Queue: XY", value: 1 },
      ]),
    );
    expect(result).toHaveLength(4);
  });

  it("leaves a single-segment topic (no slash) as one edge", () => {
    const edges: SankeyEdge[] = [{ source: "orders", target: "Queue: XY", value: 1 }];

    const result = explodeTopicHierarchy(edges);

    expect(result).toEqual([{ source: "orders", target: "Queue: XY", value: 1 }]);
  });

  it("merges shared prefixes from different topics and sums their value", () => {
    const edges: SankeyEdge[] = [
      { source: "acme/sales/orders", target: "Queue: A", value: 1 },
      { source: "acme/sales/refunds", target: "Queue: B", value: 1 },
    ];

    const result = explodeTopicHierarchy(edges);

    // "acme" -> "acme/sales" is traversed by both topics -> value 2
    expect(result).toContainEqual({ source: "acme", target: "acme/sales", value: 2 });
    // paths diverge again from here
    expect(result).toContainEqual({
      source: "acme/sales",
      target: "acme/sales/orders",
      value: 1,
    });
    expect(result).toContainEqual({
      source: "acme/sales",
      target: "acme/sales/refunds",
      value: 1,
    });
  });

  it("respects the original edge value as weight through the whole chain", () => {
    const edges: SankeyEdge[] = [
      { source: "a/b", target: "Queue: X", value: 3 },
    ];

    const result = explodeTopicHierarchy(edges);

    expect(result).toEqual([
      { source: "a", target: "a/b", value: 3 },
      { source: "a/b", target: "Queue: X", value: 3 },
    ]);
  });

  it("carries the `implied` flag through onto only the final hop, leaving intermediate hierarchy hops real", () => {
    const edges: SankeyEdge[] = [
      { source: "acme/sales/orders", target: "Queue: all-sales-q", value: 1, implied: true },
    ];

    const result = explodeTopicHierarchy(edges);

    expect(result).toContainEqual({ source: "acme", target: "acme/sales", value: 1 });
    expect(result).toContainEqual({
      source: "acme/sales",
      target: "acme/sales/orders",
      value: 1,
    });
    expect(result).toContainEqual({
      source: "acme/sales/orders",
      target: "Queue: all-sales-q",
      value: 1,
      implied: true,
    });
  });

  it("hangs a shared/non-exported subscription under its topic filter's chain, not under '#share'", () => {
    const edges: SankeyEdge[] = [
      { source: "#noexport/#share/billing/acme/orders", target: "Direct Subscriber: app-1", value: 1 },
    ];

    expect(explodeTopicHierarchy(edges)).toEqual([
      { source: "acme", target: "acme/orders", value: 1 },
      { source: "acme/orders", target: "#noexport/#share/billing/acme/orders", value: 1 },
      { source: "#noexport/#share/billing/acme/orders", target: "Direct Subscriber: app-1", value: 1 },
    ]);
  });

  it("merges a shared subscription's topic chain with the same plain topic", () => {
    const edges: SankeyEdge[] = [
      { source: "acme/orders", target: "Queue: q1", value: 1 },
      { source: "#share/billing/acme/orders", target: "Direct Subscriber: app-1", value: 1 },
    ];

    const result = explodeTopicHierarchy(edges);

    expect(result).toEqual(
      expect.arrayContaining([
        { source: "acme", target: "acme/orders", value: 2 },
        { source: "acme/orders", target: "Queue: q1", value: 1 },
        { source: "acme/orders", target: "#share/billing/acme/orders", value: 1 },
      ]),
    );
    expect(result.some((e) => e.source === "#share")).toBe(false);
  });
});
