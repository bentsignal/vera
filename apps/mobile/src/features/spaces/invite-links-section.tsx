import type { Space, SpaceInviteLink } from "@decentralized-convex/messages";
import { useRef } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import { FieldGroup, Text } from "@expo/ui";

import { ListItem } from "~/components/list-item";
import { SymbolIcon } from "~/components/symbol-icon";
import { useAccount } from "~/features/messaging/account";
import { useProfiles } from "~/features/messaging/profiles";
import { useSpaceActions } from "~/features/messaging/spaces";
import { secondaryTextStyle } from "~/lib/colors";
import {
  DEFAULT_EXPIRATION,
  describeExpiry,
  EXPIRATIONS,
  inviteLinkUrl,
} from "./invite-links";
import { can } from "./permissions";

const LINK_ICON = { android: "link", ios: "link" } as const;

/**
 * The space's live invite links (everyone's with `manageInvites`, else
 * your own), under a row that makes one for anyone who may `invite`
 * (the Invite Links page).
 * Tapping a link opens it to copy, share, change how long it lasts, or
 * delete it.
 */
/**
 * Making an invite link: it's made right away (lasting a week until
 * changed) and opened to share. Waits for the server, which alone makes
 * the link's code.
 */
export function useCreateInviteLink(spaceId: string) {
  const router = useRouter();
  const { address: account } = useAccount();
  const { createInviteLink } = useSpaceActions();
  // One link per tap, however fast the taps come.
  const making = useRef(false);
  return () => {
    if (making.current) return;
    making.current = true;
    const { ms } =
      EXPIRATIONS.find((choice) => choice.value === DEFAULT_EXPIRATION) ??
      EXPIRATIONS[0];
    createInviteLink.mutate(
      { expiresIn: ms, spaceId },
      {
        onError: () =>
          Alert.alert("Couldn't Create Link", "Try again in a moment."),
        onSettled: () => {
          making.current = false;
        },
        onSuccess: (link) =>
          router.push({
            params: { account, code: link.code, spaceId },
            pathname: "/invite-link",
          }),
      },
    );
  };
}

export function InviteLinksSection({
  links,
  space,
}: {
  links: readonly SpaceInviteLink[];
  space: Space;
}) {
  const router = useRouter();
  const { address: account } = useAccount();
  const create = useCreateInviteLink(space.spaceId);
  const profileOf = useProfiles(links.map((link) => link.createdBy));

  function open(code: string) {
    router.push({
      params: { account, code, spaceId: space.spaceId },
      pathname: "/invite-link",
    });
  }

  const invites = can(space, "invite");
  if (!invites && links.length === 0) return null;
  return (
    <FieldGroup.Section>
      {invites && (
        <ListItem
          leading={
            <SymbolIcon
              name={{ android: "add_link", ios: "link.badge.plus" }}
              size={20}
              tintColorClassName="accent-accent"
            />
          }
          onPress={create}
        >
          Create Invite Link
        </ListItem>
      )}
      {links.map((link) => (
        <ListItem
          key={link.code}
          leading={
            <SymbolIcon
              name={LINK_ICON}
              size={20}
              tintColorClassName="accent-muted"
            />
          }
          supportingText={
            <Text textStyle={secondaryTextStyle}>
              {[
                describeExpiry(link.expiresAt),
                ...(link.createdBy === account
                  ? []
                  : [`by ${profileOf(link.createdBy).displayName}`]),
              ].join(" · ")}
            </Text>
          }
          onPress={() => open(link.code)}
        >
          {inviteLinkUrl(link.code).replace("https://", "")}
        </ListItem>
      ))}
    </FieldGroup.Section>
  );
}
