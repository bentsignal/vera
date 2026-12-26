import ExpandMore from "@expo/material-symbols/keyboard_arrow_down.xml";
import { Button, FieldGroup, Row, Spacer } from "@expo/ui";
import { Icon, useMaterialColors } from "@expo/ui/jetpack-compose";
import {
  animateContentSize,
  clickable,
  rotate,
} from "@expo/ui/jetpack-compose/modifiers";

import type { CollapsibleSectionProps } from "./collapsible-section";
import { SectionTitle } from "~/components/section-title";
import { fillRow, linkButton } from "~/lib/ui-modifiers";

/** Android `CollapsibleSection`. See `collapsible-section.tsx`. */
export function CollapsibleSection({
  children,
  expanded,
  onEdit,
  onToggle,
  title,
}: CollapsibleSectionProps) {
  const colors = useMaterialColors();
  return (
    <FieldGroup.Section modifiers={[animateContentSize()]}>
      <FieldGroup.SectionHeader>
        <Row alignment="center" modifiers={fillRow}>
          <Row
            alignment="center"
            spacing={4}
            modifiers={[clickable(onToggle, { indication: false })]}
          >
            <SectionTitle>{title}</SectionTitle>
            <Icon
              contentDescription={expanded ? "Collapse" : "Expand"}
              modifiers={[rotate(expanded ? 0 : -90)]}
              size={20}
              source={ExpandMore}
              tint={colors.onSurfaceVariant}
            />
          </Row>
          <Spacer flexible />
          {onEdit !== undefined && (
            <Button
              label="Edit"
              variant="text"
              modifiers={linkButton}
              onPress={onEdit}
            />
          )}
        </Row>
      </FieldGroup.SectionHeader>
      {expanded && children}
    </FieldGroup.Section>
  );
}
