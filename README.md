# 김은열 포트폴리오

데이터를 모으고 다듬어 서비스에 연결하며 쌓은 경험을 정리했습니다. 공공·제조 분야의 데이터 파이프라인과 AI 운영 백엔드, 직접 만든 웹 서비스를 소개합니다.

- **첫 공개:** 2026년 11월 12일
- **포트폴리오:** [kimeunyeol.github.io](https://kimeunyeol.github.io/)
- **한 페이지로 보기:** [포트폴리오 요약](https://kimeunyeol.github.io/portfolio/)

프로젝트마다 맡은 일과 사용한 기술, 작업하며 고민한 내용을 담았습니다. 개인 제작으로는 음악동아리 웹사이트와 랩타일링크를 소개합니다.

## 개발과 검증

Node.js 22 이상을 사용하며 별도 JavaScript 의존성 설치는 필요하지 않습니다.
프로필·프로젝트는 `content/profile.json`, 업무 기록은 `content/work.json`,
페이지 구조는 `scripts/build.mjs`에서 관리합니다. 공개 범위는
[공개 내용 기준](docs/public-content-policy.md)을 따릅니다.

```bash
npm run check    # 생성물 일치 확인 + 전체 테스트; 공개 페이지를 다시 쓰지 않음
npm run build    # 원본으로 HTML·검색 색인·sitemap 재생성; 변경 diff 확인
npm run preview  # http://127.0.0.1:4173 로컬 미리보기 (PORT로 변경 가능)
```

생성된 HTML을 직접 고치면 다음 빌드에서 사라집니다. 원본·템플릿을 수정한 뒤
빌드하고 검증하세요. 검사 성공은 로컬 코드·생성물 검증이며 실제 배포 확인과는 별개입니다.
