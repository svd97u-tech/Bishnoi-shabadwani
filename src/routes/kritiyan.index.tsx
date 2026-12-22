import { createFileRoute } from "@tanstack/react-router";
import { CollectionListView, loadCollectionInitialData } from "@/components/collection-views";

export const Route = createFileRoute("/kritiyan/")({
  head: () => ({ meta: [{ title: "व्याख्या व कृतियाँ · बिश्नोई शब्दवाणी" }] }),
  staleTime: 300_000,
  loader: () => loadCollectionInitialData("kritiyan"),
  component: function KritiyanIndexRoute() {
    const initialData = Route.useLoaderData();
    return <CollectionListView kind="kritiyan" initialData={initialData} />;
  },
});
