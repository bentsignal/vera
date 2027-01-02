import type { ListItemProps } from "@expo/ui";
import { FieldGroup, Text } from "@expo/ui";

import type { MemberListProps } from "./member-list-types";
import type { Standing } from "./standing";
import { Avatar } from "~/components/avatar";
import { FieldList } from "~/components/field-list";
import { ListItem } from "~/components/list-item";
import { NativeHost } from "~/components/native-host";
import { RowTrailing } from "~/components/row-trailing";
import { useProfile } from "~/features/messaging/profiles";
import { secondaryTextStyle } from "~/lib/colors";
import { firstSection, onShown } from "~/lib/ui-modifiers";
import { LOAD_AHEAD } from "./member-list-types";
import { StandingLabel } from "./standing-label";

/**
 * A space's members, then the people invited, in a form. The last rows
 * loaded load the next page as they scroll in. Android draws its own
 * (`member-list.android.tsx`).
 */
export function MemberList({
  inTab,
  invited,
  members,
  onInvitedPress,
  onMemberPress,
  onMore,
  standingOf,
}: MemberListProps) {
  const more = onMore === undefined ? undefined : onShown(onMore);
  return (
    <NativeHost style={{ flex: 1 }}>
      <FieldList clearsNavigationBar clearsTabBar={inTab}>
        <FieldGroup.Section modifiers={firstSection}>
          {members.map((member, index) => (
            <PersonRow
              key={member.accountId}
              address={member.accountId}
              modifiers={
                index >= members.length - LOAD_AHEAD ? more : undefined
              }
              standing={standingOf(member)}
              onPress={() => onMemberPress(member)}
            />
          ))}
          {members.length + invited.length === 0 && (
            <Text textStyle={secondaryTextStyle}>No Results</Text>
          )}
        </FieldGroup.Section>
        {invited.length > 0 && (
          <FieldGroup.Section title="Invited">
            {invited.map((address) => (
              <PersonRow
                key={address}
                address={address}
                onPress={() => onInvitedPress(address)}
              />
            ))}
          </FieldGroup.Section>
        )}
      </FieldList>
    </NativeHost>
  );
}

/**
 * Someone in the list: their name over their address, and their role. It
 * reads their own profile, so a name arriving redraws just its row.
 */
function PersonRow({
  address,
  modifiers,
  onPress,
  standing = null,
}: {
  address: string;
  /** Its row's, such as `onShown` to load the next page. */
  modifiers?: ListItemProps["modifiers"];
  onPress: () => void;
  standing?: Standing | null;
}) {
  const profile = useProfile(address);
  return (
    <ListItem
      leading={
        <Avatar name={profile.displayName} size="row" uri={profile.avatarUrl} />
      }
      supportingText={
        <Text numberOfLines={1} textStyle={secondaryTextStyle}>
          {address}
        </Text>
      }
      trailing={
        standing !== null && (
          <RowTrailing>
            <StandingLabel standing={standing} />
          </RowTrailing>
        )
      }
      modifiers={modifiers}
      onPress={onPress}
    >
      <Text numberOfLines={1}>{profile.displayName}</Text>
    </ListItem>
  );
}
