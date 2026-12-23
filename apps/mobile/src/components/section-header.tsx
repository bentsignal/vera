import { Button, Icon, Row, Spacer } from "@expo/ui";

import { SectionTitle } from "~/components/section-title";
import { fillRow, linkButton } from "~/lib/ui-modifiers";

const PLUS = Icon.select({
  android: import("@expo/material-symbols/add.xml"),
  ios: "plus",
});

/**
 * Section heading content with an Edit button on the right (see
 * `SectionHeaderWithAdd`).
 */
export function SectionHeaderWithEdit({
  title,
  onEdit,
}: {
  title: string;
  onEdit: () => void;
}) {
  return (
    <Row alignment="center" modifiers={fillRow}>
      <SectionTitle>{title}</SectionTitle>
      <Spacer flexible />
      <Button
        label="Edit"
        variant="text"
        modifiers={linkButton}
        onPress={onEdit}
      />
    </Row>
  );
}

/**
 * Section heading content with a plus button on the right. Wrap it in
 * `FieldGroup.SectionHeader` at the call site: the group finds header slots
 * by their direct child type.
 */
export function SectionHeaderWithAdd({
  title,
  onAdd,
}: {
  title: string;
  onAdd: () => void;
}) {
  return (
    <Row alignment="center" modifiers={fillRow}>
      <SectionTitle>{title}</SectionTitle>
      <Spacer flexible />
      <Button variant="text" modifiers={linkButton} onPress={onAdd}>
        <Icon name={PLUS} size={16} />
      </Button>
    </Row>
  );
}
