import type { Channel } from "@decentralized-convex/messages";
import type { ReactNode } from "react";

export interface ArrangeListProps {
  /** A section above the channels. */
  header?: ReactNode;
  /** The channels to drag into order. */
  items: readonly Channel[];
  /** The new order, and which channel moved. */
  onReorder: (ids: readonly string[], movedId: string) => void;
  /**
   * Whether a channel is one of `items`, for a plus or minus before each
   * row that adds it or takes it out. Absent when all of them are.
   */
  pins?: {
    isPinned: (channel: Channel) => boolean;
    onToggle: (channel: Channel) => void;
  };
  /** Channels under them that keep their place. */
  others?: readonly Channel[];
  /** Loads more channels, when there are some. */
  onMore?: () => void;
}
