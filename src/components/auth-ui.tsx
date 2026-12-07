import type { PropsWithChildren } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export const Brand = {
  black: '#0B0B0B',
  panel: '#1C1C1C',
  border: '#3A3A3A',
  yellow: '#F2B705',
  yellowDark: '#D99A00',
  cream: '#FFF8E6',
  muted: '#BDB6A6',
  error: '#FF6B5B',
  display: 'Anton',
} as const;

export function AuthScreen({ title, subtitle, children }: PropsWithChildren<{ title: string; subtitle?: string }>) {
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <View style={styles.body}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor={Brand.muted} style={styles.input} {...props} />
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading,
  variant = 'solid',
  testID,
}: {
  title: string;
  testID?: string;
  onPress: () => void;
  loading?: boolean;
  variant?: 'solid' | 'outline' | 'text';
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      disabled={loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'outline' && styles.buttonOutline,
        variant === 'text' && styles.buttonText,
        pressed && { opacity: 0.8 },
      ]}>
      {loading ? (
        <ActivityIndicator color={variant === 'solid' ? Brand.black : Brand.yellow} />
      ) : (
        <Text style={[styles.buttonLabel, variant !== 'solid' && { color: Brand.yellow }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function ErrorText({ children }: PropsWithChildren) {
  if (!children) return null;
  return <Text style={styles.error}>{children}</Text>;
}

export function InfoText({ children }: PropsWithChildren) {
  if (!children) return null;
  return <Text style={styles.info}>{children}</Text>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Brand.black },
  scroll: { flexGrow: 1, padding: 24, justifyContent: 'center', gap: 8 },
  title: { fontFamily: Brand.display, fontSize: 44, color: Brand.yellow, letterSpacing: 1 },
  subtitle: { fontSize: 16, color: Brand.muted, marginBottom: 8 },
  body: { gap: 16, marginTop: 16 },
  label: { color: Brand.cream, fontSize: 14, fontWeight: '600' },
  input: {
    backgroundColor: Brand.panel,
    borderColor: Brand.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: Brand.cream,
  },
  button: {
    backgroundColor: Brand.yellow,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
  },
  buttonOutline: { backgroundColor: 'transparent', borderWidth: 2, borderColor: Brand.yellow },
  buttonText: { backgroundColor: 'transparent', minHeight: 40, paddingVertical: 8 },
  buttonLabel: { color: Brand.black, fontSize: 17, fontWeight: '800', letterSpacing: 0.5 },
  error: { color: Brand.error, fontSize: 14 },
  info: { color: Brand.muted, fontSize: 14 },
});
