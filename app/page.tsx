import { AccountLink } from "../components/AccountLink";

const steps = [
  {
    title: "영상 주소를 넣습니다",
    body: "프로그램에서 새 글쓰기를 누르고 유튜브 주소를 붙여넣습니다. 일반 영상, 짧은 영상, youtu.be 주소를 확인할 수 있습니다. 주소를 확인하면 제목과 썸네일이 나타납니다.",
  },
  {
    title: "글의 방향을 고릅니다",
    body: "가이드, 핵심 요약, 리뷰/후기 중에서 스타일을 고릅니다. 글 요청은 비워도 됩니다. 단계별로 쓰기, 완성 사진을 맨 위에 두기, 말투처럼 원하는 점을 적어도 됩니다.",
  },
  {
    title: "글이 만들어지는 동안 기다립니다",
    body: "AI가 영상을 처음부터 끝까지 보고 글과 장면 사진을 함께 준비합니다. 다른 화면으로 이동해도 작업은 계속됩니다. 긴 영상은 시간이 더 걸릴 수 있습니다.",
  },
  {
    title: "글을 읽고 고칩니다",
    body: "완성되면 편집 화면이 열립니다. 왼쪽 목차에서 문단으로 이동하고, 가운데에서 제목과 본문, 사진 설명을 직접 고칠 수 있습니다.",
  },
];

