import type { Metadata } from "next";
import LoginForm from "@/components/portal/LoginForm";

export const metadata: Metadata = { title: "Нэвтрэх · MCSTechNight Show" };

export default function LoginPage() {
  return <LoginForm />;
}
