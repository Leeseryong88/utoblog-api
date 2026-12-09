import Image from "next/image";
import Link from "next/link";
import { AccountLink } from "../components/AccountLink";
import { DownloadButton } from "../components/DownloadButton";
import { GuideRedirect } from "./GuideRedirect";
import styles from "./landing.module.css";

const sampleSteps = [
  {
    title: "유튜브 원본 영상",
    image: "/illustrations/sample-video.webp",
    alt: "유튜브 원본 영상에서 달걀 토스트 위에 방울토마토를 올리는 장면을 그린 그림",
    description: "토마토 달걀 토스트를 만드는 영상의 링크를 넣습니다.",
  },
  {
    title: "앱에서 초안 편집",
    image: "/illustrations/sample-editor.webp",
    alt: "영상 장면을 골라 글에 넣는 Windows 앱 편집 화면을 그린 그림",
    description: "AI가 제안한 초안을 다듬고, 순서에 맞는 장면 사진을 고릅니다.",
  },
  {
    title: "네이버 블로그 글",
    image: "/illustrations/sample-article.webp",
    alt: "토스트 장면과 글이 함께 배치된 블로그 게시물 예시를 그린 그림",
    description: "완성된 글을 복사해 네이버 블로그 글쓰기에 붙여넣습니다.",
  },
];

const features = [
  {
    title: "글의 방향을 고르세요",
    description: "따라 하기 쉬운 가이드, 필요한 정보만 담은 핵심 요약, 리뷰·후기 중 영상에 맞는 형식을 고를 수 있어요.",
  },
  {
    title: "영상을 보며 다듬으세요",
    description: "문단을 직접 고치거나 AI로 다시 쓸 수 있어요. 영상에서 원하는 순간을 골라 사진을 바꾸거나 새 문단도 추가할 수 있어요.",
  },
  {
    title: "글과 사진을 함께 옮기세요",
    description: "앱에서 복사한 글과 사진을 네이버 블로그 글쓰기 화면에 붙여넣고, 확인한 뒤 직접 발행하세요.",
  },
];

const faqs = [
  {
    question: "어떤 유튜브 링크를 쓸 수 있나요?",
    answer: "일반 동영상, Shorts, youtu.be 공유 링크를 사용할 수 있어요. 라이브 방송은 끝난 뒤 시도해 주세요.",
  },
  {
    question: "어떤 환경에서 사용할 수 있나요?",
    answer: "글 생성과 편집은 Windows 데스크톱 앱에서 할 수 있어요. 남은 크레딧 확인과 크레딧 신청은 이 사이트에서 할 수 있습니다.",
  },
  {
    question: "남은 크레딧은 어디에서 확인하나요?",
    answer: <>신청에 사용한 Google 계정으로 로그인한 뒤 <Link href="/account">내 이용 상태</Link>에서 확인하세요. 영상 길이별 소모량은 <Link href="/guide#credits">사용 가이드</Link>에 있습니다.</>,
  },
];

