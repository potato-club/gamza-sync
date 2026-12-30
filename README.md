<div align="center">
  <img src="extension/popup/logo.png" width="120" alt="감자 기술 블로그 로고" />
  <h1>gamza-sync</h1>
  <p><b>velog에 글을 발행하면 감자 기술 블로그에도 등록해 주는 Chrome 확장</b></p>
  <p>
    <img src="https://img.shields.io/badge/Chrome_Extension-Manifest_V3-4285F4?logo=googlechrome&logoColor=white" alt="Chrome Extension Manifest V3" />
    <img src="https://img.shields.io/badge/JavaScript-ES_Modules-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript ES Modules" />
    <img src="https://img.shields.io/badge/dependencies-0-22a55b" alt="의존성 0개" />
  </p>
  <img src="docs/images/popup/sent.png" width="320" alt="모두 등록했습니다라는 제목과 최근 보낸 글이 나오는 팝업" />
</div>

## 왜 만들었나

코딩 동아리 감자의 [감자 기술 블로그](https://blog.gamza.xyz)와 velog에 같은 글을 올리려면 제목, 본문, 태그를 옮겨 적고 이미지도 하나씩 다시 올려야 했습니다. 평소처럼 velog에 발행하기만 하면 나머지는 확장이 처리하도록 만들었습니다.

## 하는 일

- velog에서 새 글을 **공개로 발행하는 순간** 감자 기술 블로그에 등록합니다.
- velog 이미지를 감자 기술 블로그 저장소로 옮깁니다. 첫 이미지는 썸네일이 됩니다.
- 3MB 이상인 이미지는 가로세로 크기를 유지한 채 JPEG로 줄입니다. (GIF 제외)
- 글 맨 위에 velog 원문 링크를 넣습니다.
- 임시저장 글과 비공개 글은 보내지 않습니다.
- 실패하면 글을 보관했다가 다시 보낼 수 있습니다.

## 상황별 화면

| 처음 실행 | 로그인 전 | 로그인이 풀린 채 발행 | 보내는 중 |
|:---:|:---:|:---:|:---:|
| <img src="docs/images/popup/consent.png" width="200" alt="읽는 정보와 보내는 곳을 알리는 안내와 동의하고 시작하기 버튼" /> | <img src="docs/images/popup/logged-out.png" width="200" alt="로그인이 필요합니다라는 제목과 로그인 버튼" /> | <img src="docs/images/popup/login-required.png" width="200" alt="로그인이 필요합니다라는 제목, 로그인 버튼, 보관한 글과 보내지 못한 이유" /> | <img src="docs/images/popup/sending.png" width="200" alt="글을 보내는 중입니다라는 제목과 비활성화된 버튼" /> |
| 동의하기 전에는 글을 읽지 않습니다 | 로그인 버튼을 보여 줍니다 | 글을 보관하고 이유를 알립니다 | 두 번 보내지 못하게 막습니다 |

| 등록 완료 | 서버 오류 | 여러 글이 실패 | 로그인 확인 실패 |
|:---:|:---:|:---:|:---:|
| <img src="docs/images/popup/sent.png" width="200" alt="모두 등록했습니다라는 제목과 최근 보낸 글 목록" /> | <img src="docs/images/popup/unknown.png" width="200" alt="글 1개를 보내지 못했습니다라는 제목, 서버 오류, 다시 보내기 버튼" /> | <img src="docs/images/popup/many.png" width="200" alt="글 2개를 보내지 못했습니다라는 제목과 글마다 있는 다시 보내기 버튼" /> | <img src="docs/images/popup/check-failed.png" width="200" alt="로그인을 확인하지 못했습니다라는 제목과 주황 점" /> |
| 등록된 글로 바로 이동합니다 | 이미 등록됐는지 확인한 뒤 다시 보냅니다 | 글마다 이유를 보고 다시 보냅니다 | 로그아웃으로 단정하지 않습니다 |

<sub>확장을 Chrome에 설치하고 테스트용 서버로 각 상황을 만들어 찍은 화면입니다.</sub>

## 동작 구조

```mermaid
flowchart LR
  subgraph page["velog 페이지"]
    A["intercept.js<br/>발행 요청 읽기"] --> B["bridge.js<br/>확장으로 전달"]
  end
  subgraph worker["백그라운드"]
    C["sync.js<br/>보낼 글 판단, 보관, 재시도"] --> D["send-post.js<br/>로그인 확인, 등록"]
    D --> E["move-images.js<br/>이미지 옮기기"]
  end
  B --> C
  D --> F[("감자 기술 블로그 API")]
  E --> F
```

페이지의 요청은 페이지 안에서 도는 스크립트만 읽을 수 있고, 로그인 쿠키를 쓰는 API 호출은 확장의 백그라운드가 맡아야 합니다. 그래서 **읽기, 전달, 등록**을 서로 다른 환경으로 나눴습니다.

## 고민하고 해결한 것

### 1. 첫 발행과 수정이 같은 요청으로 온다

velog는 쓰는 도중 글을 자동으로 임시저장합니다. 그래서 첫 발행도 새 글 작성(`writePost`)이 아니라 수정(`editPost`)으로 오는 경우가 많습니다. 최근 글 6개도 모두 발행일이 만든 시각보다 15분~14시간 늦었습니다. `writePost`만 읽으면 대부분의 글을 놓치고, `editPost`까지 모두 보내면 수정할 때마다 글이 중복됩니다.

**해결**: 임시저장한 글의 ID를 확장이 기억해 두고, 그 글이 처음 공개될 때만 보냅니다. velog에서 발행일을 조회하는 방법도 있었지만, 판단이 틀렸을 때 글을 놓치는 쪽이 중복 글이 공개되는 쪽보다 되돌리기 쉬워서 고르지 않았습니다.

### 2. 응답을 못 받으면 등록됐는지 알 수 없다

글 등록은 같은 요청을 두 번 보내면 글도 두 개가 됩니다. 서버가 글을 저장한 뒤 다른 작업에서 실패해 500을 돌려줄 수도 있습니다.

**해결**: 실패를 넷으로 나눴습니다.

| 종류 | 뜻 | 다시 보낼 때 |
|---|---|---|
| `LOGIN_REQUIRED` | 로그인이 풀림 | 로그인한 뒤 바로 보냄 |
| `GITHUB_LOGIN_REQUIRED` | 서버에 보관된 GitHub 토큰이 없거나 무효 | 로그인 탭을 열고, 로그인이 끝나면 바로 보냄 |
| `FAILED` | 등록되지 않음 | 바로 보냄 |
| `UNKNOWN` | **등록됐는지 모름** | 내 글에서 원문 주소가 같은 글을 먼저 찾고, 없을 때만 보냄 |

보내기 **전에** 글을 저장하고 `UNKNOWN`으로 표시해 두기 때문에, 도중에 브라우저가 꺼져도 글을 잃거나 중복해서 등록하지 않습니다.

### 3. 서버는 이미지를 3MB까지만 받는다

실제 글의 이미지를 조사해 보니 3MB를 넘은 것은 색 변화가 많은 썸네일이었습니다. 이런 이미지는 무손실인 PNG보다 JPEG가 유리합니다.

| 2720×1530 이미지 | 용량 |
|---|---|
| 원본 PNG | 4.52MB |
| **JPEG 품질 90%** | **0.44MB** |

**해결**: 3MB 이상일 때만 JPEG로 바꿉니다. 품질 90%로 시도하고, 그래도 크면 원본에서 70%로 한 번 더 만듭니다. 작은 이미지는 화질을 지키려고 원본 그대로 올립니다.

### 4. 비밀키 없이 로그인을 유지한다

서버에 전용 API와 비밀키를 만드는 대신, 브라우저에 이미 있는 감자 기술 블로그 로그인을 씁니다. 확장은 비밀번호나 토큰을 따로 저장하지 않고, 서버도 고칠 필요가 없었습니다.

선택지를 비교한 과정과 바뀐 결정은 [결정 기록](docs/decisions.md)에 모두 남겼습니다.

## 개발 방식

- **TDD**: 정상, 실패, 경계값 조건을 먼저 정하고 실패하는 테스트를 쓴 뒤 구현했습니다. 테스트 코드(675줄)가 구현 코드(555줄)보다 많습니다.
- **테스트 78개**: 외부 라이브러리 없이 Node.js에 들어 있는 `node:test`로 돌립니다.
- **연결 확인**: 실제 Chrome에 확장을 설치해 발행부터 등록까지 테스트용 서버로 확인하고, 실제 velog 글로도 한 번 확인했습니다.
- **AI 도구 활용**: 요구사항, 테스트 조건, 설계 결정은 직접 정하고 코드는 AI 코딩 도구와 함께 작성했습니다.
- **코드 정렬**: Prettier로 맞추고, 푸시할 때마다 GitHub Actions가 정렬과 테스트를 확인합니다.

```bash
npm install
npm run format   # 코드 정렬
npm run check    # 정렬 확인과 테스트
```

```
extension/     Chrome에 설치하는 폴더
  content/     velog 페이지에서 발행한 글 읽기
  background/  보낼 글 판단, 보관, 이미지 옮기기
  popup/       팝업 화면
  shared/      백그라운드와 팝업이 함께 쓰는 함수
tests/         테스트
docs/          결정 기록
store/         웹 스토어 등록 자료
```

## 설치

아직 Chrome 웹 스토어에 올리지 않아 직접 설치해야 합니다.

1. 이 저장소를 내려받습니다. (**Code → Download ZIP** 후 압축 풀기)
2. Chrome에서 `chrome://extensions`를 열고 **개발자 모드**를 켭니다.
3. **압축해제된 확장 프로그램을 로드합니다**를 눌러 `extension` 폴더를 고릅니다.
4. 확장 아이콘을 눌러 안내를 읽고 동의한 뒤, 감자 기술 블로그에 로그인합니다.
5. 열려 있던 velog 탭을 새로고침하고 글을 발행합니다.

## 개인정보

동의하기 전에는 글을 읽거나 보내지 않습니다. 읽고 저장하고 보내는 정보는 [개인정보 처리방침](PRIVACY.md)에 정리했습니다.

## 알려진 한계와 다음 할 일

- 발행한 뒤 velog에서 고친 내용은 아직 반영하지 않습니다. **다음에 만들 기능입니다.**
- 확장을 설치한 브라우저에서 발행한 글만 등록합니다. 동의하기 전에 쓰던 임시저장 글은 등록되지 않을 수 있습니다.
- 본문이 한글 약 2만 자를 넘으면 감자 기술 블로그의 저장 한도 때문에 등록되지 않습니다.
- velog가 발행 요청의 형식을 바꾸면 확장도 고쳐야 합니다.
- 감자 기술 블로그에서 함께 고칠 것은 [후속 작업](docs/gamza-tech-blog-todo.md)에 정리했습니다.
