const { performance } = require('node:perf_hooks');
const {
  createFinEdgeStore,
  paymentApi,
  resetMockPayments,
} = require('@finedge/core');

const iterations = Number.parseInt(process.env.LOAD_ITERATIONS || '250', 10);
const concurrency = Number.parseInt(process.env.LOAD_CONCURRENCY || '8', 10);

if (
  !Number.isInteger(iterations) ||
  iterations < 1 ||
  iterations > 5000 ||
  !Number.isInteger(concurrency) ||
  concurrency < 1 ||
  concurrency > 100
) {
  throw new Error(
    'Set LOAD_ITERATIONS to 1..5000 and LOAD_CONCURRENCY to 1..100.',
  );
}

function percentile(sortedValues, fraction) {
  return sortedValues[Math.max(0, Math.ceil(sortedValues.length * fraction) - 1)];
}

async function main() {
  resetMockPayments();
  const store = createFinEdgeStore();
  const latenciesMs = [];
  const failures = [];
  let nextIteration = 0;
  const startedAt = performance.now();

  const worker = async () => {
    while (nextIteration < iterations) {
      const index = nextIteration;
      nextIteration += 1;
      const requestStartedAt = performance.now();
      const customerEmail = `load-${index}@example.test`;

      try {
        const payment = await store
          .dispatch(
            paymentApi.endpoints.createPayment.initiate({
              amount: '1.23',
              currency: 'USD',
              customerId: `cus_load_${index}`,
              customerName: `Load Customer ${index}`,
              customerEmail,
              paymentMethod: 'card',
            }),
          )
          .unwrap();
        const historyRequest = store.dispatch(
          paymentApi.endpoints.getPaymentHistory.initiate({
            search: customerEmail,
            page: 1,
            pageSize: 1,
          }),
        );
        const history = await historyRequest.unwrap();
        historyRequest.unsubscribe();

        if (history.items[0]?.id !== payment.id || history.total !== 1) {
          throw new Error(`Created payment ${payment.id} was not found in history.`);
        }
      } catch (error) {
        failures.push({
          iteration: index,
          message: error instanceof Error ? error.message : String(error),
        });
      } finally {
        latenciesMs.push(performance.now() - requestStartedAt);
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, iterations) }, () => worker()),
  );

  const elapsedMs = performance.now() - startedAt;
  const sortedLatencies = [...latenciesMs].sort((left, right) => left - right);
  const succeeded = iterations - failures.length;

  console.log(
    JSON.stringify(
      {
        workload: 'in-memory synthetic payment create + history lookup',
        iterations,
        concurrency: Math.min(concurrency, iterations),
        apiOperations: iterations * 2,
        succeeded,
        failed: failures.length,
        elapsedMs: Number(elapsedMs.toFixed(2)),
        throughputTransactionsPerSecond: Number(
          (succeeded / (elapsedMs / 1000)).toFixed(2),
        ),
        latencyMs: {
          p50: Number(percentile(sortedLatencies, 0.5).toFixed(2)),
          p95: Number(percentile(sortedLatencies, 0.95).toFixed(2)),
          max: Number(Math.max(...sortedLatencies).toFixed(2)),
        },
        failures: failures.slice(0, 5),
        disclaimer:
          'Local in-memory mock benchmark only; not a network, backend, device, or production capacity test.',
      },
      null,
      2,
    ),
  );

  store.dispatch(paymentApi.util.resetApiState());
  if (failures.length > 0) process.exitCode = 1;
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
