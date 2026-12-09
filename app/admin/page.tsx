import { AdminQueue } from "../../components/AdminQueue";

export const metadata = {
  title: "회원 관리 — 유튜브 블로그 메이커",
  description: "관리자가 가입한 회원을 보고 크레딧을 지급합니다.",
};

export default function AdminPage() {
  return <AdminQueue />;
}
