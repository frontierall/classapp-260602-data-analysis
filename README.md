# Data Analyzer

CSV/XLS/XLSX 파일을 브라우저에서 업로드해 기본 통계, 데이터 미리보기, 시각화, 클리닝, 상관관계 분석을 수행하는 Next.js 기반 데이터 분석 웹 앱입니다.

## 실행 방법

```bash
npm install
npm run dev
```

개발 서버가 뜨면 브라우저에서 `http://localhost:3000`을 엽니다.

## 기술 스택

- Next.js `16.2.7` App Router
- React `19.2.4`
- TypeScript
- Tailwind CSS v4
- Zustand
- PapaParse, xlsx
- Recharts
- lucide-react
- shadcn/base-ui 계열 UI 유틸리티

## 주요 기능

- 파일 업로드: CSV, XLSX, XLS 파일을 클라이언트에서 파싱합니다.
- 기본 분석: 행/열 수, 전체 결측치, 결측치 비율, 컬럼별 타입과 분포 요약을 계산합니다.
- 데이터 미리보기: 업로드된 데이터의 상위 10행을 표로 보여줍니다.
- 데이터 시각화: 컬럼 타입 조합에 따라 히스토그램, 막대 그래프, 파이 차트, 산점도, 라인 차트, 카테고리별 평균 그래프를 생성합니다.
- 데이터 클리닝: 결측치 처리, 이상치 탐지/제거/클리핑, 정제 결과 CSV 다운로드를 지원합니다.
- 상관관계 분석: Pearson/Spearman 상관계수 행렬과 산점도 확인을 지원합니다.

## 현재 구현 상태

사이드바에는 업로드, 기본 분석, 시각화, 클리닝, 상관관계 메뉴가 모두 등록되어 있습니다. 다만 현재 `src/app/page.tsx`의 `renderContent` 스위치는 `upload`와 `analysis`만 렌더링하므로, 시각화/클리닝/상관관계 화면은 컴포넌트가 구현되어 있지만 메인 화면에 아직 연결되어 있지 않습니다.

## 프로젝트 구조

```text
src/
  app/
    layout.tsx        # 루트 레이아웃, 폰트, TooltipProvider
    page.tsx          # 클라이언트 앱 진입점과 메뉴별 화면 스위치
    globals.css       # Tailwind v4/shadcn 테마 토큰
  components/
    analysis/         # 요약 카드, 컬럼 정보표, 데이터 미리보기
    cleaning/         # 데이터 클리닝 화면
    correlation/      # 상관관계 분석 화면
    layout/           # 사이드바, 상단바, 메인 레이아웃
    upload/           # 파일 업로드 UI
    visualization/    # Recharts 기반 시각화 화면
    ui/               # 공통 UI 컴포넌트
  lib/
    analysis.ts       # 타입 추론, 결측치, 컬럼/데이터셋 통계
    cleaning.ts       # 결측치/이상치 처리와 CSV 다운로드
    correlation.ts    # Pearson/Spearman 상관계수 계산
    parsers.ts        # CSV/XLS/XLSX 파싱
    utils.ts          # className 병합 유틸리티
  store/
    dataStore.ts      # Zustand 데이터 저장소
  types/
    index.ts          # 앱 공통 타입
```

## 상세 문서

상세한 데이터 흐름, 모듈 책임, 분석 로직, 알려진 제한사항은 [docs/PROGRAM_OVERVIEW.md](docs/PROGRAM_OVERVIEW.md)를 참고하세요.
