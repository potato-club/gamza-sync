# gamza-tech-blog에서 고칠 것

gamza-sync를 만들며 찾은, `gamza-tech-blog` 저장소에서 할 일이다. 각 항목은 이슈 본문으로 옮길 수 있게 적었다. 이슈로 등록하면 제목 옆에 번호를 적는다.

- **[사용자]** 사용자가 정한 것
- **[발견]** 개발 중 AI가 찾은 것. 할지는 아직 정하지 않았다

| 번호 | 할 일 | 출처 | 먼저 필요한 것 |
|---|---|---|---|
| 1 | 글에 velog 원본 주소 저장 | [발견] 2, 3번의 전제 | - |
| 2 | velog 글 삭제 때 안내 문구 | [사용자] | 1 |
| 3 | velog 글의 수정 막기 | [사용자] | 1 |
| 4 | API로 등록·수정한 글의 웹 캐시 갱신 | [발견] | - |
| 5 | WebP 이미지 형식 지원 | [발견] | - |
| 6 | 서버에서 제목 길이와 태그 개수 검사 | [발견] | - |
| 7 | 글 등록 때 원래 발행일 받기 | [발견] 예전 글을 옮길 때만 필요 | - |
| 8 | 목록 미리보기에서 velog 출처 숨기기 | [사용자] | - |
| 9 | 미리보기 100자를 마크다운 기호 없이 세기 | [발견] | - |

## 1. feat: 글에 velog 원본 주소를 저장한다

- 현재: 글이 velog에서 왔는지 구분할 값이 없음
- 할 일
  - `posts`에 원본 주소 컬럼 추가(비어 있을 수 있음, unique)
  - 글 작성·수정 요청과 상세 응답에 원본 주소 추가
- 참고: unique이면 같은 velog 글이 두 번 등록되는 것도 서버가 막을 수 있음
- 위치: `apps/server/prisma/schema.prisma`, `apps/server/src/modules/post/dto/`, `post-write.repository.ts`

## 2. feat: velog 글을 삭제할 때 원본은 남는다고 알린다

- 현재: 모든 글에 "정말로 이 게시글을 삭제하시겠습니까?"만 표시
- 할 일: 원본이 velog인 글이면 확인 창에 "velog에 있는 원본 글은 삭제되지 않습니다." 추가
- 동작: 감자 블로그에서만 삭제. velog 글은 건드리지 않음
- 위치: `apps/web/src/features/posts/components/PostActionsDropdown.tsx`

## 3. feat: velog 글은 감자 블로그에서 수정할 수 없게 한다

- 현재: 감자 블로그에서 고친 내용이 다음 velog 수정 때 덮어써질 수 있음
- 할 일
  - 원본이 velog인 글이면 수정 버튼 대신 velog로 가는 링크 표시
  - 화면의 수정은 막고 gamza-sync의 수정은 허용할 방법 결정 필요(둘 다 같은 수정 API와 같은 로그인을 씀)
- 위치: `PostActionsDropdown.tsx`, `apps/web/src/app/(content)/posts/[id]/edit/page.tsx`, `post-write.service.ts`

## 4. fix: API로 등록·수정한 글이 웹에 늦게 보인다

- 현재: 캐시 갱신을 웹 화면이 맡아서, API를 직접 부르면 갱신되지 않음
- 영향(코드의 캐시 시간 기준, 실제로 재지 않음): 홈 목록 약 5분, 수정한 글의 상세 화면 최대 24시간
- 할 일: API로 쓴 뒤에도 웹 캐시를 갱신할 방법 추가
- 후보
  - 목록의 프론트 캐시만 빼기: 가장 단순하고 새 글이 바로 보임. 대신 방문마다 서버를 부르고, 서버가 멈추면 홈도 영향을 받음
  - 서버가 글을 쓴 뒤 프론트에 갱신을 요청하기: 속도와 장애 대비를 유지. 비밀키로 보호하는 프론트 경로와 서버의 호출 코드 필요
- 위치: `apps/web/src/features/posts/utils/cacheInvalidation.ts`, `apps/web/src/app/page.tsx`, `apps/web/src/app/(content)/posts/[id]/page.tsx`

## 5. feat: WebP 이미지를 올바른 형식으로 저장한다

