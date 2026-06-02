# 프로그램 파악 문서

## 개요

이 프로젝트는 사용자가 로컬 CSV/XLS/XLSX 파일을 업로드하면 브라우저 안에서 데이터를 파싱하고 분석하는 단일 페이지 데이터 분석 앱이다. 서버 API, 데이터베이스, 인증 흐름은 현재 없다. 업로드된 데이터는 Zustand 스토어에 저장되고, 각 화면은 같은 스토어 데이터를 읽어 계산 결과를 렌더링한다.

Next.js는 `src/app` 기반 App Router 구조를 사용한다. `node_modules/next/dist/docs/01-app/index.md` 기준 App Router는 파일 시스템 기반 라우터이며 React Server Components, Suspense, Server Functions 같은 React 최신 기능을 사용할 수 있다. 이 앱의 실제 화면 컴포넌트 대부분은 파일 업로드와 브라우저 상태를 다루기 때문에 `"use client"` 컴포넌트로 작성되어 있다.

## 실행과 빌드

```bash
npm run dev      # 개발 서버
npm run build    # 프로덕션 빌드
npm run start    # 빌드 결과 실행
npm run lint     # ESLint
```

`package.json` 기준 주요 런타임 의존성은 Next.js, React, Zustand, PapaParse, xlsx, Recharts, lucide-react, Tailwind/shadcn 관련 패키지다.

## 사용자 흐름

1. 사용자는 첫 화면의 파일 업로드 영역에서 CSV/XLS/XLSX 파일을 선택하거나 드래그 앤 드롭한다.
2. `src/lib/parsers.ts`가 파일 확장자에 따라 PapaParse 또는 xlsx로 파일을 읽는다.
3. 파싱 결과는 `ParsedData` 형태로 만들어지고 `useDataStore.setData`를 통해 전역 상태에 저장된다.
4. 상단바는 현재 파일명, 행 수, 열 수를 표시한다.
5. 사이드바의 데이터 필요 메뉴가 활성화된다.
6. 기본 분석 화면은 데이터셋 요약, 컬럼 통계, 상위 10행 미리보기를 표시한다.
7. 구현된 확장 화면은 시각화, 클리닝, 상관관계 분석을 제공하지만 현재 메인 스위치에 연결되어 있지 않다.

## 라우팅과 레이아웃

### `src/app/layout.tsx`

루트 HTML 레이아웃이다. `next/font/google`의 Geist 폰트를 설정하고, 전체 앱을 `TooltipProvider`로 감싼다. 메타데이터는 `Data Analyzer`, `CSV/XLSX 데이터 분석 웹 앱`으로 설정되어 있다.

### `src/app/page.tsx`

홈 페이지이자 앱의 클라이언트 진입점이다. `MainLayout`에 `renderContent` 함수를 넘겨 사이드바 메뉴 상태에 따라 화면을 렌더링한다.

현재 연결된 메뉴:

- `upload`: `FileUploader`
- `analysis`: `AnalysisView`

현재 미연결 메뉴:

- `visualization`: `VisualizationView` 컴포넌트는 존재하지만 `page.tsx`에 import/렌더링되지 않음
- `cleaning`: `CleaningView` 컴포넌트는 존재하지만 `page.tsx`에 import/렌더링되지 않음
- `correlation`: `CorrelationView` 컴포넌트는 존재하지만 `page.tsx`에 import/렌더링되지 않음

### `src/components/layout`

- `MainLayout.tsx`: 사이드바, 상단바, 메인 콘텐츠 영역을 배치한다. `activeMenu`는 로컬 상태로 관리한다.
- `Sidebar.tsx`: 메뉴 목록과 접기/펼치기 UI를 제공한다. 데이터가 없으면 데이터 필요 메뉴를 비활성화한다.
- `TopBar.tsx`: 업로드된 파일명과 행/열 수를 표시한다.

## 상태 모델

### `src/store/dataStore.ts`

Zustand 단일 스토어다.

