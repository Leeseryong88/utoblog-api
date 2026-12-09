import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "사용 가이드 | 유튜브 블로그 메이커",
};

const topics = [
  ["account", "계정 연결과 크레딧 신청"],
  ["credits", "소모 크레딧"],
  ["start", "첫 글 만들기"],
  ["edit", "제목과 본문 편집"],
  ["photo", "사진 교체와 장면 추가"],
  ["save", "글 저장 및 다시 열기"],
  ["copy", "네이버 블로그에 붙여넣기"],
  ["faq", "자주 묻는 질문"],
];

export default function GuidePage() {
  return (
    <main className="wrap" id="main-content" tabIndex={-1}>
      <header className="guide-intro">
        <h1>사용 가이드</h1>
        <p className="section-lead">앱 설치부터 첫 글 편집과 네이버 블로그에 붙여넣기까지 안내합니다.</p>
      </header>

      <div className="guide-layout">
        <aside className="guide-sidebar">
          <nav aria-labelledby="contents-title">
            <h2 id="contents-title">가이드 목차</h2>
            <ul>
              {topics.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}
            </ul>
          </nav>
        </aside>

        <div className="guide-content">
          <section className="guide-section" id="account">
            <h2>시작하기 전에</h2>
            <p className="section-lead">Windows 앱에서 글을 만들려면 Google 계정으로 로그인하고 크레딧을 신청하세요.</p>
            <ol className="setup-steps">
              <li>
                <h3>가입 또는 로그인</h3>
                <p>처음이라면 <Link href="/signup">회원가입</Link>에서 표시 이름과 필수 항목을 확인하고 Google 계정으로 가입하세요. 기존 회원은 <Link href="/login">로그인</Link>하세요.</p>
              </li>
              <li>
                <h3>크레딧 신청하기</h3>
                <p><Link href="/account">내 이용 상태</Link>에서 필요한 크레딧을 입력하고 <strong>크레딧 신청하기</strong>를 누르세요. 관리자가 지급하면 영상 길이에 따라 크레딧이 차감됩니다. 구간은 <a href="#credits">소모 크레딧</a>에서 확인하세요.</p>
              </li>
              <li>
                <h3>Windows 앱에 계정 연결</h3>
                <p><Link href="/#account">Windows 앱</Link>을 설치하고 같은 Google 계정으로 로그인하세요. 크레딧을 받은 뒤에도 안내가 남아 있으면 <strong>다시 확인</strong>을 누르세요.</p>
              </li>
            </ol>
          </section>

          <section className="guide-section" id="credits">
            <h2>소모 크레딧</h2>
            <p className="section-lead">새 글이 완성되면 영상 길이에 따라 아래 크레딧이 빠집니다. 글을 만들다 실패하면 차감되지 않습니다.</p>
            <table className="credit-table">
              <caption>영상 길이별 소모 크레딧</caption>
              <thead>
                <tr>
                  <th scope="col">영상 길이</th>
                  <th scope="col">소모 크레딧</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">2분 미만</th>
                  <td>20</td>
                </tr>
                <tr>
                  <th scope="row">2분 이상 5분 미만</th>
                  <td>30</td>
                </tr>
                <tr>
                  <th scope="row">5분 이상 10분 미만</th>
                  <td>50</td>
                </tr>
                <tr>
                  <th scope="row">10분 이상 20분 미만</th>
                  <td>70</td>
                </tr>
                <tr>
                  <th scope="row">20분 이상 40분 미만</th>
                  <td>100</td>
                </tr>
                <tr>
                  <th scope="row">40분 이상</th>
                  <td>150</td>
                </tr>
              </tbody>
            </table>
            <ul className="instruction-list">
              <li>남은 크레딧은 <Link href="/account">내 이용 상태</Link>에서 확인하고, 부족하면 같은 화면에서 신청하세요.</li>
              <li>이미 만든 글의 문단을 다시 쓰거나 사진을 바꾸는 데는 크레딧이 들지 않습니다.</li>
              <li>글 전체를 다시 쓰면 그 영상 길이의 크레딧이 한 번 더 빠집니다.</li>
            </ul>
          </section>

          <section className="guide-section" id="start">
            <h2>첫 글 만들기</h2>
            <ol className="instruction-list">
              <li><strong>영상 확인.</strong> 앱에서 <strong>새 글쓰기</strong>를 누르고 유튜브 영상 주소를 붙여넣은 뒤 <strong>확인</strong>을 누르세요. 썸네일과 제목으로 원하는 영상인지 확인하세요.</li>
              <li><strong>글 방향 선택.</strong> 따라 하기 쉬운 글은 <strong>가이드</strong>, 필요한 정보만 담으려면 <strong>핵심 요약</strong>, 후기 말투는 <strong>리뷰/후기</strong>를 선택하세요. 원하는 문체나 구성이 있으면 <strong>글 요청</strong>에 적으세요.</li>
              <li><strong>초안 만들기.</strong> <strong>글 쓰기 시작</strong>을 누르세요. 버튼에 이 영상에서 빠질 크레딧이 표시됩니다. 긴 영상은 시간이 더 걸립니다. 앱 안에서 <strong>내 글</strong> 화면으로 이동해도 생성은 계속됩니다.</li>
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
                <p><Link href="/signup">회원가입</Link>에서 가입을 시작하세요. 이후에는 같은 Google 계정으로 로그인하면 남은 크레딧과 신청 상태를 확인할 수 있습니다.</p>
              </details>
              <details>
                <summary>크레딧이 있는데 앱에서 글이 안 만들어져요.</summary>
                <p>앱에 표시된 이메일이 사이트의 <strong>내 이용 상태</strong>에 표시된 이메일과 같은지 확인하세요. 계정이 같다면 앱에서 <strong>다시 확인</strong>을 누르세요. 남은 크레딧이 그 영상 길이보다 적으면 <a href="#credits">소모 크레딧</a>을 보고 더 신청하세요.</p>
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