- 현재: 확장자로 형식을 정하는데 `webp`가 없어 `application/octet-stream`으로 저장
- 할 일: `webp`를 `image/webp`로 저장
- 효과: gamza-sync가 큰 이미지를 JPEG보다 작은 WebP로 바꿀 수 있음(측정한 1장 기준 0.44MB → 0.19MB)
- 위치: `apps/server/src/infra/storage/image-key.ts`의 `determineContentType`

## 6. fix: 서버가 제목 길이와 태그 개수를 검사하지 않는다

- 현재: 제목 1~100자, 태그 최대 2개 제한이 웹 화면에만 있음
- 할 일: 서버에서도 검사할지 결정(옛 API 동작을 그대로 옮긴 부분이라 계약 변경에 해당)
- 위치: `apps/server/src/modules/post/dto/post-request.dto.ts`

## 7. feat: 글을 등록할 때 원래 발행일을 받는다

- 현재: 등록일이 항상 서버의 현재 시각
- 할 일: 글 작성 요청에서 발행일을 선택으로 받아 등록일로 저장
- 필요한 때: 예전 velog 글을 한꺼번에 옮길 때. 새 글만 옮기는 동안에는 필요 없음
- 결정 필요: 아무 날짜나 넣을 수 있게 되므로 허용할 사용자와 범위
- 위치: `apps/server/src/modules/post/dto/post-request.dto.ts`, `post-write.repository.ts`의 `createPost`

## 8. fix: 글 목록 미리보기에 velog 출처 문구가 보인다

- 현재: gamza-sync로 등록한 글은 홈 목록의 미리보기가 "원문: [velog에서 보기]"로 시작함(2026-12-29 실제 글로 확인). 그 뒤 출처에 글 제목을 넣어 "원문: [[velog] 글 제목][velog에서 보기]"처럼 더 길게 보임
- 원인: 서버가 본문 앞 100자를 미리보기로 자르는데, gamza-sync가 본문 맨 위에 출처를 넣음. 맨 아래의 링크 주소는 긴 글이면 서버에서 잘려 나가고 짧은 글이면 웹의 `markdownToText`가 지워서, 링크가 되지 못하고 대괄호까지 그대로 보임
- 할 일: 미리보기에서만 출처를 빼기. 글 상세 화면의 출처는 그대로 둠
- 방법
  - **[확정] 2026-12-29, 사용자**: 서버가 이미지 문법을 지우는 곳에서 출처도 함께 지움. 순서는 출처 → 이미지 → 앞뒤 공백 → 100자로 자르기. 이미 등록된 글에도 적용되고, 같은 함수를 쓰는 좋아요 목록도 함께 고쳐짐
  - 고르지 않은 안: 1번(원본 주소 저장)을 한 뒤 출처를 본문에 넣지 않고 상세 화면이 따로 표시. 가장 깔끔하지만 gamza-sync도 고쳐야 하고(중복 확인이 본문의 출처를 씀), 이미 등록된 글은 본문을 따로 정리해야 함
  - 고르지 않은 안: 웹의 `markdownToText`에서 지우기. 이미 100자로 잘린 뒤라 미리보기가 출처 길이(약 20자)만큼 짧아짐
- 지울 형식: 본문 맨 앞의 `> 원문: [\[velog\] 글 제목][velog에서 보기]`(처음 등록한 글은 `> 원문: [velog에서 보기]`)와 맨 끝의 `[velog에서 보기]: https://velog.io/...`. 제목의 기호 앞에는 `\`가 붙음. gamza-sync의 `add-source.js`가 만들며, 그 형식을 바꾸면 여기도 함께 바꿔야 함
- 테스트할 것
  - 출처가 있는 글은 본문부터 보이고, 본문만으로 100자를 채움
  - 출처가 없는 글은 지금과 같음
  - 본문 중간에 같은 문구가 있으면 지우지 않음
- 위치: `apps/server/src/modules/post/post-snippet.ts`의 `makeContentSnippet`, `post-snippet.spec.ts`

## 9. fix: 미리보기 100자에 마크다운 기호가 포함된다

- 현재: 서버가 `#`, `>`, 링크 주소까지 포함해 100자를 자르고, 웹이 그 기호를 나중에 지움
- 영향: 앞부분에 제목이나 링크가 많은 글은 미리보기가 100자보다 짧게 보임
- 할 일: 기호를 지운 뒤 자르도록 서버로 옮길지 결정(응답의 `contentSnippet` 내용이 바뀜)
- 위치: `apps/server/src/modules/post/post-snippet.ts`, `apps/web/src/lib/markdown.ts`
