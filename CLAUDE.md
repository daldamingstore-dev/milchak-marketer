@AGENTS.md

# 밀착마케터 프로젝트 규칙

## 비밀값
- LLM 호출은 `lib/ai/` 안의 함수에서만 한다. 키는 `process.env`로만 읽는다.
- 키·토큰 값을 화면에 출력하거나 파일에 쓰지 않는다. `.env.local` 내용을 읽어서 보여 주지도 않는다. (파일이 있는지와 변수 이름만 확인한다.)
- 새 환경 변수가 필요하면 `.env.local.example`에 이름만 추가하고 값은 비워 둔다.

## 응답 모양
- 응답 모양(JSON 키)을 바꾸면 화면이 깨진다. 모양을 유지한다. (예: `GET /api/dashboard` → `types.ts`의 `DashboardData`)

## 실패 대비
- 외부 호출(LLM, DB 등)이 실패하면 fallback으로 화면이 열리게 한다.

## 원가 기록
- LLM 호출 뒤에는 `COST.md` 표에 한 줄을 추가한다.
