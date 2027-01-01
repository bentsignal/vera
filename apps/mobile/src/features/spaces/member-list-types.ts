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
 * scroll in: far enough ahead that the next pages have usually arrived
 * by the time a fast scroll gets there, and past the first screen, so
 * opening a big space loads only its first page.
 */
export const LOAD_AHEAD = 25;
