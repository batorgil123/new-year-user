"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import PasswordAdmin from "@/components/admin/PasswordAdmin";
import { useSession } from "@/components/portal/SessionProvider";

// Админ: ганц дэлгэц — имэйлээр хайж нууц үг тохируулна. Хот, тоглоом харагдахгүй.
export default function AdminPage() {
  const router = useRouter();
  const { session, profile, ready, logout } = useSession();

  useEffect(() => {
    if (!ready) return;
    if (!profile) router.replace("/login?next=/admin");
    else if (!profile.admin) router.replace("/");
  }, [ready, profile, router]);

  if (!session || !profile?.admin) return null;
  return <PasswordAdmin token={session.token} onLogout={() => { logout(); router.replace("/login"); }} />;
}
