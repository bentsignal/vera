import type { Space } from "@decentralized-convex/messages";
import { useRouter } from "expo-router";
import { FieldGroup } from "@expo/ui";

import type { PinScope } from "./pins";
import { CollapsibleSection } from "~/components/collapsible-section";
import { useAccount } from "~/features/messaging/account";
import { useChannelRow } from "./channel-rows";
import { usePinsExpanded } from "./collapsed-pins";
import { can } from "./permissions";
import { PINS_TITLE, pinsOf } from "./pins";

/**
 * The channels on a space's page: the ones it pins for everyone, over the
 * ones you pinned. The two are apart so your own only change when you
 * change them. Without the space's, its first channel. Yours always show,
 * put away until you pin one, so everyone finds their Edit.
 */
export function PinnedSections({ space }: { space: Space }) {
  const channelRow = useChannelRow(space);
  const shared = pinsOf(space, "everyone").length > 0;
  const own = pinsOf(space, "you").length > 0;
  return (
    <>
      {shared && (
        <Pins
          editable={can(space, "manageChannels")}
          scope="everyone"
          space={space}
        />
      )}
      {!shared && !own && (
        <FieldGroup.Section title="Channels">
          {space.channels.slice(0, 1).map(channelRow)}
        </FieldGroup.Section>
      )}
      <Pins editable scope="you" space={space} />
    </>
  );
}

function Pins({
  editable,
  scope,
  space,
}: {
  editable: boolean;
  scope: PinScope;
  space: Space;
}) {
  const { spaceId } = space;
  const router = useRouter();
  const { address: account } = useAccount();
  const channelRow = useChannelRow(space);
  const { expanded, toggle } = usePinsExpanded(spaceId, scope);

  function edit() {
    router.push({
      params: { account, scope, spaceId },
      pathname: "/spaces/[spaceId]/pinned",
    });
  }

  const pins = pinsOf(space, scope);
  // Nothing to show yet: its title opens Edit too.
  const empty = pins.length === 0;

  return (
    <CollapsibleSection
      expanded={expanded && !empty}
      title={PINS_TITLE[scope]}
      onEdit={editable ? edit : undefined}
      onToggle={empty ? edit : toggle}
    >
      {pins.map(channelRow)}
    </CollapsibleSection>
  );
}
