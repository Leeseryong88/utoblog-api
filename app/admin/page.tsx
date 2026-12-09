import { AdminQueue } from "../../components/AdminQueue";

export const metadata = {
  title: "승인 대기 — 유튜브 블로그 메이커",
  description: "관리자가 이용 신청을 확인하고 이용 일수를 승인합니다.",
};

export default function AdminPage() {
  return <AdminQueue />;
}
