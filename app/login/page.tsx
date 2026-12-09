import type { Metadata } from "next";
import { AuthPage } from "../../components/auth/AuthPage";

export const metadata: Metadata = { title: "로그인 | 유튜브 블로그 메이커" };

export default function LoginPage() {
  return <AuthPage mode="login" />;
}
