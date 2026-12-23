import type { Space } from "@decentralized-convex/messages";
import { FieldGroup, Text } from "@expo/ui";

import { ListItem } from "~/components/list-item";
import { NavigationRow } from "~/components/navigation-row";
import { useSpace, useSpaceRoles } from "~/features/messaging/spaces";
import { nativeColors } from "~/lib/colors";
import { useMemberActions, useSpaceMember } from "./member-actions";
import { standingOf } from "./standing";

interface Member {
  accountId: string;
  name: string;
}

/**
 * On a profile opened from a space: their roles there, and removing them,
 * when you may. Nothing for someone who isn't in it (anymore).
 */
export function MemberSection({
  spaceId,
  ...member
}: Member & { spaceId: string }) {
  const { space } = useSpace(spaceId);
  return space === undefined ? null : <InSpace {...member} space={space} />;
}

function InSpace({ accountId, name, space }: Member & { space: Space }) {
  const member = useSpaceMember(space, accountId);
  const actionsFor = useMemberActions(space);
  const roles = useSpaceRoles(space.spaceId);
  if (member === undefined) return null;
  const { openRoles, remove } = actionsFor(member, name);
  if (openRoles === undefined && remove === undefined) return null;
  return (
    <FieldGroup.Section title={space.name}>
      {openRoles && (
        <NavigationRow
          icon={{
            android: "shield_person",
            ios: "person.badge.shield.checkmark",
          }}
          label="Roles"
          value={standingOf(member, roles)?.label}
          onPress={openRoles}
        />
      )}
      {remove && (
        <ListItem onPress={remove}>
          <Text textStyle={{ color: nativeColors.destructive }}>
            Remove from Space
          </Text>
        </ListItem>
      )}
    </FieldGroup.Section>
  );
}
