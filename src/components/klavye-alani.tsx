import type { ReactNode } from 'react';
import { KeyboardAvoidingView, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useKlavyeAcik } from '@/hooks/use-klavye';

/**
 * Klavyeye duyarlı güvenli alan: klavye açılınca alt kısım klavyenin üstüne çekilir.
 * Android'de pencere kenardan kenara olduğu için klavye pencereyi küçültmez; bu yüzden
 * her iki platformda da `padding` kullanılır. Klavye açıkken alttaki güvenli alan boşluğu
 * (gezinme çubuğu) eklenmez, çünkü klavye zaten onun üstünde durur.
 */
export function KlavyeGuvenliAlan({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const klavyeAcik = useKlavyeAcik();
  return (
    <KeyboardAvoidingView behavior="padding" style={style}>
      <SafeAreaView style={style} edges={klavyeAcik ? ['top'] : ['top', 'bottom']}>
        {children}
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}