- `data`: 원본 파싱 데이터
- `cleanedData`: 클리닝 결과 데이터
- `setData(data)`: 원본 데이터 저장
- `clearData()`: 원본과 정제 데이터를 모두 초기화
- `setCleanedData(data)`: 정제 데이터 저장
- `clearCleanedData()`: 정제 데이터만 초기화

상태가 브라우저 메모리에만 있으므로 새로고침하면 업로드 데이터는 사라진다.

## 데이터 타입

### `ParsedData`

```ts
interface ParsedData {
  columns: string[];
  rows: Record<string, unknown>[];
  fileName: string;
  fileSize: number;
}
```

모든 분석 기능은 이 구조를 입력으로 사용한다. 행 데이터는 컬럼명을 key로 갖는 객체 배열이다.

### 주요 분석 타입

- `DataType`: `numeric`, `categorical`, `datetime`, `unknown`
- `ColumnStats`: 컬럼명, 추론 타입, 고유값 수, 결측치 수/비율, 범위 또는 샘플
- `DatasetSummary`: 행 수, 열 수, 전체 결측치 수/비율
- `CleaningAction`: 결측치 처리 방식
- `OutlierMethod`: `iqr`, `zscore`
- `CorrelationMethod`: `pearson`, `spearman`

## 파일 파싱

### `src/lib/parsers.ts`

- `parseCSV(file)`: PapaParse로 CSV를 읽는다. `header: true`, `skipEmptyLines: true`를 사용한다.
- `parseXLSX(file)`: xlsx로 첫 번째 시트를 읽고 `sheet_to_json`으로 변환한다. 빈 셀은 `null`로 유지한다.
- `parseFile(file)`: 확장자 기준으로 CSV/XLS/XLSX 파서를 선택한다.

제한사항:

- XLS/XLSX는 첫 번째 시트만 읽는다.
- CSV는 첫 번째 행을 헤더로 사용한다.
- 확장자 기반 판별이므로 MIME 타입 검증은 없다.

## 기본 분석

### `src/lib/analysis.ts`

결측치 토큰:

- 빈 문자열
- `null`, `undefined`
- `n/a`, `na`, `nan`
- `none`
- `-`

데이터 타입 추론:

- 결측이 아닌 값 중 80% 이상이 숫자로 변환되면 `numeric`
- 순수 숫자가 아니고 날짜로 파싱 가능한 값이 80% 이상이면 `datetime`
- 그 외는 `categorical`
- 유효 값이 없으면 `unknown`

컬럼 통계:

- 연속형: 최소값, 최대값, 평균
- 날짜형: 최소 날짜, 최대 날짜
- 범주형: 빈도 상위 5개 값

### `src/components/analysis`

- `AnalysisView.tsx`: 요약, 컬럼 정보, 미리보기 섹션을 조합한다.
- `SummaryCards.tsx`: 행/열/결측치 요약 카드
- `ColumnInfoTable.tsx`: 컬럼별 타입, 고유값, 결측치, 범위/샘플 표
- `DataPreview.tsx`: 상위 10행 미리보기

## 시각화

### `src/components/visualization/VisualizationView.tsx`

Recharts로 차트를 렌더링한다. 원본 데이터와 클리닝 데이터가 모두 있으면 데이터셋 전환 버튼을 제공한다.

지원 차트:

- 연속형 단일 컬럼: 히스토그램
- 범주형 단일 컬럼: 막대 그래프, 파이 차트
- 날짜형 단일 컬럼: 막대 그래프
- 연속형 × 연속형: 산점도
- 날짜형 × 연속형: 라인 차트
- 범주형 × 연속형 또는 연속형 × 범주형: 카테고리별 평균 막대 그래프

처리 방식:

- 결측치는 차트 계산에서 제외한다.
- 산점도는 포인트가 많으면 최대 800개로 샘플링한다.
- 범주형 막대 그래프는 상위 20개 값을 사용한다.
- 파이 차트는 상위 8개 값과 `기타` 그룹을 사용한다.

현재 주의사항:

- 컴포넌트는 구현되어 있지만 `src/app/page.tsx`에 연결되어 있지 않다.

## 데이터 클리닝

### `src/lib/cleaning.ts`

결측치 처리:

