import { AdminQueue } from "../../components/AdminQueue";

export const metadata = {
  title: "사용 횟수 — 유튜브 블로그 메이커",
  description: "관리자가 사용자를 찾아 글 작성 횟수를 지급합니다.",
};

export default function AdminPage() {
  return <AdminQueue />;
}
