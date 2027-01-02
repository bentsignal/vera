import type { Space } from "@decentralized-convex/messages";
import { useState } from "react";
import { Platform } from "react-native";
import { Stack, useRouter } from "expo-router";
import PersonAdd from "@expo/material-symbols/person_add.xml";

import { useAccount } from "~/features/messaging/account";
import { useProfileState } from "~/features/messaging/profiles";
import { useSpaceMembers, useSpaceRoles } from "~/features/messaging/spaces";
import { useOpenProfile } from "~/features/profile/use-open-profile";
import { normalizeSearch } from "~/features/search/debounce";
import { useSearchText } from "~/features/search/use-search-query";
import { useMemberPress } from "~/features/spaces/member-press";
import { can, sortByRank } from "~/features/spaces/permissions";
import {
  searchedMembers,
  useMemberSearch,
} from "~/features/spaces/space-search";
import { SpaceSubpage } from "~/features/spaces/space-subpage";
import { standingOf } from "~/features/spaces/standing";
import { MemberList } from "./member-list";

/**
 * A space's members, the owner and highest roles first, then the people
 * invited, loading more as it scrolls. A search matches addresses on the
 * space's host and the names of members already loaded.
 */
export function MembersScreen({ inTab = false }: { inTab?: boolean }) {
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
        {(space) => <Members inTab={inTab} query={text.query} space={space} />}
      </SpaceSubpage>
    </>
  );
}

/**
 * A member search's answer, once the names it matches and shows have
 * loaded, so its rows change once, not again as each name arrives.
 * Clearing it shows everyone at once. Only a search reads names here;
 * otherwise each row reads its own, so a name arriving redraws its row,
 * not the whole list.
 */
function useNamedAnswer(
  found: ReturnType<typeof useMemberSearch>,
  query: string,
  people: readonly string[],
) {
  const [shown, setShown] = useState(found);
  const searching =
    normalizeSearch(query) !== "" || normalizeSearch(shown.query) !== "";
  const { isLoaded, profileOf } = useProfileState(searching ? people : []);
  const changed = shown.query !== found.query || shown.data !== found.data;
  const ready = normalizeSearch(found.query) === "" || people.every(isLoaded);
  if (changed && ready) setShown(found);
  return { profileOf, shown };
}

/**
 * The members and invited people to show: everyone loaded, or with a
 * search, those it found.
 */
function useShownPeople(space: Space, query: string) {
  const loaded = useSpaceMembers(space);
  const found = useMemberSearch(space.spaceId, query);
  const invited = space.invited ?? [];
  const people = [
    ...loaded.members.map((member) => member.accountId),
    ...(found.data ?? []).map((member) => member.accountId),
    ...invited,
  ];
  const { profileOf, shown } = useNamedAnswer(found, query, people);
  const search = normalizeSearch(shown.query);
  const results = search.length > 0 ? shown.data : undefined;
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

function Members({
  inTab,
  query,
  space,
}: {
  inTab: boolean;
  query: string;
  space: Space;
}) {
  const { invited, loaded, members, searching } = useShownPeople(space, query);
  const openProfile = useOpenProfile(space.spaceId);
  const onMemberPress = useMemberPress(space, openProfile);
  const roles = useSpaceRoles(space.spaceId);
  return (
    <>
      <AddPeopleButton space={space} />
      <MemberList
        inTab={inTab}
        invited={invited}
        members={sortByRank(members, roles)}
        standingOf={(member) => standingOf(member, roles)}
        onInvitedPress={openProfile}
        onMemberPress={onMemberPress}
        onMore={!searching && loaded.hasMore ? loaded.loadMore : undefined}
      />
    </>
  );
}
