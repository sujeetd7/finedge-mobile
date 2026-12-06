export type RootStackParamList = {
  Login: undefined;
  Home: { displayName: string };
  AccountOverview: undefined;
  AccountTransactions: { accountId: string };
  ApiExplorer: undefined;
  Architecture: undefined;
  FeatureStatus: undefined;
  CreatePayment: undefined;
  PaymentHistory: undefined;
  PaymentDetail: { paymentId: string };
};
