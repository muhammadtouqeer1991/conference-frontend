import SetupWorkspace from "./SetupWorkspace";

export const instant = false;

export default async function EventResourcesPage({ searchParams }) {
  const params = await searchParams;
  return <SetupWorkspace initialSection={typeof params?.section === "string" ? params.section : "venues"} />;
}
