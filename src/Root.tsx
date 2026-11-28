import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";

const qc = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 } }
});

export default function Root() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <QueryClientProvider client={qc}>
          <App />
        </QueryClientProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
