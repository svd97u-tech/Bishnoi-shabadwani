import { createFileRoute } from "@tanstack/react-router";
import { CollectionReaderView, loadCollectionInitialData } from "@/components/collection-views";

export const Route = createFileRoute("/aarti/$id")({
  staleTime: 300_000,
  loader: () => loadCollectionInitialData("aarti"),
  component: AartiPage,
});

function AartiPage() {
  const { id } = Route.useParams();
  const initialData = Route.useLoaderData();
  return <CollectionReaderView kind="aarti" id={id} initialData={initialData} />;
}
