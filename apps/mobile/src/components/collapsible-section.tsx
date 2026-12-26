import type { ReactNode } from "react";
import { Button, HStack, Image, Section, Spacer } from "@expo/ui/swift-ui";
import {
  Animation,
  animation,
  buttonStyle,
  rotationEffect,
} from "@expo/ui/swift-ui/modifiers";

import { SectionTitle } from "~/components/section-title";
import { linkButton } from "~/lib/ui-modifiers";

export interface CollapsibleSectionProps {
  /** Its rows, one by one. */
  children: ReactNode;
  expanded: boolean;
  /** Opens a page to change its rows, from an Edit button. */
  onEdit?: () => void;
  /** Called when its title is tapped, to show its rows or put them away. */
  onToggle: () => void;
  title: string;
}

/**
 * A `FieldList` section whose title puts its rows away and brings them
 * back. On iOS the rows slide only if the list has an `animation` modifier
 * on what's expanded: a form ignores one on a section, and `Section`'s own
 * `isExpanded` changes outside of any. `collapsible-section.android.tsx` is the Compose version.
 */
export function CollapsibleSection({
  children,
  expanded,
  onEdit,
  onToggle,
  title,
}: CollapsibleSectionProps) {
  return (
    <Section
      header={
        <HStack>
          <Button modifiers={[buttonStyle("plain")]} onPress={onToggle}>
            <HStack spacing={6}>
              <SectionTitle>{title}</SectionTitle>
              <Image
                systemName="chevron.down"
                size={11}
                modifiers={[
                  rotationEffect(expanded ? 0 : -90),
                  animation(Animation.default, expanded),
                ]}
              />
            </HStack>
          </Button>
          <Spacer />
          {onEdit !== undefined && (
            <Button label="Edit" modifiers={linkButton} onPress={onEdit} />
          )}
        </HStack>
      }
    >
      {expanded && children}
    </Section>
  );
}
