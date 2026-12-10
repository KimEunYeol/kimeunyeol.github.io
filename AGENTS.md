# 포트폴리오 개발 지침

- Node.js 22 이상과 Node 기본 모듈만 사용한다. JS 작업에 패키지 설치는 필요하지 않다.
- 공개 내용 변경은 `docs/public-content-policy.md`를 먼저 확인한다. 사용자 경력·성과·공개 범위를 추측해 추가하지 않는다.
- 프로필·프로젝트 원본은 `content/profile.json`, 업무 기록 원본은 `content/work.json`이다. 페이지 구조는 `scripts/build.mjs`, 스타일과 브라우저 동작은 `assets/`에서 관리한다.
- HTML 페이지, `sitemap.xml`, `robots.txt`, `.nojekyll`, `assets/js/search-data.js`는 생성물이다. 원본이나 템플릿을 수정한 뒤 `npm run build`로 갱신하고 diff를 검토한다. 제거된 프로젝트·업무 페이지의 생성 파일도 빌드가 정리한다.
- 기본 검증은 `npm run check`다. 임시 폴더에서 새로 생성한 결과와 현재 생성물을 비교하고 전체 Node 테스트를 실행한다. 검사 과정에서 공개 페이지를 다시 쓰지 않는다.
- 화면을 변경하면 `npm run preview`의 127.0.0.1 로컬 서버에서 실제 브라우저로 확인한다. `PORT`로 다른 작업과 포트 충돌을 피한다. 검사한 경로·화면 폭·사용자 동작과 한계를 보고한다.
- PDF 재생성은 `npm run resume:pdf`이며 Python과 별도 PDF 실행 환경을 사용한다. 일반 사이트 검사와 구분하고 필요할 때만 실행한다.
- GitHub Pages 배포·push·외부 공개는 별도 허용 범위를 확인한다. 로컬 검사 성공을 배포 확인으로 보고하지 않는다.
