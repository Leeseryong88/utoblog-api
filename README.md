# 유튜브 블로그 메이커

유튜브 영상 주소로 블로그 글과 장면 사진을 만드는 Windows 앱입니다. 이 Next.js 프로젝트는 [사용 안내와 계정 사이트](https://utoblog-api.vercel.app) 및 Windows 앱이 호출하는 API를 제공합니다.

## 이용 신청과 승인

신규 회원은 표시 이름과 필수 동의 항목을 입력한 뒤 Google 계정으로 가입합니다. Firestore에 이미 이용 기록이 있는 회원은 같은 Google 계정으로 로그인합니다. 사용자는 내 이용 상태 화면에서 신청하고, 관리자가 승인하면 승인 시각부터 입력한 일수만큼 앱을 이용할 수 있습니다. 1일은 24시간으로 계산하고 사용자 화면에는 한국 시간으로 표시합니다. 승인 대기 중에는 같은 신청이 유지되며, 이용 기간이 끝나면 새로 신청할 수 있습니다. 이전 방식으로 발급된 이용권도 저장되어 있는 만료일까지 유효합니다.

## 관리자 화면 연동

관리자 계정에는 신뢰된 서버에서 Firebase 사용자 지정 클레임 `admin: true`를 부여합니다. 클레임을 설정한 뒤에는 관리자 클라이언트에서 ID 토큰을 갱신해야 합니다. 아래 API 요청에 Firebase ID 토큰을 `Authorization: Bearer <ID_TOKEN>` 헤더로 전달합니다.

- `GET /api/admin/access-requests`는 승인 대기 목록을 반환합니다. 응답의 `requests`에는 `uid`, `email`, `name`, `requestedAt`이 있습니다. `nextCursor`가 있으면 다음 요청의 `after` 쿼리 매개변수로 전달합니다.
- `POST /api/admin/access-requests/{uid}/approve`에는 목록에서 받은 `requestedAt` 값과 관리자가 입력한 양의 정수 `days`를 JSON으로 전달합니다. 응답의 `approvedAt`과 `expiresAt`으로 실제 이용 기간을 표시할 수 있습니다. 신청이 이미 승인되었거나 변경된 경우의 `409` 응답은 목록을 다시 조회해서 처리합니다.
- 사용자 화면은 `POST /api/pass/request`로 로그인한 본인의 이용을 신청하고 `GET /api/pass`로 처리 상태를 확인합니다. Windows 앱은 같은 상태 조회 응답의 `active` 필드를 사용합니다.

Firestore의 `users/{uid}` 문서에 표시 이름, 동의한 약관 버전, 가입 시각과 이용 신청·승인 상태를 저장합니다. 가입은 `POST /api/membership`에서 처리하며, 기존 문서를 덮어쓰지 않습니다. 배포할 때 서버와 `firestore.rules`를 함께 적용하고 약관·개인정보 안내 문구를 실제 운영 정책에 맞춰 확인하세요.
