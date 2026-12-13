import AsyncStorage from "@react-native-async-storage/async-storage";

import { useFavoritesStore } from "./favorites";

beforeEach(() => {
  useFavoritesStore.setState({ buildingIds: [], pointIds: [] });
});

describe("useFavoritesStore", () => {
  it("bina ve nokta favorilerini ekler, çıkarır ve cihazda saklar", async () => {
    const { toggleBuilding, togglePoint } = useFavoritesStore.getState();
    toggleBuilding("b1");
    togglePoint("p1");
    expect(useFavoritesStore.getState()).toMatchObject({ buildingIds: ["b1"], pointIds: ["p1"] });

    const saved = JSON.parse((await AsyncStorage.getItem("favorites-v1")) ?? "{}");
    expect(saved.state).toEqual({ buildingIds: ["b1"], pointIds: ["p1"] });

    toggleBuilding("b1");
    expect(useFavoritesStore.getState().buildingIds).toEqual([]);
  });
});
