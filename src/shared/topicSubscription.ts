/**
 * Solace subscription strings can carry reserved prefixes in front of the
 * actual topic filter (see docs.solace.com - Reserved Topics):
 *
 *   #share/<ShareName>/<topicFilter>             shared subscription
 *   #noexport/<topicFilter>                      not exported to other nodes (DMR/MNR)
 *   #noexport/#share/<ShareName>/<topicFilter>   both
 *
 * The prefix says HOW messages are delivered (one member of a share group,
 * local node only), not WHICH topics match. Topic matching and the topic
 * hierarchy in the diagram must therefore work on `topicFilter`; the raw
 * string stays the subscription's identity (literal view, detail panel).
 */

const NO_EXPORT_PREFIX = "#noexport/";
const SHARE_PREFIX = "#share/";

export interface ParsedSubscription {
  /** The subscription exactly as the broker reports it. */
  raw: string;
  /** What topics are matched against: `raw` without any reserved prefix. */
  topicFilter: string;
  /** The share group of a `#share/` subscription, otherwise null. */
  shareName: string | null;
  /** True for a `#noexport/` subscription. */
  noExport: boolean;
}

/** `#share/<ShareName>/<filter>` -> name and filter; null if malformed (no name or no filter). */
const splitShared = (rest: string): { shareName: string; topicFilter: string } | null => {
  if (!rest.startsWith(SHARE_PREFIX)) return null;
  const afterPrefix = rest.slice(SHARE_PREFIX.length);
  const slash = afterPrefix.indexOf("/");
  if (slash <= 0) return null;
  const topicFilter = afterPrefix.slice(slash + 1);
  if (topicFilter.length === 0) return null;
  return { shareName: afterPrefix.slice(0, slash), topicFilter };
};

/**
 * Splits a subscription into its topic filter and reserved prefixes. A
 * prefix without a topic filter after it is not stripped - the string is
 * then kept as a literal, like any other unrecognized subscription.
 */
export const parseSubscription = (raw: string): ParsedSubscription => {
  let rest = raw;
  let noExport = false;
  if (raw.startsWith(NO_EXPORT_PREFIX) && raw.length > NO_EXPORT_PREFIX.length) {
    rest = raw.slice(NO_EXPORT_PREFIX.length);
    noExport = true;
  }

  const shared = splitShared(rest);
  if (shared) return { raw, topicFilter: shared.topicFilter, shareName: shared.shareName, noExport };
  return { raw, topicFilter: rest, shareName: null, noExport };
};

/** Shorthand for parseSubscription(raw).topicFilter. */
export const topicFilterOf = (raw: string): string => parseSubscription(raw).topicFilter;

/**
 * The reserved prefix of a subscription without its trailing slash (e.g.
 * "#noexport/#share/audit"), or null for a plain subscription.
 */
export const subscriptionDecoration = (raw: string): string | null => {
  const { topicFilter } = parseSubscription(raw);
  if (topicFilter === raw) return null;
  return raw.slice(0, raw.length - topicFilter.length - 1);
};
