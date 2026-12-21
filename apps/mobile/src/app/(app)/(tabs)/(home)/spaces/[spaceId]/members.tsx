import type { Space, SpaceMember } from "@decentralized-convex/messages";
import { Platform } from "react-native";
import { Stack, useRouter } from "expo-router";
import PersonAdd from "@expo/material-symbols/person_add.xml";
import { Button, FieldGroup, Text } from "@expo/ui";

import { Avatar } from "~/components/avatar";
import { FieldList } from "~/components/field-list";
import { ListItem } from "~/components/list-item";
import { NativeHost } from "~/components/native-host";
import { useAccount } from "~/features/messaging/account";
import { useProfiles } from "~/features/messaging/profiles";
import { useSpaceMembers, useSpaceRoles } from "~/features/messaging/spaces";
import { useOpenProfile } from "~/features/profile/use-open-profile";
import { normalizeSearch } from "~/features/search/debounce";
import { useSearchText } from "~/features/search/use-search-query";
import { useMemberPress } from "~/features/spaces/member-press";
import { can } from "~/features/spaces/permissions";
import {
  searchedMembers,
  useMemberSearch,
} from "~/features/spaces/space-search";
import { SpaceSubpage } from "~/features/spaces/space-subpage";
import { secondaryTextStyle } from "~/lib/colors";
import { linkButton } from "~/lib/ui-modifiers";

/**
 * A space's members, with their roles, then the people invited. A search
 * matches addresses on the space's host and the names of members already
 * loaded.
 */
export default function MembersScreen() {
  const text = useSearchText();
  return (
    <>
      <Stack.SearchBar
        placeholder="Search"
        autoCapitalize="none"
        hideWhenScrolling={false}
        obscureBackground={false}
        onChangeText={(event) => text.onChangeText(event.nativeEvent.text)}
        onCancelButtonPress={text.clear}
      />
      <SpaceSubpage title="Members">
        {(space) => <Members query={text.query} space={space} />}
      </SpaceSubpage>
    </>
  );
}

/** What a member's row says under their address: Owner, or their roles. */
function useRoleLabel(spaceId: string) {
  const roles = useSpaceRoles(spaceId);
  return (member: SpaceMember) => {
    if (member.role === "owner") return "Owner";
    const held = new Set(member.roleIds ?? []);
    return roles
      .filter((role) => held.has(role.roleId))
      .map((role) => role.name)
      .join(", ");
  };
}

/**
 * The members and invited people to show: everyone loaded, or with a
 * search, those it found.
 */
function useShownPeople(space: Space, query: string) {
  const loaded = useSpaceMembers(space);
  const found = useMemberSearch(space.spaceId, query);
  const invited = space.invited ?? [];
  const profileOf = useProfiles([
    ...loaded.members.map((member) => member.accountId),
    ...(found.data ?? []).map((member) => member.accountId),
    ...invited,
  ]);
  const search = normalizeSearch(found.query);
  const results = search.length > 0 ? found.data : undefined;
  function matches(address: string) {
    return (
      address.toLowerCase().includes(search) ||
      profileOf(address).displayName.toLowerCase().includes(search)
    );
  }
  const members =
    results === undefined
      ? loaded.members
      : searchedMembers({ found: results, loaded: loaded.members, matches });
  return {
    invited: results === undefined ? invited : invited.filter(matches),
    loaded,
    members,
    profileOf,
    searching: results !== undefined,
  };
}

/** Add People in the header, for people who may `invite`. */
function AddPeopleButton({ space }: { space: Space }) {
  const router = useRouter();
  const { address: account } = useAccount();
  if (!can(space, "invite")) return null;
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button
        icon={Platform.OS === "ios" ? "person.badge.plus" : PersonAdd}
        accessibilityLabel="Add People"
        onPress={() =>
          router.push({
            params: { account, spaceId: space.spaceId },
            pathname: "/add-people",
          })
        }
      />
    </Stack.Toolbar>
  );
}

function Members({ query, space }: { query: string; space: Space }) {
  const {
    invited: invitedShown,
    loaded,
    members,
    profileOf,
    searching,
  } = useShownPeople(space, query);
  const openProfile = useOpenProfile();
  const onMemberPress = useMemberPress(space, openProfile);
  const roleOf = useRoleLabel(space.spaceId);
  return (
    <>
      <AddPeopleButton space={space} />
      <NativeHost style={{ flex: 1 }}>
        <FieldList clearsTabBar>
          <FieldGroup.Section>
            {members.map((member) => (
              <PersonRow
                key={member.accountId}
                address={member.accountId}
                detail={roleOf(member)}
                profile={profileOf(member.accountId)}
                onPress={() => onMemberPress(member)}
              />
            ))}
            {!searching && loaded.hasMore && (
              <Button
                label="Show More"
                variant="text"
                modifiers={linkButton}
                onPress={loaded.loadMore}
              />
            )}
            {members.length + invitedShown.length === 0 && (
              <Text textStyle={secondaryTextStyle}>No Results</Text>
            )}
          </FieldGroup.Section>
          {invitedShown.length > 0 && (
            <FieldGroup.Section title="Invited">
              {invitedShown.map((address) => (
                <PersonRow
                  key={address}
                  address={address}
                  detail=""
                  profile={profileOf(address)}
                  onPress={() => openProfile(address)}
                />
              ))}
            </FieldGroup.Section>
          )}
        </FieldList>
      </NativeHost>
    </>
  );
}

/** Someone in the list: their name, then their address and `detail`. */
function PersonRow({
  address,
  detail,
  onPress,
  profile,
}: {
  address: string;
  detail: string;
  onPress: () => void;
  profile: { avatarUrl: string | null; displayName: string };
}) {
  return (
    <ListItem
      leading={
        <Avatar name={profile.displayName} size="sm" uri={profile.avatarUrl} />
      }
      supportingText={
        <Text textStyle={secondaryTextStyle}>
          {detail === "" ? address : `${address} · ${detail}`}
        </Text>
      }
      onPress={onPress}
    >
      {profile.displayName}
    </ListItem>
  );
}