export default function HomePage() {
  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="mark">YT</div>
          <div className="brand">유튜브 블로그 메이커</div>
          <nav className="nav">
            <a href="#start">글 만들기</a>
            <a href="#edit">고치기</a>
            <a href="#photo">사진</a>
            <a href="#save">저장</a>
            <a href="#copy">붙여넣기</a>
            <AccountLink />
          </nav>
        </div>
      </header>

      <main className="wrap">
        <section className="hero">
          <p className="eyebrow">사용설명서</p>
          <h1>유튜브 영상을 블로그 글로</h1>
          <p className="lead">
            영상 주소만 넣으면 AI가 영상을 끝까지 보고, 글과 장면 사진을 함께 만들어 줍니다.
            완성된 글은 프로그램을 켠 채로 복사해 블로그에 붙여넣을 수 있습니다.
          </p>
          <p className="note">
            이 주소는 프로그램이 글을 쓸 때 접속하는 서버입니다. 글 편집은 PC에 설치된
            유튜브 블로그 메이커에서 합니다. 구글 계정으로 로그인한 뒤 이용권이 있는 계정만
            프로그램에서 글을 만들 수 있습니다.
          </p>
        </section>

        <section id="start">
          <h2>글 만들기</h2>
          <p className="section-lead">새 글쓰기부터 편집 화면이 열릴 때까지의 순서입니다.</p>
          <div className="steps">
            {steps.map((step, index) => (
              <article className="step" key={step.title}>
                <div className="num">{index + 1}</div>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="edit">
          <h2>글 고치기</h2>
          <p className="section-lead">편집 화면은 왼쪽 목차와 가운데 글로 이루어져 있습니다.</p>
          <div className="cards two">
            <article className="card">
              <h3>목차</h3>
              <p>왼쪽 목차에서 문단을 누르면 해당 위치로 이동합니다. 목차 폭은 경계선을 드래그해 조절합니다.</p>
            </article>
            <article className="card">
              <h3>본문</h3>
              <p>제목, 소제목, 본문, 사진 설명을 그 자리에서 고칩니다. 빈 문단을 추가하거나 문단 순서를 바꾸고 삭제할 수 있습니다.</p>
            </article>
            <article className="card">
              <h3>AI로 다시 쓰기</h3>
              <p>문단의 AI로 다시 쓰기를 누르면 그 장면 부근을 다시 보고 문단을 새로 씁니다. 마음에 들지 않으면 되돌리기로 이전 글로 돌아갑니다.</p>
            </article>
            <article className="card">
              <h3>장면 더 넣기</h3>
              <p>사진을 눌러 오른쪽 화면을 연 뒤, 원하는 장면에서 장면 표시하기를 누릅니다. 확인하면 그 장면으로 새 문단을 만들어 시간 순서에 넣습니다.</p>
            </article>
          </div>
        </section>

        <section id="photo">
          <h2>사진 바꾸기</h2>
          <p className="section-lead">오른쪽 영상 화면은 평소에는 숨겨져 있고, 글의 사진을 눌렀을 때만 나타납니다.</p>
          <div className="cards">
            <article className="card">
              <h3>후보를 추가합니다</h3>
              <p>영상에서 바꿀 화면을 찾은 다음 사진 후보 추가하기를 누릅니다. 이 버튼은 글의 사진을 바로 바꾸지 않고, 아래 후보 목록에만 넣습니다.</p>
            </article>
            <article className="card">
              <h3>후보 중에서 고릅니다</h3>
              <p>오른쪽 아래의 사진 후보를 누르면 그 사진이 글에 들어갑니다. 5초 앞뒤나 원하는 시간을 입력해 다른 장면의 후보를 더 뽑을 수도 있습니다.</p>
            </article>
            <article className="card">
              <h3>선택을 해제합니다</h3>
              <p>사진이 선택된 상태에서 글 본문을 누르면 선택 표시가 사라지고 오른쪽 화면도 닫힙니다.</p>
            </article>
          </div>
        </section>

        <section id="save">
          <h2>저장과 닫기</h2>
          <p className="section-lead">고친 내용은 저장을 누르기 전까지 자동으로 저장되지 않습니다.</p>
          <div className="cards two">
            <article className="card">
              <h3>저장</h3>
              <p>위쪽의 저장을 누르거나 Ctrl+S로 현재 글을 저장합니다. 저장된 글은 내 글 목록에서 다시 열 수 있습니다.</p>
            </article>
            <article className="card">
              <h3>닫기</h3>
              <p>수정한 뒤 닫기를 누르면 저장하고 닫기, 그냥 닫기, 취소 중에서 고릅니다. 그냥 닫기를 고르면 이번 수정은 사라집니다. 수정이 없으면 바로 닫힙니다.</p>
            </article>
          </div>
        </section>

        <section id="copy">
          <h2>블로그에 붙여넣기</h2>
          <p className="section-lead">복사를 누른 뒤 네이버 글쓰기에 붙여넣습니다.</p>
          <div className="card">
            <p>
              복사를 누른 뒤 네이버 글쓰기에 붙여넣습니다. 사진이 함께 불러와지려면 이 프로그램이
              켜져 있어야 합니다.
            </p>
          </div>
        </section>

        <section id="notes">
          <h2>알아두면 좋은 점</h2>
          <div className="card">
            <ul>
              <li>라이브 중인 영상은 방송이 끝난 뒤에 글로 만들어 주세요.</li>
              <li>40분이 넘는 영상은 글을 쓰는 데 시간이 더 걸립니다.</li>
              <li>내 글 목록에서 제목으로 글을 찾고, 필요 없는 글은 삭제할 수 있습니다.</li>
              <li>글을 쓰는 중에 다른 화면으로 가도 작업은 계속되고, 끝나면 알려 줍니다.</li>
            </ul>
          </div>
        </section>

        <section id="account">
          <h2>로그인과 이용권</h2>
          <p className="section-lead">프로그램과 이 사이트가 같은 구글 계정을 사용합니다.</p>
          <div className="cards two">
            <article className="card">
              <h3>구글 로그인</h3>
              <p>사이트와 프로그램 모두 구글 계정으로 로그인합니다. 프로그램에서 로그인 버튼을 누르면 브라우저가 열리고, 로그인이 끝나면 프로그램으로 돌아옵니다.</p>
            </article>
            <article className="card">
              <h3>30일 이용권</h3>
              <p>내 이용권에서 결제하기를 누르면 실제 결제 없이 30일 이용권이 적용됩니다. 이용권이 있는 동안만 프로그램에서 새 글을 만들 수 있습니다.</p>
            </article>
          </div>
        </section>

        <footer className="footer">유튜브 블로그 메이커 사용설명서</footer>
      </main>
    </>
  );
}
