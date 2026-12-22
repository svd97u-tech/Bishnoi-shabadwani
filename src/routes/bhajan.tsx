import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/bhajan")({
  component: () => <Outlet />,
});
