// The progress styles `/dev-send-progress` compares (send-progress-styles.tsx).

export type ProgressStyle = "bar" | "pie" | "reveal" | "ring" | "trace";

export const STYLES = [
  { key: "bar", name: "1. Edge bar" },
  { key: "ring", name: "2. Ring" },
  { key: "reveal", name: "3. Reveal" },
  { key: "trace", name: "4. Border trace" },
  { key: "pie", name: "5. Corner pie" },
] as const satisfies readonly { key: ProgressStyle; name: string }[];
