import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { QueryClientProvider, QueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@cloudroutes/query";

const queryClient = new QueryClient();

// The network itself — lines, stops, where the map opens — changes a few
// times a year, but some 70 components read it, one per bus marker among
// them. With react-query's defaults (stale at once, refetch on focus and on
// reconnect) every marker that mounted after the first answer asked again:
// a bus coming back online, a line unfocused, the app brought back to the
// front. Measured on production: /api/lines about 14 times per map open.
// Once per open is enough; every reader shares that one copy and that one
// request, and nothing refetches on focus.
//
// Reconnecting is the one way back after the retries below give up: a map
// opened offline must load by itself when the network returns, without the
// rider reopening it. The default map refetches on reconnect as react-query
// always did (only once it is older than the five minutes above); lines and
// stops only if they never loaded at all.
const neverLoaded = (query: { state: { data: unknown } }) => query.state.data === undefined;

for (const key of [QUERY_KEYS.LINES, QUERY_KEYS.STOPS, QUERY_KEYS.DEFAULT_LOCATION]) {
  queryClient.setQueryDefaults([key], {
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: key === QUERY_KEYS.DEFAULT_LOCATION ? true : neverLoaded,
    // Three retries, 1, 2 and 4 seconds apart, then stop: a bus marker
    // mounting later does not start the cycle over.
    retry: 3,
    retryDelay: (attempt) => Math.min(1_000 * 2 ** attempt, 30_000),
    retryOnMount: false,
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