export default function HomePage() {
  return (
    <main className={styles.landing} id="main-content" tabIndex={-1}>
      <GuideRedirect />
      <section className={styles.hero} aria-labelledby="home-title">
        <div className={`wrap ${styles.heroInner}`}>
          <div className={styles.heroContent}>
            <p className={styles.platform}>
              <span className={styles.platformIcon} aria-hidden="true" />
              Windows 데스크톱 앱
            </p>
            <h1 id="home-title">유튜브 영상 한 편,<br /><span>블로그 글 한 편.</span></h1>
            <p className={styles.heroLead}>
              유튜브 링크를 넣으면 AI가 글 초안과 장면 사진을 준비합니다.
              앱에서 다듬고 네이버 블로그에 붙여넣으세요.
            </p>
            <div className={styles.actions}>
              <AccountLink className="button button-accent" signedOutLabel="크레딧 신청하기" />
              <a className="button button-paper" href="#sample">샘플 글 보기 <span aria-hidden="true">↓</span></a>
            </div>
          </div>
          <Image
            className={styles.heroImage}
            src="/illustrations/product-hero.webp"
            alt="영상 속 토스트 장면을 블로그 글로 옮기는 앱 사용 모습을 그린 일러스트"
            width={1440}
            height={1080}
            sizes="(max-width: 740px) calc(100vw - 32px), (max-width: 1204px) 52vw, 589px"
            preload
          />
        </div>
      </section>

      <section className={styles.sample} id="sample" aria-labelledby="sample-title">
        <div className="wrap">
          <div className={styles.sectionIntro}>
            <h2 id="sample-title">영상 한 편이 글이 되기까지</h2>
            <p>토마토 달걀 토스트를 만드는 영상으로 살펴보세요.<br />아래 화면과 글은 사용 흐름을 보여주는 예시입니다.</p>
          </div>
          <ol className={styles.sampleGrid}>
            {sampleSteps.map(({ title, image, alt, description }, index) => (
              <li className={styles.sampleCard} key={title}>
                <Image
                  src={image}
                  alt={alt}
                  width={960}
                  height={640}
                  sizes="(max-width: 740px) calc(100vw - 32px), (max-width: 1204px) 30vw, 366px"
                />
                <div className={styles.sampleCopy}>
                  <h3><span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>{title}</h3>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ol>
          <details className={styles.sampleArticle}>
            <summary>토마토 달걀 토스트 예시 글 보기</summary>
            <article>
              <h3>토마토 달걀 토스트, 부드러운 달걀을 얹는 아침 한 끼</h3>
              <p>바삭하게 구운 식빵 위에 부드러운 스크램블드에그와 방울토마토를 올렸어요. 바질을 곁들이면 달걀의 고소한 맛에 산뜻한 향이 더해집니다.</p>
              <h4>식빵을 굽고 달걀 익히기</h4>
              <p>식빵은 양면이 노릇해질 때까지 굽습니다. 달걀은 약한 불에서 가장자리부터 천천히 저어 부드럽게 익혀 주세요.</p>
              <h4>방울토마토와 바질로 마무리하기</h4>
              <p>구운 식빵에 달걀을 얹고, 반으로 가른 방울토마토와 바질을 올립니다. 빵이 바삭할 때 바로 먹으면 더 맛있어요.</p>
            </article>
          </details>
        </div>
      </section>

      <section className={styles.features} id="features" aria-labelledby="features-title">
        <div className="wrap">
          <h2 id="features-title">초안부터 발행 전까지, 내 글답게</h2>
          <div className={styles.featureGrid}>
            {features.map(({ title, description }) => (
              <div className={styles.feature} key={title}>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={`wrap ${styles.start}`} id="account" aria-labelledby="start-title">
        <div className={styles.startContent}>
          <h2 id="start-title">첫 블로그 글을 만들어 보세요</h2>
          <p>Windows 설치 파일은 회원으로 로그인하면 받을 수 있습니다. 크레딧이 있으면 앱에서 글을 만들 수 있어요.</p>
          <div className={styles.actions}>
            <AccountLink className="button button-accent" signedOutLabel="크레딧 신청하기" />
            <DownloadButton
              className="button button-outline-light"
              tone="light"
              label="Windows 앱 다운로드"
              loggedOutLabel="Windows 앱 다운로드"
              loadingLabel="Windows 앱 다운로드"
            />
          </div>
        </div>
        <ol className={styles.startSteps}>
          <li><strong>가입 또는 로그인</strong><span>Google 계정으로 시작하세요.</span></li>
          <li><strong>크레딧 신청</strong><span>내 이용 상태에서 필요한 크레딧을 신청하세요.</span></li>
          <li><strong>지급 후 앱 사용</strong><span>Windows 앱에서 같은 Google 계정으로 로그인하세요.</span></li>
        </ol>
      </section>

      <section className={`wrap ${styles.faq}`} id="faq" aria-labelledby="faq-title">
        <div>
          <h2 id="faq-title">자주 묻는 질문</h2>
          <Link className={styles.guideLink} href="/guide">사용 가이드 보기 <span aria-hidden="true">↗</span></Link>
        </div>
        <div className={styles.questions}>
          {faqs.map(({ question, answer }) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
