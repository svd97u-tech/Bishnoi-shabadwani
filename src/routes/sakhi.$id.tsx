import { createFileRoute } from "@tanstack/react-router";
import { CollectionReaderView, loadCollectionInitialData } from "@/components/collection-views";

export const Route = createFileRoute("/sakhi/$id")({
  staleTime: 300_000,
  loader: () => loadCollectionInitialData("sakhi"),
  component: SakhiPage,
});

function SakhiPage() {
  const { id } = Route.useParams();
  const initialData = Route.useLoaderData();
  return <CollectionReaderView kind="sakhi" id={id} initialData={initialData} />;
}
