import CityShell from "@/components/portal/CityShell";

// Хотын бүх route (нүүр, нэвтрэх, сегментүүд, тоглоом) нэг бүрхүүлтэй:
// хот, тоолол, табууд route солигдоход дахин ачаалагдахгүй.
export default function CityLayout({ children }: { children: React.ReactNode }) {
  return <CityShell>{children}</CityShell>;
}
