import Editor from "./Editor";

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  return <Editor id={(await params).id} />;
}
