# ⛳ 파크골프 대회 대진표 자동 구성 앱

참가자 명단(엑셀)을 업로드하면 대회 설정과 희망조건·주소거리·성별 규칙에 따라 날짜/그룹/조를 자동 배정하는 React + TypeScript 단일 페이지 웹앱입니다.

## 빠른 시작

```bash
npm install
npm run dev
```

브라우저가 자동으로 `http://localhost:5173/` 을 엽니다.

배포용 빌드:

```bash
npm run build
npm run preview
```

## 폴더 구조

```
park-golf-app/
├── package.json
├── vite.config.ts
├── tailwind.config.js
├── postcss.config.js
├── tsconfig.json
├── index.html
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── index.css
    ├── types.ts
    ├── utils/
    │   ├── distance.ts        # Haversine + 한국 시군구 샘플 좌표 (지도 API 교체 지점)
    │   ├── excel.ts           # 엑셀 파싱 / 컬럼 자동 매핑 / 운영용·게시용 다운로드
    │   ├── validation.ts      # 필수값/형식/중복 검증
    │   ├── scheduler.ts       # 자동 배정 알고리즘 (4단계 우선순위 + 조 편성)
    │   ├── dummy.ts           # 더미 참가자 150명 생성
    │   └── storage.ts         # localStorage 자동 저장/복원
    └── components/
        ├── StepIndicator.tsx
        ├── TournamentSettings.tsx
        ├── ExcelUpload.tsx
        ├── AutoAssignment.tsx
        ├── AssignmentResult.tsx
        ├── ExportButtons.tsx
        └── ui/
            ├── Button.tsx
            ├── Card.tsx
            ├── Field.tsx
            ├── ProgressBar.tsx
            └── Toast.tsx
```

## 편의 기능 (이번 버전에서 보강)

- **자동 저장 / 복원**: 입력값·참가자·배정결과·현재 단계까지 모두 localStorage에 자동 저장. 새로고침해도 그대로 복원.
- **단계 진행 검증**: 이전 단계의 필수 입력이 없으면 다음 단계로 이동 불가 (Step Indicator도 비활성).
- **일괄 적용 도구**:
  - 첫 날짜의 그룹 설정을 모든 날짜에 한번에 복사
  - 시작 시간 + 간격(분)으로 그룹별 시간 자동 채우기
  - 한 날짜 모든 그룹의 조 수를 일괄 변경
- **드래그 앤 드롭 업로드**: 엑셀 파일을 드롭 영역에 끌어다 놓으면 즉시 파싱.
- **그룹별 충원 현황 진행 바**: Step 3에서 모든 그룹의 인원/정원을 시각화.
- **검색 하이라이팅**: 검색어가 일치하는 부분에 노란 배경.
- **성별 색상 코딩**: 남(파랑)/여(분홍) 배지로 한눈에 구분.
- **토스트 알림**: 저장/오류/완료 메시지를 우하단에 띄움.
- **키보드 단축키**: `←` `→` 키로 단계 이동.
- **인쇄 친화 레이아웃**: Step 4의 인쇄 버튼 클릭 시 컨트롤 숨김 + 표 전체 표시.
- **필터 카운터**: 미배정/오류/희망미반영 토글 옆에 인원 표시.
- **전체 초기화**: 헤더 우측 버튼 한 번으로 입력 전부 리셋.

## 사용 흐름 (5단계)

1. **대회 설정** — 대회명, 장소, 주소, 경기 날짜(복수 가능), 그룹 수(1~4), 시간/조 수, 조당 최소·최대 인원, 성별 편성 방식
2. **참가자 업로드** — 드래그 앤 드롭 또는 클릭 업로드, 컬럼 자동 매핑(이름/성명/참가자명, 전화번호/연락처/휴대폰 등), 더미 데이터 150명 버튼
3. **자동 배정** — 우선순위 알고리즘으로 일괄 배정. 5개 요약 카드 + 그룹별 충원 진행 바
4. **대진표 확인 및 수정** — 다중 필터/검색, 행 단위 이동·미배정 처리, 인쇄 버튼
5. **엑셀 다운로드** — 운영용(개인정보 포함) / 게시용(전화·상세주소 제외, 지역만)

## 자동 배정 우선순위

