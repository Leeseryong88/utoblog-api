import type { Metadata } from "next";
import { AuthPage } from "../../components/auth/AuthPage";

export const metadata: Metadata = { title: "회원가입 | 유튜브 블로그 메이커" };

export default function SignupPage() {
  return <AuthPage mode="signup" />;
}
