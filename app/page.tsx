import { AccountLink } from "../components/AccountLink";
import { DownloadButton } from "../components/DownloadButton";

const topics = [
  ["account", "계정 연결과 이용 신청"],
  ["start", "첫 글 만들기"],
  ["edit", "제목과 본문 편집"],
  ["photo", "사진 교체와 장면 추가"],
  ["save", "글 저장 및 다시 열기"],
  ["copy", "네이버 블로그에 붙여넣기"],
  ["faq", "자주 묻는 질문"],
];

export default function HomePage() {
  return (
    <main className="wrap" id="main-content" tabIndex={-1}>
      <section className="landing-hero" aria-labelledby="home-title">
        <div className="hero-content">
          <p className="platform">Windows 데스크톱 앱</p>
          <h1 id="home-title">유튜브 영상 한 편,<br />블로그 글 한 편.</h1>
          <p className="hero-lead">영상 주소를 넣으면 AI가 글 초안과 장면 사진을 준비합니다. 앱에서 다듬은 글을 네이버 블로그에 붙여넣으세요.</p>
          <div className="actions">
            <DownloadButton className="button button-light" loggedOutClassName="button button-light" tone="light" />
            <a className="button button-outline-light" href="#account">처음 시작하기 <span aria-hidden="true">↓</span></a>
            <AccountLink className="button button-outline-light" />
          </div>
        </div>
        <div className="hero-preview" aria-hidden="true">
          <div className="preview-source">
            <span className="preview-play"><span /></span>
            <span>유튜브 영상 주소</span>
            <span className="preview-source-action">확인</span>
          </div>
          <div className="preview-arrow">↓</div>
          <div className="preview-editor">
            <div className="preview-toolbar"><span /><span /><span /></div>
            <div className="preview-page">
              <div className="preview-writing">
                <span>블로그 초안</span><i /><i /><i />
              </div>
              <div className="preview-image">
                <span /><span /><span />
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="guide-layout">
        <aside className="guide-sidebar">
          <nav aria-labelledby="contents-title">
            <h2 id="contents-title">사용 안내</h2>
            <ul>
              {topics.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}
            </ul>
          </nav>
        </aside>

        <div className="guide-content">
          <section className="guide-section" id="account">
            <h2>시작하기 전에</h2>
            <p className="section-lead">첫 화면에서 Windows 설치 파일을 받으세요. 로그인한 회원만 받을 수 있습니다. 설치한 뒤 아래 순서대로 계정을 연결하세요.</p>
            <ol className="setup-steps">
              <li>
                <h3>Google 계정으로 시작</h3>
                <p>앱에서 <strong>구글로 로그인</strong>을 눌러 브라우저를 여세요. 처음 사용하면 Google 로그인과 함께 계정이 만들어집니다.</p>
              </li>
              <li>
                <h3>이용 신청하기</h3>
                <p>이 사이트의 <strong>내 이용 상태</strong>에서 <strong>이용 신청하기</strong>를 누르세요. 관리자가 승인하면 정해진 기간 동안 앱을 사용할 수 있습니다.</p>
              </li>
              <li>
                <h3>앱으로 돌아가기</h3>
                <p>사이트와 앱에서 같은 Google 계정을 사용하세요. 승인 후에도 안내 화면이 남아 있으면 <strong>다시 확인</strong>을 누르세요.</p>
              </li>
            </ol>
          </section>

          <section className="guide-section" id="start">
            <h2>첫 글 만들기</h2>
            <ol className="instruction-list">
              <li><strong>영상 확인.</strong> 앱에서 <strong>새 글쓰기</strong>를 누르고 유튜브 영상 주소를 붙여넣은 뒤 <strong>확인</strong>을 누르세요. 썸네일과 제목으로 원하는 영상인지 확인하세요.</li>
              <li><strong>글 방향 선택.</strong> 따라 하기 쉬운 글은 <strong>가이드</strong>, 필요한 정보만 담으려면 <strong>핵심 요약</strong>, 후기 말투는 <strong>리뷰/후기</strong>를 선택하세요. 원하는 문체나 구성이 있으면 <strong>글 요청</strong>에 적으세요.</li>
              <li><strong>초안 만들기.</strong> <strong>글 쓰기 시작</strong>을 누르세요. 긴 영상은 시간이 더 걸립니다. 앱 안에서 <strong>내 글</strong> 화면으로 이동해도 생성은 계속됩니다.</li>
            </ol>
          </section>

          <section className="guide-section" id="edit">
            <h2>제목과 본문 편집</h2>
            <ul className="instruction-list">
              <li>왼쪽 <strong>목차</strong>에서 문단으로 이동하고 제목, 소제목, 본문, 사진 설명을 직접 수정하세요. 문단을 추가하거나 순서를 바꿀 수도 있습니다.</li>
              <li>특정 문단을 새로 쓰려면 <strong>AI로 다시 쓰기</strong>를 누르세요. 원하는 방향을 적을 수 있으며, 이전 글로 돌아가려면 <strong>되돌리기</strong>를 누르세요.</li>
            </ul>
          </section>

          <section className="guide-section" id="photo">
            <h2>사진 교체와 장면 추가</h2>
            <p className="section-lead">본문의 사진을 누르면 오른쪽에 영상과 사진 후보가 열립니다.</p>
            <ul className="instruction-list">
              <li><strong>사진 교체.</strong> 영상에서 원하는 화면을 찾고 <strong>사진 후보 추가하기</strong>를 누르세요. 아래 후보를 선택하면 글의 사진이 바뀝니다.</li>
              <li><strong>새 문단 추가.</strong> 영상에서 넣고 싶은 장면을 찾고 <strong>장면 표시하기</strong>, <strong>확인 (AI 글 생성)</strong> 순서로 누르세요. 새 문단은 영상 시간 순서에 맞춰 들어갑니다.</li>
            </ul>
          </section>

          <section className="guide-section" id="save">
            <h2>글 저장 및 다시 열기</h2>
            <p>처음 만든 글은 <strong>내 글</strong>에 저장됩니다. 편집한 내용은 상단의 <strong>저장</strong>이나 <kbd>Ctrl</kbd> + <kbd>S</kbd>로 저장하세요. <strong>내 글</strong>에서 제목으로 검색해 이어서 편집할 수 있습니다.</p>
            <p className="tip">수정한 글을 닫을 때는 <strong>저장하고 닫기</strong>를 선택하세요. <strong>그냥 닫기</strong>를 누르면 마지막 저장 이후의 수정이 사라집니다.</p>
          </section>

          <section className="guide-section" id="copy">
            <h2>네이버 블로그에 붙여넣기</h2>
            <ol className="instruction-list">
              <li>편집 화면 상단의 <strong>복사</strong>를 누르세요.</li>
              <li>네이버 블로그 글쓰기 화면을 열고 <kbd>Ctrl</kbd> + <kbd>V</kbd>로 붙여넣으세요.</li>
              <li>사진이 모두 표시될 때까지 Windows 앱을 켜 두세요.</li>
            </ol>
          </section>

          <section className="guide-section" id="faq">
            <h2>자주 묻는 질문</h2>
            <div className="faq-list" id="notes">
              <details>
                <summary>처음인데 회원가입은 어디서 하나요?</summary>
                <p><strong>로그인 / 가입</strong>에서 Google 계정을 선택하면 첫 로그인과 함께 가입됩니다. 다음에도 같은 계정으로 로그인하면 신청 상태와 이용 기간을 확인할 수 있습니다.</p>
              </details>
              <details>
                <summary>승인됐는데 앱에서 글이 안 만들어져요.</summary>
                <p>앱에 표시된 이메일이 사이트의 <strong>내 이용 상태</strong>에 표시된 이메일과 같은지 확인하세요. 계정이 같다면 앱에서 <strong>다시 확인</strong>을 누르세요. 다른 계정이면 앱에서 로그아웃한 뒤 승인된 계정으로 로그인하세요.</p>
              </details>
              <details>
                <summary>어떤 유튜브 주소를 사용할 수 있나요?</summary>
                <p>일반 동영상, Shorts, youtu.be 공유 주소를 사용할 수 있습니다. 라이브 방송은 끝난 뒤 시도하세요.</p>
              </details>
              <details>
                <summary>붙여넣었는데 사진이 보이지 않아요.</summary>
                <p>Windows 앱을 다시 열고, 글 편집 화면에서 <strong>복사</strong>를 누른 다음 네이버 블로그 글쓰기에 다시 붙여넣으세요. 사진이 보일 때까지 앱을 켜 두세요.</p>
              </details>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
