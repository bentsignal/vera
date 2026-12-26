import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { useSpaceInviteLinks } from "~/features/messaging/spaces";
import { InviteLinksSection } from "~/features/spaces/invite-links-section";
import { SpaceSubpage } from "~/features/spaces/space-subpage";

/** The space's live invite links, under a row that makes another. */
export default function InviteLinksScreen() {
  return (
    <SpaceSubpage title="Invite Links">
      {(space) => <Links space={space} />}
    </SpaceSubpage>
  );
}

function Links({
  space,
}: {
  space: Parameters<typeof InviteLinksSection>[0]["space"];
}) {
  const { links } = useSpaceInviteLinks(space.spaceId);
  return (
    <NativeHost style={{ flex: 1 }}>
      <FieldList clearsTabBar>
        <InviteLinksSection links={links} space={space} />
      </FieldList>
    </NativeHost>
  );
}
