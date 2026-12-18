import { topicFilterOf } from "./topicSubscription.js";

/**
 * One level of a Solace topic filter (see docs.solace.com - Wildcard
 * Characters in Topic Subscriptions):
 * - "literal": matched character by character. A "*" that is not the last
 *   character of its level and a ">" that is not alone on the last level
 *   are literals too.
 * - "prefix": "abc*" matches any level starting with "abc" (zero or more
 *   further characters); a bare "*" is the prefix "" and matches any level.
 * - "rest": ">" alone on the last level matches one or more further levels.
 */
type TopicLevel =
  | { kind: "literal"; text: string }
  | { kind: "prefix"; prefix: string }
  | { kind: "rest" };

const parseLevel = (level: string, isLast: boolean): TopicLevel => {
  if (level === ">" && isLast) return { kind: "rest" };
  if (level.endsWith("*")) return { kind: "prefix", prefix: level.slice(0, -1) };
  return { kind: "literal", text: level };
};

/** Levels of a subscription's topic filter; reserved prefixes (#share, #noexport) are stripped first. */
const parseTopicLevels = (subscription: string): TopicLevel[] => {
  const levels = topicFilterOf(subscription)
    .split("/")
    .filter((s) => s.length > 0);
  return levels.map((level, i) => parseLevel(level, i === levels.length - 1));
};

/**
 * Whether every value that `narrower` (one level, not "rest") can match at
 * this position is also matched by `broader` (one level, not "rest").
 */
const levelCovers = (broader: TopicLevel, narrower: TopicLevel): boolean => {
  if (broader.kind === "literal") return narrower.kind === "literal" && narrower.text === broader.text;
  if (broader.kind !== "prefix") return false;
  if (narrower.kind === "literal") return narrower.text.startsWith(broader.prefix);
  if (narrower.kind === "prefix") return narrower.prefix.startsWith(broader.prefix);
  return false;
};

/** True if the subscription matches more than one topic (any wildcard level after Solace's rules). */
export function hasWildcard(subscription: string): boolean {
  return parseTopicLevels(subscription).some((level) => level.kind !== "literal");
}

/**
 * True if EVERY concrete topic that matches `narrower` (a subscription
 * filter - itself possibly wildcarded) is guaranteed to also match
 * `broader`. In other words: an endpoint subscribed to `broader`
 * necessarily also receives every message that would be delivered to
 * `narrower`, even though they're different subscription strings.
 *
 * Both are compared by their topic filter only: a `#share/<name>/` or
 * `#noexport/` prefix changes how messages are delivered, not which topics
 * match (see topicSubscription.ts).
 *
 * This is the relationship the Sankey diagram is otherwise blind to: two
 * different subscription strings (e.g. "acme/sales/>" on one queue,
 * "acme/sales/orders" on another) are exploded into two completely
 * separate hierarchy chains, even though every message reaching the
 * second is - by the wildcard - also guaranteed to reach the first.
 */
export function subscriptionCovers(broader: string, narrower: string): boolean {
  const b = parseTopicLevels(broader);
  const n = parseTopicLevels(narrower);

  for (let i = 0; i < b.length; i++) {
    const level = b[i]!;
    // ">" requires at least one more level, so narrower must reach this depth.
    if (level.kind === "rest") return n.length > i;
    const other = n[i];
    if (other === undefined) return false; // broader needs a level narrower doesn't have
    // narrower's own tail is unbounded here; a single broader level can't cover it.
    if (other.kind === "rest") return false;
    if (!levelCovers(level, other)) return false;
  }

  // broader fully consumed without a trailing ">" - only an exact-length
  // match counts (an exact filter like "acme/sales" never covers anything
  // deeper, e.g. "acme/sales/orders").
  return b.length === n.length;
}
