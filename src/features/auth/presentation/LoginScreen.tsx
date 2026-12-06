import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  LoginInputSchema,
  MOCK_AUTH_DEMO_EMAIL,
  MOCK_AUTH_DEMO_PASSWORD,
  type AuthUser,
  type LoginInput,
} from '@finedge/core';
import type { RootStackParamList } from '../../../shared/navigation/RootStackParamList';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'> & {
  login(input: LoginInput): Promise<AuthUser>;
};
type LoginFieldErrors = Partial<Record<keyof LoginInput, string>>;

export function LoginScreen({ navigation, login }: Props) {
  const [email, setEmail] = useState(MOCK_AUTH_DEMO_EMAIL);
  const [password, setPassword] = useState(MOCK_AUTH_DEMO_PASSWORD);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async () => {
    setFieldErrors({});
    setFormError(null);
    const parsedInput = LoginInputSchema.safeParse({ email, password });
    if (!parsedInput.success) {
      const nextErrors: LoginFieldErrors = {};
      for (const issue of parsedInput.error.issues) {
        const field = issue.path[0];
        if (
          (field === 'email' || field === 'password') &&
          nextErrors[field] === undefined
        ) {
          nextErrors[field] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await login(parsedInput.data);
      navigation.replace('Home', {
        displayName: user.name ?? user.email,
      });
    } catch (error) {
      if (error instanceof Error) {
        setFormError(error.message);
      } else {
        setFormError('Unable to sign in. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const update = (field: keyof LoginInput, value: string) => {
    if (field === 'email') setEmail(value);
    else setPassword(value);
    setFieldErrors(current => ({ ...current, [field]: undefined }));
    setFormError(null);
  };

  return (
    <SafeAreaView style={styles.flex}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
          <Text style={styles.eyebrow}>FINEDGE MERCHANT</Text>
          <Text accessibilityRole="header" style={styles.title}>
            Welcome back
          </Text>
          <Text style={styles.subtitle}>Sign in to your account</Text>

          <Text style={styles.label}>Email</Text>
          <TextInput
            accessibilityLabel="Email"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            editable={!isSubmitting}
            keyboardType="email-address"
            onChangeText={value => update('email', value)}
            placeholder="you@example.com"
            placeholderTextColor="#7B8798"
            returnKeyType="next"
            style={[styles.input, fieldErrors.email ? styles.inputError : null]}
            textContentType="emailAddress"
            value={email}
          />
          {fieldErrors.email ? (
            <Text
              accessibilityLiveRegion="polite"
              accessibilityRole="alert"
              style={styles.fieldError}>
              {fieldErrors.email}
            </Text>
          ) : null}

          <Text style={[styles.label, styles.passwordLabel]}>Password</Text>
          <TextInput
            accessibilityLabel="Password"
            autoCapitalize="none"
            autoComplete="password"
            editable={!isSubmitting}
            onChangeText={value => update('password', value)}
            onSubmitEditing={submit}
            placeholder="Enter your password"
            placeholderTextColor="#7B8798"
            returnKeyType="done"
            secureTextEntry
            style={[
              styles.input,
              fieldErrors.password ? styles.inputError : null,
            ]}
            textContentType="password"
            value={password}
          />
          {fieldErrors.password ? (
            <Text
              accessibilityLiveRegion="polite"
              accessibilityRole="alert"
              style={styles.fieldError}>
              {fieldErrors.password}
            </Text>
          ) : null}

          {formError ? (
            <Text
              accessibilityLiveRegion="assertive"
              style={styles.formError}>
              {formError}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: isSubmitting }}
            disabled={isSubmitting}
            onPress={submit}
            style={({ pressed }) => [
              styles.button,
              pressed && !isSubmitting ? styles.buttonPressed : null,
              isSubmitting ? styles.buttonDisabled : null,
            ]}>
            <Text style={styles.buttonText}>
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </Text>
          </Pressable>

          <Text style={styles.demoHint}>
            Demo: {MOCK_AUTH_DEMO_EMAIL} / {MOCK_AUTH_DEMO_PASSWORD}
          </Text>
          <Text style={styles.disclaimer}>
            Demo environment only. No real accounts or payments are used.
          </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E4EAF2',
    borderRadius: 20,
    borderWidth: 1,
    maxWidth: 440,
    padding: 24,
    width: '100%',
  },
  eyebrow: {
    color: '#3157C8',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  title: {
    color: '#17243A',
    fontSize: 28,
    fontWeight: '700',
    marginTop: 16,
  },
  subtitle: {
    color: '#59677C',
    fontSize: 15,
    marginBottom: 28,
    marginTop: 8,
  },
  label: {
    color: '#24344D',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  passwordLabel: { marginTop: 18 },
  input: {
    borderColor: '#CBD5E1',
    borderRadius: 10,
    borderWidth: 1,
    color: '#17243A',
    fontSize: 16,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  inputError: { borderColor: '#C4313A' },
  fieldError: {
    color: '#B4232D',
    fontSize: 13,
    marginTop: 6,
  },
  formError: {
    color: '#B4232D',
    fontSize: 14,
    marginTop: 16,
  },
  button: {
    alignItems: 'center',
    backgroundColor: '#3157C8',
    borderRadius: 10,
    justifyContent: 'center',
    marginTop: 24,
    minHeight: 52,
  },
  buttonPressed: { backgroundColor: '#2546A8' },
  buttonDisabled: { opacity: 0.65 },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  demoHint: {
    color: '#33445E',
    fontSize: 13,
    marginTop: 20,
    textAlign: 'center',
  },
  disclaimer: {
    color: '#66758A',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
    textAlign: 'center',
  },
});
