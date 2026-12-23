import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/medvision/AppShell";
export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { module?: string } =>
    typeof search["module"] === "string" ? { module: search["module"] } : {},
  head: () => ({
    meta: [
      { title: "Vascular Studio · Research Workspace" },
      {
        name: "description",
        content:
          "An interactive medical imaging research workstation with local NIfTI viewing and a separate synthetic demo.",
      },
      { property: "og:title", content: "Vascular Studio" },
      {
        property: "og:description",
        content:
          "Explore medical imaging research in a browser-local workspace. Research prototype — not for clinical use.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});
function Index() {
  const { module } = Route.useSearch();
  const valid = [
    "Dashboard",
    "Studies",
    "Viewer",
    "Image Viewer",
    "Annotation",
    "Segmentation",
    "Registration",
    "3D Visualization",
    "AI Analysis",
    "Reports",
    "Settings",
    "Evaluation",
  ];
  return (
    <AppShell
      module={
        module && valid.includes(module)
          ? module === "Image Viewer"
            ? "Viewer"
            : module
          : "Viewer"
      }
    />
  );
}
