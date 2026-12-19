import { router } from "expo-router";
import { StyleSheet, View } from "react-native";

import { IconButton } from "@/components/drawer/brand-ui";
import { Bosluk } from "@/constants/olcu";
import { useFollow } from "@/lib/follow-context";

/** Üst çubuğun sağındaki zil: okunmamış bildirim sayısı rozetle, basınca Bildirimler açılır. */
export function ZilDugmesi() {
  const { unread } = useFollow();
  // Sağ kenar boşluğu soldaki menü simgesiyle eşit olsun (test bulgusu 19 Ara: sağ ~20 px, sol ~45 px).
  return (
    <View style={stil.kenar}>
      <IconButton
        testID="bildirimler-ac"
        icon={require("@/assets/images/menu-icons/bell.png")}
        label="Bildirimler"
        badge={unread}
        onPress={() => router.push("/bildirimler")}
      />
    </View>
  );
}

const stil = StyleSheet.create({ kenar: { marginRight: Bosluk.b12 } });
