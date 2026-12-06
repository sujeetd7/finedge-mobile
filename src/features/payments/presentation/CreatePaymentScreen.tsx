import { useRef, useState } from 'react';
import {
  ActivityIndicator,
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
  CreatePaymentInputSchema,
  createPaymentConfirmationPreview,
  formatCurrency,
  useCreatePaymentMutation,
} from '@finedge/core';
import type {
  CreatePaymentInput,
  PaymentCurrency,
  PaymentMethod,
  PaymentRecord,
} from '@finedge/core';
import type { RootStackParamList } from '../../../shared/navigation/RootStackParamList';

type Props = NativeStackScreenProps<RootStackParamList, 'CreatePayment'>;
type Stage = 'form' | 'review' | 'result';
type PaymentField =
  | 'amount'
  | 'currency'
  | 'customerId'
  | 'customerName'
  | 'customerEmail'
  | 'paymentMethod';
type FieldErrors = Partial<Record<PaymentField, string>>;

const currencies = ['USD', 'EUR', 'CAD'] as const;
const methods: Array<{ label: string; value: PaymentMethod }> = [
  { label: 'Card', value: 'card' },
  { label: 'Bank transfer', value: 'bank_transfer' },
  { label: 'Wallet', value: 'wallet' },
];

const emptyForm: CreatePaymentInput = {
  amount: '',
  currency: 'USD',
  customerId: '',
  customerName: '',
  customerEmail: '',
  paymentMethod: 'card',
};

function getErrorMessage(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'data' in error &&
    typeof error.data === 'object' &&
    error.data !== null &&
    'message' in error.data &&
    typeof error.data.message === 'string'
  ) {
    return error.data.message;
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return 'The payment request could not be created. Please try again.';
}

