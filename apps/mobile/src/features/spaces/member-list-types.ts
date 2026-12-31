import type { SpaceMember } from "@decentralized-convex/messages";

import type { Standing } from "./standing";

export interface MemberListProps {
  /** On Home's stack, which keeps the list clear of the tab bar. */
  inTab: boolean;
  /** People invited who haven't joined, after the members. */
  invited: readonly string[];
  /** The members to list, in order. */
  members: readonly SpaceMember[];
  /** Loads the next page, near the end; absent with nothing more. */
  onMore?: () => void;
  onInvitedPress: (address: string) => void;
  onMemberPress: (member: SpaceMember) => void;
  standingOf: (member: SpaceMember) => Standing | null;
}

/**
 * How many rows from the end of the members loaded ask for more as they
 * scroll in: more than a page (`SPACE_PAGE_SIZE`, 50), so the next ones
 * have arrived by the time a fast scroll reaches the end. A big space
 * asks for them as soon as it opens.
 */
export const LOAD_AHEAD = 80;