- 처리 안함
- 결측 행 삭제
- 평균 대체
- 중앙값 대체
- 최빈값 대체
- 직접 입력값 대체
- 컬럼 삭제

이상치 처리:

- IQR 방식
- Z-score 방식
- 그대로 유지
- 이상치 행 제거
- 정상 범위로 클리핑

`applyCleanedData`는 선택한 결측치/이상치 설정을 적용해 새 `ParsedData`를 만든다. 결과 파일명은 원본 확장자를 제거한 뒤 `_cleaned`를 붙인다.

`downloadCSV`는 정제 데이터를 CSV로 다운로드한다. UTF-8 BOM을 붙여 Excel 호환성을 높인다.

### `src/components/cleaning/CleaningView.tsx`

컬럼별 결측치 처리 옵션과 연속형 컬럼별 이상치 처리 옵션을 제공한다. 적용 결과는 `cleanedData`로 저장된다.

현재 주의사항:

- 컴포넌트는 구현되어 있지만 `src/app/page.tsx`에 연결되어 있지 않다.
- 클리닝 설정은 화면 상태이므로 새로고침하면 사라진다.

## 상관관계 분석

### `src/lib/correlation.ts`

- Pearson 상관계수
- Spearman 순위 상관계수
- Pairwise deletion 방식 결측치 처리
- 선택한 두 컬럼의 산점도 데이터 생성

`computeCorrelationMatrix`는 선택된 연속형 컬럼 목록을 받아 상관계수 행렬과 각 셀별 표본 수 행렬을 반환한다.

### `src/components/correlation/CorrelationView.tsx`

연속형 컬럼을 선택해 상관관계 히트맵을 보여준다. 셀을 클릭하면 해당 두 컬럼의 산점도를 표시한다.

현재 주의사항:

- 컴포넌트는 구현되어 있지만 `src/app/page.tsx`에 연결되어 있지 않다.

## UI와 스타일

### `src/app/globals.css`

Tailwind CSS v4, `tw-animate-css`, `shadcn/tailwind.css`를 import한다. shadcn 스타일 토큰과 라이트/다크 테마 CSS 변수를 정의한다.

### `src/components/ui`

공통 UI 컴포넌트가 위치한다.

- `button.tsx`
- `card.tsx`
- `badge.tsx`
- `separator.tsx`
- `tooltip.tsx`

### `src/lib/utils.ts`

`clsx`와 `tailwind-merge`를 조합한 `cn` 유틸리티를 제공한다.

## 현재 확인된 개선 포인트

1. `src/app/page.tsx`에 `VisualizationView`, `CleaningView`, `CorrelationView`를 연결해야 사이드바 메뉴가 실제 화면을 렌더링한다.
2. 대용량 파일은 브라우저 메모리에서 직접 처리하므로 성능 제한이 있다.
3. 데이터 타입 추론은 80% 휴리스틱 기반이므로 혼합형 컬럼에서 오탐 가능성이 있다.
4. XLS/XLSX는 첫 번째 시트만 사용한다.
5. 업로드 데이터와 클리닝 결과는 영구 저장되지 않는다.
6. CSV 내보내기는 기본적인 이스케이프 처리를 하지만 컬럼명 자체의 쉼표/따옴표 이스케이프는 별도 처리하지 않는다.
7. `CleaningView`의 `useEffect` 의존성은 `activeData`가 바뀔 때 설정을 초기화하지만, 계산된 `columnStats`를 내부에서 사용하므로 lint/build 시 의존성 경고 또는 로직 검토가 필요할 수 있다.

## 빠른 연결 예시

아래처럼 `src/app/page.tsx`에 세 컴포넌트를 import하고 switch case를 추가하면 현재 구현된 메뉴가 화면에 연결된다.

```tsx
import { VisualizationView } from "@/components/visualization/VisualizationView";
import { CleaningView } from "@/components/cleaning/CleaningView";
import { CorrelationView } from "@/components/correlation/CorrelationView";

case "visualization":
  return <VisualizationView />;
case "cleaning":
  return <CleaningView />;
case "correlation":
  return <CorrelationView />;
```
