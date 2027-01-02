import Link from "next/link"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { isAdminRequest } from "@/lib/admin-auth"
import { serverDb } from "@/lib/server-db"

export const dynamic = "force-dynamic"
const PAGE_SIZE = 50

export default async function ContactsPage({ searchParams }: {
  searchParams: Promise<{ page?: string }>
}) {
  if (!isAdminRequest(await headers())) notFound()
  const params = await searchParams
  const page = Math.max(1, Math.min(100000, Number.parseInt(params.page || "1", 10) || 1))
  const db = serverDb()
  const { data, error, count } = await db.from("unverified_contact_leads")
    .select("id,name,phone,created_at", { count: "exact" })
    .order("created_at", { ascending: false }).order("id", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)
  const phones = [...new Set((data || []).map(row => row.phone as string))]
  const accounts = phones.length
    ? await db.from("users").select("phone").in("phone", phones)
    : { data: [], error: null }
  const registered = new Set((accounts.data || []).map(row => row.phone))
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold text-gray-900">Signup contacts</h1>
      <p className="text-sm text-gray-600">Contact details saved before SMS verification. Numbers are unverified unless a matching registered account exists.</p>
      {(error || accounts.error) && <p role="alert" className="text-red-700">Could not load all contact data. Check the database migration and try again.</p>}
      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>{["Name", "Phone", "Account status", "Captured (UTC)"].map(label =>
              <th key={label} className="px-5 py-3 font-medium">{label}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {(data || []).map(row => (
              <tr key={row.id}>
                <td className="px-5 py-4 font-medium">{row.name}</td>
                <td className="px-5 py-4">{row.phone}</td>
                <td className="px-5 py-4">
                  {accounts.error ? "Unknown" : registered.has(row.phone)
                    ? <Link className="text-green-700 underline" href={`/admin/users/${encodeURIComponent(row.phone)}`}>Registered account</Link>
                    : <span className="rounded-full bg-amber-100 px-2 py-1 text-amber-800">Unverified</span>}
                </td>
                <td className="px-5 py-4">{new Date(row.created_at).toISOString().replace("T", " ").slice(0, 16)}</td>
              </tr>
            ))}
            {!error && !data?.length && <tr><td colSpan={4} className="px-5 py-8 text-gray-500">No contacts found.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-4 text-sm">
        {page > 1 && <Link className="underline" href={`/admin/contacts?page=${page - 1}`}>Previous</Link>}
        <span>Page {page}</span>
        {page * PAGE_SIZE < (count || 0) && <Link className="underline" href={`/admin/contacts?page=${page + 1}`}>Next</Link>}
      </div>
    </div>
  )
}
