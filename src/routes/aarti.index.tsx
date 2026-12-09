import { createFileRoute } from "@tanstack/react-router";
import { CollectionListView, loadCollectionInitialData } from "@/components/collection-views";

export const Route = createFileRoute("/aarti/")({
  head: () => ({ meta: [{ title: "आरती · बिश्नोई शब्दवाणी" }] }),
  staleTime: 300_000,
  loader: () => loadCollectionInitialData("aarti"),
  component: function AartiIndexRoute() {
    const initialData = Route.useLoaderData();
    return <CollectionListView kind="aarti" initialData={initialData} />;
  },
});
