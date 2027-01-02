import { act, render } from "@testing-library/react-native";

import { SearchProgress } from "~/features/search/search-progress";

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

test("only slow searches show the spinner, for at least half a second", async () => {
  const view = await render(<SearchProgress searching />);
  function spinner() {
    return view.queryByLabelText("Searching");
  }
  function advance(ms: number) {
    return act(() => jest.advanceTimersByTime(ms));
  }
  function finish() {
    return view.rerender(<SearchProgress searching={false} />);
  }
  function start() {
    return view.rerender(<SearchProgress searching />);
  }

  await advance(999);
  expect(spinner()).toBeNull();
  await finish();
  await advance(1);
  expect(spinner()).toBeNull();

  await start();
  await advance(1000);
  expect(spinner()).not.toBeNull();
  await advance(50);
  await finish();
  await advance(449);
  expect(spinner()).not.toBeNull();
  await advance(1);
  expect(spinner()).toBeNull();

  await start();
  await advance(999);
  expect(spinner()).toBeNull();
  await advance(1);
  await advance(600);
  expect(spinner()).not.toBeNull();
  await finish();
  expect(spinner()).toBeNull();
});
