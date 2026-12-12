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
- 방법: 서버 로그의 `[statement] provider=… model=… tokens_in=… tokens_out=… ms=…` 줄을 보고 일시·기능·모델·토큰 칸을 채운다. 단가와 환율은 기록하는 사람이 넣는다.
- 실행 중인 앱이 `COST.md`를 직접 쓰게 만들지 않는다. (배포 환경은 파일 쓰기가 안 되고, 동시에 쓰면 내용이 꼬인다)
- 새 LLM 기능을 만들면 같은 모양의 로그 한 줄(`[기능명] … tokens_in tokens_out ms`)을 남긴다.
