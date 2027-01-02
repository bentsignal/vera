import { DatePicker } from "@expo/ui/swift-ui";
import { datePickerStyle } from "@expo/ui/swift-ui/modifiers";

import { NativeHost } from "~/components/native-host";

export interface SearchDatePickerProps {
  date: Date;
  change: (date: Date) => void;
}

export function SearchDatePicker({ date, change }: SearchDatePickerProps) {
  return (
    <NativeHost matchContents ignoreSafeArea="all">
      <DatePicker
        selection={date}
        displayedComponents={["date"]}
        modifiers={[datePickerStyle("compact")]}
        onDateChange={change}
      />
    </NativeHost>
  );
}
