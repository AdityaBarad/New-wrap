import { WrapFlow } from "@/components/stages/wrap-flow"
import { ComingSoon } from "@/components/wrapped/coming-soon"

export default async function CreatePage({ searchParams }: { searchParams: Promise<{ purpose?: string }> }) {
  if (process.env.SHOW_COMING_SOON === "true") return <ComingSoon />
  const { purpose } = await searchParams
  return <WrapFlow initialPurpose={purpose === "couple" ? "couple" : purpose === "birthday" ? "birthday" : undefined} />
}
