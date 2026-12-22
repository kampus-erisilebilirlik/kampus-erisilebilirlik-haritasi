import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { minTouchSize } from "@/theme/tokens";
import { MapControls } from "./MapControls";

const noop = () => undefined;

const renderControls = (props: Partial<Parameters<typeof MapControls>[0]> = {}) =>
  render(
    <MapControls
      locating={false}
      showPaths
      hasPaths
      isSatellite={false}
      onCenterUser={noop}
      onFitCampus={noop}
      onTogglePaths={noop}
      onToggleSatellite={noop}
      onOpenLegend={noop}
      {...props}
    />,
  );

describe("MapControls", () => {
  it("uydu anahtarının adı sabit, durumu işaretli/işaretsiz okunur", async () => {
    const onToggleSatellite = jest.fn();
    const { rerender } = await renderControls({ onToggleSatellite });
    expect(screen.getByRole("switch", { name: "Uydu görünümü" })).not.toBeChecked();

    await fireEvent.press(screen.getByRole("switch", { name: "Uydu görünümü" }));
    expect(onToggleSatellite).toHaveBeenCalledTimes(1);

    await rerender(
      <MapControls
        locating={false}
        showPaths
        hasPaths
        isSatellite
        onCenterUser={noop}
        onFitCampus={noop}
        onTogglePaths={noop}
        onToggleSatellite={onToggleSatellite}
        onOpenLegend={noop}
      />,
    );
    expect(screen.getByRole("switch", { name: "Uydu görünümü" })).toBeChecked();
  });

  it("tüm düğmeler en az 48dp", async () => {
    await renderControls();
    const controls = [
      ...screen.getAllByRole("button"),
      ...screen.getAllByRole("switch"),
      ...screen.getAllByRole("checkbox"),
    ];
    expect(controls).toHaveLength(5);
    for (const control of controls) {
      const style = StyleSheet.flatten(control.props.style);
      expect(style.width).toBeGreaterThanOrEqual(minTouchSize);
      expect(style.height).toBeGreaterThanOrEqual(minTouchSize);
    }
  });
});
