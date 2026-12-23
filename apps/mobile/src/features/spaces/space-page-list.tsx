import type { Space } from "@decentralized-convex/messages";
import type { ReactNode } from "react";

import { BleedSection, useBleedWidth } from "~/components/bleed-section";
import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { SpaceHeader } from "./space-header";

export interface SpacePageListProps {
  children: ReactNode;
  /** Whether the space has pictures, so the page draws its own header. */
  header: boolean;
  /** Called as the header's name goes up under the native one, and back. */
  onCollapse: (collapsed: boolean) => void;
  space: Space;
}

/**
 * A space's page: its header, if it has pictures, over its sections.
 * `space-page-list.ios.tsx` runs the banner up to the top of the screen.
 */
export function SpacePageList({ children, header, space }: SpacePageListProps) {
  const width = useBleedWidth();
  return (
    <NativeHost style={{ flex: 1 }}>
      <FieldList clearsTabBar>
        {header && (
          <BleedSection flush>
            <SpaceHeader space={space} width={width} />
          </BleedSection>
        )}
        {children}
      </FieldList>
    </NativeHost>
  );
}