1. **희망 날짜 + 희망 그룹이 모두 있는 사람** → 그 그룹 우선. 정원 초과 시 인접 그룹으로, 그래도 안 되면 미배정
2. **희망 날짜만 있는 사람** → 거리순(가까울수록 앞 그룹)
3. **희망 그룹만 있는 사람** → 날짜별 정원 균형 고려
4. **희망 없음** → 거리순 (가까운 사람이 앞 그룹)

배정 후 그룹 안에서 조 편성: 4인조 우선, 잔여는 3인조.
`4x + 3y = 인원수, x+y ≤ 조 수` 조건을 만족하는 4인조 최대 조합을 자동 계산.
1~2명만 남으면 다른 조에 재분배.

남녀 분리 모드에서는 같은 그룹 내에서도 성별별로 조를 나누고, 조 수도 비율로 배분합니다.

## 주소 거리 계산 (distanceService)

MVP는 API 키 없이 동작합니다 (`src/utils/distance.ts`).

- 주소 문자열 → 한국 주요 시군구 약 70곳의 샘플 좌표와 부분 일치
- 가장 길게 매칭되는 지역명 기준으로 Haversine 공식으로 km 계산
- 매칭 실패 시 거리점수 없음 → 자동 검증에서 "주소 거리 계산 실패" 오류로 표시

추후 카카오맵/네이버 지도 API로 교체할 때는 `geocode()` 함수만 실제 API 호출로 바꾸면 됩니다 — 호출부 수정 불필요.

```ts
// src/utils/distance.ts
export function geocode(address: string): GeocodeResult | null {
  // 현재: SAMPLE_REGIONS 내장 매칭
  // 교체 예시 (Kakao):
  // const res = await fetch(`https://dapi.kakao.com/v2/local/search/address.json?query=${encodeURIComponent(address)}`,
  //   { headers: { Authorization: `KakaoAK ${API_KEY}` } });
  // const json = await res.json();
  // const doc = json.documents?.[0];
  // return doc ? { region: doc.address.region_2depth_name, coords: [+doc.y, +doc.x] } : null;
}
```

## 데이터 검증

- 필수값 누락(이름/전화/성별/주소)
- 희망날짜 형식 오류 (`YYYY-MM-DD`)
- 중복 전화번호 / 동일 이름+전화 중복
- 주소 거리 계산 실패

오류 데이터는 자동 배정에서 제외되며, 결과 화면에서 빨간 행으로 표시됩니다.

## 샘플 엑셀 컬럼

| 이름 | 전화번호 | 성별 | 주소 | 희망날짜 | 희망그룹 | 비고 |
|------|----------|------|------|----------|----------|------|
| 홍길동 | 010-1234-5678 | 남 | 서울 강남구 역삼동 | 2026-06-06 | 2그룹 | |

컬럼명은 자동 매칭됩니다 (이름/성명/참가자명, 전화번호/연락처/휴대폰, 성별/남녀/구분, 주소/소재지/지역, 희망날짜/희망일/경기희망일, 희망그룹/희망조/희망시간).
매핑이 잘못되면 업로드 후 화면에서 직접 변경 가능.

## 주요 함수

| 함수 | 위치 | 역할 |
|------|------|------|
| `parseExcel(file)` | `utils/excel.ts` | 엑셀 → row 배열 + 자동 컬럼 매핑 |
| `rowsToParticipants(rows, mapping)` | `utils/excel.ts` | row 배열 → Participant[] |
| `validateParticipants(list)` | `utils/validation.ts` | 필수값/중복/형식 검증 |
| `distanceService.distanceKm(a, b)` | `utils/distance.ts` | Haversine 거리(km) |
| `assignParticipants(participants, settings)` | `utils/scheduler.ts` | 4단계 우선순위 + 조 편성 |
| `generateDummyParticipants(n, dates)` | `utils/dummy.ts` | 다양한 패턴(희망조건·오류 포함) 더미 |
| `downloadOpsExcel / downloadPublicExcel` | `utils/excel.ts` | 운영용/게시용 엑셀 다운로드 |
| `saveAll / loadAll / clearAll` | `utils/storage.ts` | localStorage 자동 저장/복원 |

## 향후 확장

- `distanceService.geocode()` → 실제 지도 API
- 백엔드 연동 시 storage.ts → REST API로 교체
- 운영용 엑셀과 동일한 스키마를 DB로 그대로 옮길 수 있도록 구조화됨
