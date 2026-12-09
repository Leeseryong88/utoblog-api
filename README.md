# 유튜브 블로그 메이커

유튜브 영상 주소로 블로그 글과 장면 사진을 만드는 Windows 앱입니다. 이 Next.js 프로젝트는 [사용 안내와 계정 사이트](https://utoblog-api.vercel.app) 및 Windows 앱이 호출하는 API를 제공합니다.

## 크레딧

신규 회원은 표시 이름과 필수 동의 항목을 입력한 뒤 Google 계정으로 가입합니다. Firestore에 이미 이용 기록이 있는 회원은 같은 Google 계정으로 로그인합니다. 사용자는 내 이용 상태에서 20 이상 100000 이하로 크레딧을 신청하고, 관리자가 지급한 만큼 새 글을 만들 수 있습니다. 새 글이 완성되면 영상 길이에 따라 2분 미만 20, 5분 미만 30, 10분 미만 50, 20분 미만 70, 40분 미만 100, 그 이상은 150크레딧이 차감됩니다. 글 생성이 실패하면 차감하지 않습니다. 이미 만든 글의 문단을 다시 쓰거나 장면을 고르는 데는 크레딧이 빠지지 않습니다. 승인 대기 중에는 같은 신청이 유지되며, 남은 크레딧이 있어도 추가 신청은 대기 중이 아닐 때만 할 수 있습니다. 이전에 기간으로 부여된 이용은 더 이상 글 작성을 허용하지 않으므로, 그 계정에도 크레딧을 지급해야 합니다.

## 관리자 화면 연동

관리자 계정에는 신뢰된 서버에서 Firebase 사용자 지정 클레임 `admin: true`를 부여합니다. 클레임을 설정한 뒤에는 관리자 클라이언트에서 ID 토큰을 갱신해야 합니다. 아래 API 요청에 Firebase ID 토큰을 `Authorization: Bearer <ID_TOKEN>` 헤더로 전달합니다.

- `GET /api/admin/users`는 가입 회원을 10명씩 반환합니다. `after`에 이전 페이지의 `nextCursor`를 넘기면 다음 페이지입니다. `q`가 있으면 이메일, 표시 이름, 사용자 ID로 검색합니다. 응답의 `users`에는 `uid`, `email`, `name`, `credits`, `requestStatus`, `requestedAt`, `requestedCredits`가 있습니다.
- `POST /api/admin/users/{uid}/credits`에는 추가할 양의 정수 `credits`를 JSON으로 전달합니다. 대기 중인 신청은 바꾸지 않고 남은 크레딧만 더합니다. 회원 관리 화면은 대기 신청이 있으면 승인 API로 지급해 대기를 끝냅니다.
- `GET /api/admin/access-requests`는 크레딧 신청 목록을 반환합니다. 응답의 `requests`에는 `uid`, `email`, `name`, `credits`, `requestedAt`, `requestedCredits`가 있습니다. `nextCursor`가 있으면 다음 요청의 `after` 쿼리 매개변수로 전달합니다.
- `POST /api/admin/access-requests/{uid}/approve`에는 목록에서 받은 `requestedAt` 값과 지급할 양의 정수 `credits`를 JSON으로 전달합니다. 응답의 `credits`가 지급 후 남은 크레딧입니다. 신청이 이미 처리되었거나 변경된 경우의 `409` 응답은 목록을 다시 조회해서 처리합니다.
- 사용자 화면은 `POST /api/pass/request`에 `{ "credits": 100 }`를 보내 본인의 크레딧을 신청하고 `GET /api/pass`로 남은 크레딧과 처리 상태를 확인합니다. Windows 앱은 같은 응답의 `active`와 `credits`를 사용합니다. `active`는 남은 크레딧이 1 이상일 때 true입니다.

Firestore의 `users/{uid}` 문서에 표시 이름, 동의한 약관 버전, 가입 시각, 남은 크레딧과 신청·지급 상태를 저장합니다. 가입은 `POST /api/membership`에서 처리하며, 기존 문서를 덮어쓰지 않습니다. 배포할 때 서버와 `firestore.rules`를 함께 적용하고 약관·개인정보 안내 문구를 실제 운영 정책에 맞춰 확인하세요.
