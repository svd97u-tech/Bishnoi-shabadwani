import { createFileRoute } from "@tanstack/react-router";
import { CollectionListView, loadCollectionInitialData } from "@/components/collection-views";

export const Route = createFileRoute("/mantra/")({
  head: () => ({ meta: [{ title: "मंत्र · बिश्नोई शब्दवाणी" }] }),
  staleTime: 300_000,
  loader: () => loadCollectionInitialData("mantra"),
  component: function MantraIndexRoute() {
    const initialData = Route.useLoaderData();
    return <CollectionListView kind="mantra" initialData={initialData} />;
  },
});
