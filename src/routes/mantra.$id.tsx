import { createFileRoute } from "@tanstack/react-router";
import { CollectionReaderView, loadCollectionInitialData } from "@/components/collection-views";

export const Route = createFileRoute("/mantra/$id")({
  staleTime: 300_000,
  loader: () => loadCollectionInitialData("mantra"),
  component: MantraPage,
});

function MantraPage() {
  const { id } = Route.useParams();
  const initialData = Route.useLoaderData();
  return <CollectionReaderView kind="mantra" id={id} initialData={initialData} />;
}
