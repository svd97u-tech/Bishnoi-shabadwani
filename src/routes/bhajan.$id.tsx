import { createFileRoute } from "@tanstack/react-router";
import { CollectionReaderView, loadCollectionInitialData } from "@/components/collection-views";

export const Route = createFileRoute("/bhajan/$id")({
  staleTime: 300_000,
  loader: () => loadCollectionInitialData("bhajan"),
  component: BhajanPage,
});

function BhajanPage() {
  const { id } = Route.useParams();
  const initialData = Route.useLoaderData();
  return <CollectionReaderView kind="bhajan" id={id} initialData={initialData} />;
}
