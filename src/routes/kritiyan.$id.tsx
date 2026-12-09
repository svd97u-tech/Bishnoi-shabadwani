import { createFileRoute } from "@tanstack/react-router";
import { CollectionReaderView, loadCollectionInitialData } from "@/components/collection-views";

export const Route = createFileRoute("/kritiyan/$id")({
  staleTime: 300_000,
  loader: () => loadCollectionInitialData("kritiyan"),
  component: KritiyanPage,
});

function KritiyanPage() {
  const { id } = Route.useParams();
  const initialData = Route.useLoaderData();
  return <CollectionReaderView kind="kritiyan" id={id} initialData={initialData} />;
}