export function CreatePaymentScreen({ navigation }: Props) {
  const [form, setForm] = useState<CreatePaymentInput>(emptyForm);
  const [stage, setStage] = useState<Stage>('form');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [createdPayment, setCreatedPayment] = useState<PaymentRecord | null>(
    null,
  );
  const [requestError, setRequestError] = useState<string | null>(null);
  const [createPayment, { isLoading }] = useCreatePaymentMutation();
  const submissionInFlight = useRef(false);

  const updateTextField = (
    field: 'amount' | 'customerId' | 'customerName' | 'customerEmail',
    value: string,
  ) => {
    setForm((current: CreatePaymentInput) => ({ ...current, [field]: value }));
    setFieldErrors((current: FieldErrors) => ({ ...current, [field]: undefined }));
  };
  const updateCurrency = (currency: PaymentCurrency) => {
    setForm((current: CreatePaymentInput) => ({ ...current, currency }));
    setFieldErrors((current: FieldErrors) => ({
      ...current,
      currency: undefined,
    }));
  };
  const updateMethod = (paymentMethod: PaymentMethod) => {
    setForm((current: CreatePaymentInput) => ({ ...current, paymentMethod }));
    setFieldErrors((current: FieldErrors) => ({
      ...current,
      paymentMethod: undefined,
    }));
  };

  const reviewRequest = () => {
    const result = CreatePaymentInputSchema.safeParse(form);
    if (!result.success) {
      const errors: FieldErrors = {};
      result.error.issues.forEach(issue => {
        const field = issue.path[0];
        if (
          field === 'amount' ||
          field === 'currency' ||
          field === 'customerId' ||
          field === 'customerName' ||
          field === 'customerEmail' ||
          field === 'paymentMethod'
        ) {
          if (!errors[field]) errors[field] = issue.message;
        }
      });
      setFieldErrors(errors);
      return;
    }
    setForm(result.data);
    setFieldErrors({});
    setStage('review');
  };

  const confirmRequest = async () => {
    if (submissionInFlight.current) return;
    submissionInFlight.current = true;
    setRequestError(null);
    setCreatedPayment(null);
    try {
      const payment = await createPayment(form).unwrap();
      setCreatedPayment(payment);
      setStage('result');
    } catch (error) {
      submissionInFlight.current = false;
      setRequestError(getErrorMessage(error));
      setStage('result');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (stage === 'review') {
              setStage('form');
            } else if (stage === 'result') {
              setStage(createdPayment ? 'form' : 'review');
            } else {
              navigation.goBack();
            }
          }}
          style={styles.backButton}>
          <Text style={styles.backText}>‹  {stage === 'form' ? 'Back' : 'Edit request'}</Text>
        </Pressable>

        {stage === 'form' ? (
          <>
            <Text accessibilityRole="header" style={styles.title}>
              Create payment request
            </Text>
            <Text style={styles.subtitle}>
              Enter synthetic customer details. No funds are moved.
            </Text>

            <View style={styles.card}>
              <FormField
                error={fieldErrors.amount}
                keyboardType="decimal-pad"
                label="Amount"
                onChangeText={value => updateTextField('amount', value)}
                placeholder="0.00"
                value={form.amount}
              />
              <Text style={styles.label}>Currency</Text>
              <View accessibilityLabel="Choose currency" style={styles.choices}>
                {currencies.map(currency => (
                  <Choice
                    key={currency}
                    label={currency}
                    onPress={() => updateCurrency(currency)}
                    selected={form.currency === currency}
                  />
                ))}
              </View>
              <FormField
                error={fieldErrors.customerId}
                label="Customer ID"
                onChangeText={value => updateTextField('customerId', value)}
                placeholder="cus_demo_01"
                value={form.customerId}
              />
              <FormField
                error={fieldErrors.customerName}
                label="Customer name"
                onChangeText={value => updateTextField('customerName', value)}
                placeholder="Demo Customer"
                value={form.customerName}
              />
              <FormField
                autoCapitalize="none"
                error={fieldErrors.customerEmail}
                keyboardType="email-address"
                label="Customer email"
                onChangeText={value => updateTextField('customerEmail', value)}
                placeholder="customer@example.test"
                value={form.customerEmail}
              />
              <Text style={styles.label}>Payment method</Text>
              <View accessibilityLabel="Choose payment method" style={styles.choices}>
                {methods.map(method => (
                  <Choice
                    key={method.label}
                    label={method.label}
                    onPress={() => updateMethod(method.value)}
                    selected={form.paymentMethod === method.value}
                  />
                ))}
              </View>
              {fieldErrors.paymentMethod ? (
                <Text accessibilityRole="alert" style={styles.fieldError}>
                  {fieldErrors.paymentMethod}
                </Text>
              ) : null}
            </View>

            <PrimaryButton label="Review payment" onPress={reviewRequest} />
          </>
        ) : stage === 'review' ? (
          <ReviewPayment
            form={form}
            isLoading={isLoading}
            onConfirm={confirmRequest}
          />
        ) : (
          <View accessibilityLiveRegion="polite" style={styles.resultCard}>
            {createdPayment ? (
              <>
                <Text style={styles.successMark}>✓</Text>
                <Text accessibilityRole="header" style={styles.resultTitle}>
                  Request created
                </Text>
                <Text style={styles.resultDescription}>
                  Payment request {createdPayment.id} is ready.
                </Text>
                <Detail
                  label="Status"
                  value={createdPayment.status}
                />
                <Detail
                  label="Amount"
                  value={formatCurrency(
                    createdPayment.amountMinorUnits / 100,
                    createdPayment.currency,
                  )}
                />
                <PrimaryButton
                  label="Done"
                  onPress={() => navigation.goBack()}
                />
              </>
            ) : (
              <>
                <Text style={styles.failureMark}>!</Text>
                <Text accessibilityRole="header" style={styles.resultTitle}>
                  Request not created
                </Text>
                <Text accessibilityRole="alert" style={styles.error}>
                  {requestError}
                </Text>
                <PrimaryButton
                  label="Try again"
                  onPress={() => {
                    setRequestError(null);
                    setStage('review');
                  }}
                />
              </>
            )}
          </View>
        )}
        <Text style={styles.footer}>Demo environment · Synthetic data only</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function ReviewPayment({
  form,
  isLoading,
  onConfirm,
}: {
  form: CreatePaymentInput;
  isLoading: boolean;
  onConfirm(): void;
}) {
  const preview = createPaymentConfirmationPreview(form);

  return (
    <>
      <Text accessibilityRole="header" style={styles.title}>
        Review payment
      </Text>
      <Text style={styles.subtitle}>
        Check the request details before creating it.
      </Text>
      <View style={styles.reviewCard}>
        <Text style={styles.amount}>
          {formatCurrency(preview.amountMinorUnits / 100, preview.currency)}
        </Text>
        <Detail label="Customer" value={preview.customer.name} />
        <Detail label="Customer ID" value={preview.customer.id} />
        <Detail label="Email" value={preview.customer.email} />
        <Detail
          label="Method"
          value={
            methods.find(method => method.value === preview.paymentMethod)
              ?.label ?? preview.paymentMethod
          }
        />
        <Text style={styles.disclaimer}>
          This creates a request only; it does not charge the customer.
        </Text>
      </View>
      <PrimaryButton
        disabled={isLoading}
        label={isLoading ? 'Creating request…' : 'Confirm request'}
        loading={isLoading}
        onPress={onConfirm}
      />
    </>
  );
}

function FormField({
  autoCapitalize,
  error,
  keyboardType,
  label,
  onChangeText,
  placeholder,
  value,
}: {
  autoCapitalize?: 'none' | 'sentences';
  error?: string;
  keyboardType?: 'default' | 'decimal-pad' | 'email-address';
  label: string;
  onChangeText(value: string): void;
  placeholder: string;
  value: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#7B8798"
        style={[styles.input, error ? styles.inputError : null]}
        value={value}
      />
      {error ? (
        <Text accessibilityRole="alert" style={styles.fieldError}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function Choice({
  label,
  onPress,
  selected,
}: {
  label: string;
  onPress(): void;
  selected: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.choice, selected ? styles.choiceSelected : null]}>
      <Text style={[styles.choiceText, selected ? styles.choiceTextSelected : null]}>
        {label}
      </Text>
    </Pressable>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text selectable style={styles.detailValue}>
        {value}
      </Text>
    </View>
  );
}

function PrimaryButton({
  disabled = false,
  label,
  loading = false,
  onPress,
}: {
  disabled?: boolean;
  label: string;
  loading?: boolean;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.primaryButton, disabled ? styles.buttonDisabled : null]}>
      {loading ? <ActivityIndicator color="#FFFFFF" /> : null}
      <Text style={styles.primaryButtonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#F4F7FB', flex: 1 },
  content: {
    alignSelf: 'center',
    flexGrow: 1,
    maxWidth: 640,
    padding: 20,
    width: '100%',
  },
  backButton: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  backText: { color: '#3157C8', fontSize: 15, fontWeight: '600' },
  title: { color: '#17243A', fontSize: 28, fontWeight: '700', marginTop: 8 },
  subtitle: { color: '#66758A', fontSize: 14, lineHeight: 20, marginTop: 8 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    marginTop: 20,
    padding: 18,
  },
  field: { marginBottom: 15 },
  label: { color: '#33445E', fontSize: 13, fontWeight: '600', marginBottom: 7 },
  input: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderRadius: 9,
    borderWidth: 1,
    color: '#17243A',
    fontSize: 15,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  inputError: { borderColor: '#B4232D' },
  fieldError: { color: '#B4232D', fontSize: 12, marginTop: 5 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  choice: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 38,
    paddingHorizontal: 13,
  },
  choiceSelected: { backgroundColor: '#173A86', borderColor: '#173A86' },
  choiceText: { color: '#33445E', fontSize: 13, fontWeight: '600' },
  choiceTextSelected: { color: '#FFFFFF' },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: '#3157C8',
    borderRadius: 10,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    marginTop: 16,
    minHeight: 50,
    paddingHorizontal: 16,
  },
  buttonDisabled: { opacity: 0.65 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  reviewCard: { backgroundColor: '#FFFFFF', borderRadius: 14, marginTop: 20, padding: 20 },
  amount: { color: '#17243A', fontSize: 30, fontWeight: '700', marginBottom: 8 },
  detail: { borderBottomColor: '#EEF1F5', borderBottomWidth: 1, paddingVertical: 12 },
  detailLabel: { color: '#66758A', fontSize: 12 },
  detailValue: { color: '#24344D', fontSize: 15, marginTop: 4 },
  disclaimer: { color: '#59677C', fontSize: 13, lineHeight: 19, marginTop: 16 },
  resultCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    marginTop: 42,
    padding: 24,
  },
  successMark: { color: '#16804A', fontSize: 44, fontWeight: '700' },
  failureMark: { color: '#B4232D', fontSize: 40, fontWeight: '700' },
  resultTitle: { color: '#17243A', fontSize: 23, fontWeight: '700', marginTop: 8 },
  resultDescription: { color: '#59677C', fontSize: 14, marginTop: 8, textAlign: 'center' },
  error: { color: '#B4232D', fontSize: 14, lineHeight: 20, marginTop: 10, textAlign: 'center' },
  footer: { color: '#66758A', fontSize: 12, marginTop: 24, textAlign: 'center' },
});
