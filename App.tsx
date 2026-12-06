import {
  createNavigationContainerRef,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar, StyleSheet, View } from 'react-native';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createFinEdgeStore, createMockAuthService } from '@finedge/core';
import { LoginScreen } from './src/features/auth';
import { HomeScreen } from './src/features/home';
import {
  AccountOverviewScreen,
  AccountTransactionsScreen,
} from './src/features/accounts';
import {
  ApiExplorerScreen,
  ApiStatusBanner,
  ArchitectureScreen,
  FeatureStatusScreen,
} from './src/features/platform';
import { isApiBaseConfigured } from './src/shared/api/ApiHealthClient';
import {
  CreatePaymentScreen,
  PaymentDetailScreen,
  PaymentHistoryScreen,
} from './src/features/payments';
import type { RootStackParamList } from './src/shared/navigation/RootStackParamList';

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();
const authService = createMockAuthService();
const store = createFinEdgeStore();
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

function App() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <Provider store={store}>
          <StatusBar barStyle="dark-content" />
          <View style={styles.shell}>
            <NavigationContainer ref={navigationRef}>
              <Stack.Navigator
                initialRouteName="Login"
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: '#F4F7FB' },
                }}>
                <Stack.Screen name="Login">
                  {props => (
                    <LoginScreen {...props} login={authService.login} />
                  )}
                </Stack.Screen>
                <Stack.Screen name="Home">
                  {props => (
                    <HomeScreen {...props} logout={authService.logout} />
                  )}
                </Stack.Screen>
                <Stack.Screen
                  component={AccountOverviewScreen}
                  name="AccountOverview"
                />
                <Stack.Screen
                  component={AccountTransactionsScreen}
                  name="AccountTransactions"
                />
                <Stack.Screen
                  component={ApiExplorerScreen}
                  name="ApiExplorer"
                />
                <Stack.Screen
                  component={ArchitectureScreen}
                  name="Architecture"
                />
                <Stack.Screen
                  component={FeatureStatusScreen}
                  name="FeatureStatus"
                />
                <Stack.Screen
                  component={CreatePaymentScreen}
                  name="CreatePayment"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  component={PaymentHistoryScreen}
                  name="PaymentHistory"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  component={PaymentDetailScreen}
                  name="PaymentDetail"
                  options={{ headerShown: false }}
                />
              </Stack.Navigator>
            </NavigationContainer>
            <ApiStatusBanner
              enabled={isApiBaseConfigured()}
              onPress={() => {
                if (navigationRef.isReady()) {
                  navigationRef.navigate('ApiExplorer');
                }
              }}
            />
          </View>
        </Provider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

export default App;

const styles = StyleSheet.create({
  shell: { flex: 1 },
});
