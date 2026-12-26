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
 * change them. With neither, its first channel.
 */
export function PinnedSections({ space }: { space: Space }) {
  const channelRow = useChannelRow(space);
  const shared = pinsOf(space, "everyone").length > 0;
  const own = pinsOf(space, "you").length > 0;
  if (!shared && !own) {
    return (
      <FieldGroup.Section title="Channels">
        {space.channels.slice(0, 1).map(channelRow)}
      </FieldGroup.Section>
    );
  }
  return (
    <>
      {shared && (
        <Pins
          editable={can(space, "manageChannels")}
          scope="everyone"
          space={space}
        />
      )}
      {own && <Pins editable scope="you" space={space} />}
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

  return (
    <CollapsibleSection
      expanded={expanded}
      title={PINS_TITLE[scope]}
      onEdit={editable ? edit : undefined}
      onToggle={toggle}
    >
      {pinsOf(space, scope).map(channelRow)}
    </CollapsibleSection>
  );
}
