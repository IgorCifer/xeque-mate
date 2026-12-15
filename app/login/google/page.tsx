import { GoogleAuthDone } from "@/features/conta/components/google-auth-done";

export default async function GoogleAuthDonePage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { error } = await props.searchParams;

  return <GoogleAuthDone error={typeof error === "string" ? error : null} />;
}
