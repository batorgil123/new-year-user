import { redirect } from "next/navigation";

// Ширээ одоо Хөтөч хуудсанд нэгдсэн; хуучин /table холбоосууд тийшээ шилжинэ
export default function TablePage() {
  redirect("/agenda");
}
