import { createFileRoute } from "@tanstack/react-router";
import { CollectionListView, loadCollectionInitialData } from "@/components/collection-views";

export const Route = createFileRoute("/bhajan/")({
  head: () => ({ meta: [{ title: "भजन व साखियाँ · बिश्नोई शब्दवाणी" }] }),
  staleTime: 300_000,
  loader: () => loadCollectionInitialData("bhajan"),
  component: function BhajanIndexRoute() {
    const initialData = Route.useLoaderData();
    return <CollectionListView kind="bhajan" initialData={initialData} />;
  },
});
