import { createFileRoute } from "@tanstack/react-router";
import { CollectionListView, loadCollectionInitialData } from "@/components/collection-views";

export const Route = createFileRoute("/sakhi/")({
  head: () => ({ meta: [{ title: "भजन व साखियाँ · साखी संग्रह · बिश्नोई शब्दवाणी" }] }),
  staleTime: 300_000,
  loader: () => loadCollectionInitialData("sakhi"),
  component: function SakhiIndexRoute() {
    const initialData = Route.useLoaderData();
    return <CollectionListView kind="sakhi" initialData={initialData} />;
  },
});
