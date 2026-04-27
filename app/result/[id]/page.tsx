import { ResultPageClient } from "@/components/result-page-client";

export default function ResultPage({ params }: { params: { id: string } }) {
  return <ResultPageClient id={params.id} />;
}
