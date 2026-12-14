import { useState } from "react";
import { Button, FieldGroup, Text } from "@expo/ui";

import { SelectableText } from "~/components/selectable-text";
import { canCopy, copyText, selectionTick } from "~/lib/native-extras";
import { linkButton } from "~/lib/ui-modifiers";

/**
 * A bot's token, the one time it's shown: the PDS keeps only its hash, so
 * the owner copies it into their bot's program now.
 */
export function TokenSection({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <FieldGroup.Section title="Token">
      <SelectableText>{token}</SelectableText>
      {canCopy && (
        <Button
          label={copied ? "Copied" : "Copy Token"}
          variant="text"
          modifiers={linkButton}
          onPress={() => {
            copyText(token);
            selectionTick();
            setCopied(true);
            // Back to "Copy Token" so it can be copied again.
            setTimeout(() => setCopied(false), 2000);
          }}
        />
      )}
      <FieldGroup.SectionFooter>
        <Text>You won't see this token again.</Text>
      </FieldGroup.SectionFooter>
    </FieldGroup.Section>
  );
}
