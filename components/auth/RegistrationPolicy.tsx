const supportEmail = "kidcap1001@gmail.com";

function SupportLink() {
  return <a href={`mailto:${supportEmail}`}>{supportEmail}</a>;
}

export function TermsCopy() {
  return (
    <dl>
      <div>
        <dt>1. 서비스와 사용 횟수</dt>
        <dd>유튜브 블로그 메이커는 공개 유튜브 영상에서 글 초안과 장면 사진을 만드는 Windows 앱입니다. 만 18세 이상 영상 제작자와 블로그 운영자를 대상으로 합니다. Google 계정으로 가입한 뒤 크레딧을 신청하면, 관리자가 지급한 크레딧으로 새 글을 만들 수 있습니다. 새 글이 완성되면 영상 길이에 따라 20, 30, 50, 70, 100, 150크레딧 중 하나가 차감됩니다.</dd>
      </div>
      <div>
        <dt>2. 계정과 입력 콘텐츠</dt>
        <dd>본인의 Google 계정을 사용하고 로그인 정보를 다른 사람과 공유하지 마세요. 처리할 권한이 있는 영상과 자료만 사용해야 합니다. 개인정보, 비밀정보, 타인의 권리를 침해하는 콘텐츠를 영상이나 글 요청에 포함하지 마세요.</dd>
      </div>
      <div>
        <dt>3. AI 결과 확인과 게시</dt>
        <dd>AI가 만든 글과 사진에는 오류나 누락이 있을 수 있습니다. 게시하기 전에 사실관계, 저작권, 초상권과 게시 플랫폼의 정책을 확인해 주세요. 완성한 글은 회원이 복사하여 원하는 플랫폼에서 직접 게시합니다.</dd>
      </div>
      <div>
        <dt>4. 서비스 변경과 이용 제한</dt>
        <dd>점검이나 외부 서비스 장애로 기능이 중단될 수 있습니다. 중요한 변경이나 예정된 중단은 사전에 사이트에서 알리고, 긴급한 경우 조치 후 안내합니다. 계정 도용이나 권리 침해 등으로 조치가 필요한 경우 사유와 문의 방법을 안내하고 필요한 범위에서 이용을 제한할 수 있습니다.</dd>
      </div>
      <div>
        <dt>5. 탈퇴와 문의</dt>
        <dd>가입에 사용한 이메일로 운영팀(<SupportLink />)에 탈퇴를 요청할 수 있습니다. 본인 확인 후 서비스 계정과 이용 기록을 삭제하며, Windows 기기에 저장한 글과 파일은 앱이나 기기에서 직접 관리할 수 있습니다.</dd>
      </div>
    </dl>
  );
}

export function PrivacyCopy() {
  return (
    <dl>
      <div><dt>수집 항목</dt><dd>Google 계정 식별자, 이메일, Google 프로필 이름·사진, 서비스 표시 이름, 동의 버전·가입 시각. 횟수 신청 시 신청·지급 상태와 날짜, 신청한 횟수와 남은 사용 횟수를 기록합니다.</dd></div>
      <div><dt>이용 목적</dt><dd>계정 인증과 Windows 앱 연결, 회원·동의 기록 관리, 횟수 신청·지급과 남은 사용 횟수 확인.</dd></div>
      <div><dt>보유 및 이용 기간</dt><dd>계정이 유지되는 동안 보유합니다. 탈퇴 시 계정과 이용 기록을 삭제합니다. 법령에 따라 보존해야 하는 정보는 해당 항목을 분리해 필요한 기간 동안 보존합니다.</dd></div>
      <div><dt>동의 거부</dt><dd>동의를 거부할 수 있습니다. 필수 정보 수집에 동의하지 않으면 회원가입을 완료할 수 없습니다.</dd></div>
    </dl>
  );
}

export function PrivacyOperationsCopy() {
  return (
    <dl>
      <div>
        <dt>Google 로그인과 계정 데이터 보관</dt>
        <dd>가입·로그인 및 인증 상태 갱신 시 계정 정보와 인증에 필요한 접속 정보가 암호화된 통신을 통해 Google LLC의 Firebase Authentication으로 전달되어 미국에서 처리됩니다. Google은 인증 접속 IP를 수 주간 보관하며, 운영팀이 계정을 삭제한 뒤 실시간 시스템과 백업에 남은 인증 정보를 최대 180일 안에 삭제한다고 안내합니다. 서비스 표시 이름, 동의 및 이용 상태는 Cloud Firestore의 서울 리전에 기록합니다. Google의 처리에 대한 문의 경로는 <a href="https://firebase.google.com/support/privacy">Firebase 개인정보 안내</a>에서 확인할 수 있습니다. Google 계정 연결을 하지 않으면 회원 기능을 이용할 수 없습니다.</dd>
      </div>
      <div>
        <dt>웹 호스팅과 AI 처리</dt>
        <dd>웹사이트와 API는 Vercel에서 운영합니다. 사이트 접속 및 API 호출에 필요한 접속 IP, 요청 경로, 브라우저 정보가 처리되며, 현재 운영 API는 미국 리전에서 실행됩니다. 호스팅 정보는 <a href="https://vercel.com/legal/privacy-notice">Vercel 개인정보 안내</a>에서 확인할 수 있습니다. AI 기능을 실행할 때 영상 URL, 글 요청, 편집 대상 텍스트와 선택 장면은 분석을 위해 Google Gemini API에 전달됩니다. 이 자료의 처리와 보유는 <a href="https://aistudio.google.com/docs/terms">Gemini API 약관</a>에 따릅니다. 회원기록에는 AI 요청 원문이나 생성된 글을 저장하지 않습니다. 앱에 저장한 글은 사용자의 Windows 기기에서 관리됩니다.</dd>
      </div>
      <div>
        <dt>열람·정정·삭제와 동의 철회</dt>
        <dd>회원이나 법정대리인은 운영팀(<SupportLink />)에 개인정보 열람, 정정·삭제, 처리정지나 동의 철회를 요청할 수 있습니다. 가입 이메일과 요청 내용을 알려주시면 본인 여부를 확인한 뒤 처리합니다. 보유 목적이 끝난 전자 기록은 계정과 데이터베이스에서 삭제합니다.</dd>
      </div>
    </dl>
  );
}
