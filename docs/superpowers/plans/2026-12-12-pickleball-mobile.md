# 피클볼 모바일 게임 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 지하철에서 한 손으로 1~2분씩 하는 세로 화면 피클볼 웹 게임을 만들어 GitHub Pages에 올린다.

**Architecture:** 빌드 도구 없는 순수 HTML + JavaScript(ES 모듈) + Canvas. 게임 규칙·물리·조작 해석·AI는 화면과 분리된 순수 함수 모듈로 만들어 브라우저 테스트 페이지에서 검사한다. `game.js`의 `update(state, dt, input)`이 한 프레임을 진행하고 `render.js`가 그 상태를 그린다. manifest와 서비스 워커로 홈 화면 추가와 오프라인 실행을 지원한다.

**Tech Stack:** HTML5 Canvas, JavaScript ES2020 모듈(외부 라이브러리 없음). 테스트: 자체 작은 테스트 하네스 + Python `http.server` + Chrome headless `--dump-dom`. 배포: GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-12-pickleball-mobile-design.md`

## Global Constraints

- 세로 화면, 엄지 하나로 플레이. 가로 화면이면 "세로로 돌려주세요" 안내만 보인다.
- 한 판이 1~2분. 5점 선승, 듀스 없음. 랠리 점수제. 2점마다 서브권 교대.
- 키친(네트에서 2.13m) 안에 떨어지는 공과 서브는 반드시 한 번 바운드된 뒤에 친다. 바운드 전에 치면 폴트.
- 소리는 기본 꺼짐. 진동은 `navigator.vibrate`가 있을 때만, 설정에서 끌 수 있음.
- 이미지 파일 없이 코드로 그린다(아이콘 PNG만 예외, 스크립트로 생성).
- 외부 라이브러리, 빌드 단계, npm 없음. Node가 설치되어 있지 않다.
- 화면 문구는 한국어.
- 코트 좌표(미터): x ∈ [-3.05, 3.05], y ∈ [-6.705, 6.705], 네트 y=0, 높이 z. 플레이어는 y>0(화면 아래), AI는 y<0. 네트 높이 0.86m.
- `git push`와 GitHub Pages 켜기는 사용자 확인을 받은 뒤에만.

## Review Focus

1. **경기 중 화면이 꺼지거나 다른 앱으로 갔다 돌아옴** → 공이 순간이동하지 않고 일시정지 화면이 나와야 한다. `update`가 dt를 0.05초로 자르고, `visibilitychange`에서 일시정지. (Task 7 테스트 `dt clamp`)
2. **아이폰 Safari 비공개 모드처럼 저장소가 막힌 기기** → 게임은 그대로 돌고 최고 레벨만 저장 안 됨. (Task 8 테스트 `storage survives throwing localStorage`)
3. **흔들리는 지하철에서 두 번째 손가락이 닿음** → 첫 손가락의 스와이프만 쓰고 나머지는 무시. (Task 3 테스트 `second pointer ignored`)
4. **공이 범위에 오기 전에 스와이프** → 헛스윙일 뿐 벌점 없음, 공은 계속 날아온다(놓치면 그때 실점). (Task 7 테스트 `early swipe whiffs`)
5. **가로로 돌린 화면** → 회전 안내 표시, 경기는 일시정지. (Task 8 테스트 `layout landscape`)

---

### Task 1: 프로젝트 뼈대, 테스트 실행기, 설정값, 코트 판정

**Files:**
- Create: `.gitignore`, `js/config.js`, `js/court.js`
- Create: `tests/harness.js`, `tests/index.html`, `tests/court.test.js`
- Create: `tools/run-tests.sh`

**Interfaces:**
- Produces:
  - `js/config.js`: `export const CFG = { COURT_HALF_W: 3.05, COURT_HALF_L: 6.705, KITCHEN: 2.13, NET_H: 0.86, GRAVITY: 9.8, BOUNCE_Z: 0.6, BOUNCE_XY: 0.85, WIN_SCORE: 5, SERVE_EVERY: 2, MAX_DT: 0.05, REACH: 1.0, REACH_Z: 2.0, PLAYER_SPEED: 4.5, DINK_T: 0.9, DRIVE_T: 0.75, DRIVE_MIN_STRENGTH: 0.55 }`
  - `js/court.js`: `isIn(x: number, y: number): boolean`(선 위는 인), `sideOf(y: number): 'player'|'ai'`(y>0이면 player), `inKitchen(y: number): boolean`(|y| ≤ KITCHEN)
  - `tests/harness.js`: `test(name, fn)`, `assert(cond, msg)`, `assertEqual(a, b)`, `assertClose(a, b, eps=1e-6)`, `run(): {passed, failed, lines}`
  - `tools/run-tests.sh`: 종료 코드 0이면 전부 통과

- [ ] **Step 1:** `git init`, `.gitignore`(`.claude/`, `*.log`) 작성.
- [ ] **Step 2:** `tests/harness.js` 작성. `tests/index.html`은 모든 `*.test.js`를 import한 뒤 `run()` 결과를 `<pre id="out">`에 `PASS name` / `FAIL name: msg` 줄과 마지막 줄 `RESULT passed=N failed=M`으로 쓴다.
- [ ] **Step 3:** `tools/run-tests.sh` 작성: 프로젝트 루트에서 `python -m http.server 8765`를 백그라운드로 띄우고, `"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu --virtual-time-budget=5000 --dump-dom http://localhost:8765/tests/index.html`의 출력에서 `FAIL` 줄을 출력, 서버 종료, `failed=0`이면 exit 0 아니면 1.
- [ ] **Step 4: 실패하는 테스트 작성** `tests/court.test.js`:

```js
test('center is in', () => assert(isIn(0, 3)));
test('sideline is in', () => assert(isIn(3.05, 3)));
test('past baseline is out', () => assert(!isIn(0, 6.8)));
test('sideOf', () => { assertEqual(sideOf(1), 'player'); assertEqual(sideOf(-1), 'ai'); });
test('kitchen line is kitchen', () => assert(inKitchen(-2.13)));
test('beyond kitchen', () => assert(!inKitchen(2.2)));
```

- [ ] **Step 5:** `bash tools/run-tests.sh` → FAIL(모듈 없음).
- [ ] **Step 6:** `js/config.js`, `js/court.js` 구현.
- [ ] **Step 7:** `bash tools/run-tests.sh` → `RESULT passed=6 failed=0`, exit 0.
- [ ] **Step 8:** Commit `chore: scaffold, test runner, court geometry`.

---

### Task 2: 공 물리

**Files:**
- Create: `js/physics.js`, `tests/physics.test.js`

**Interfaces:**
- Consumes: `CFG`
- Produces:
  - `Ball = {x, y, z, vx, vy, vz}` (미터, 미터/초)
  - `stepBall(ball: Ball, dt: number): {ball: Ball, events: Array<{type:'bounce', x, y} | {type:'net', x}>}` — 새 객체 반환(입력 불변). 중력 `CFG.GRAVITY`. z가 0 아래로 가고 vz<0이면 z=0, vz=-vz·BOUNCE_Z, vx·vy·=BOUNCE_XY, `bounce` 이벤트. 이번 스텝에 y의 부호가 바뀌고 교차 시점의 z < NET_H이면 `net` 이벤트와 함께 vx=vy=0, y=교차 직전 쪽 ±0.05.
  - `predictLanding(ball: Ball): {x, y, t}` — 다음 바닥 접촉 지점(해석해, 네트 무시).

- [ ] **Step 1: 실패하는 테스트 작성**

```js
test('falls under gravity', () => { const {ball} = stepBall({x:0,y:3,z:2,vx:0,vy:0,vz:0}, 0.1); assertClose(ball.z, 2 - 0.5*9.8*0.01, 0.02); });
test('bounces with event', () => { const r = stepBall({x:0,y:3,z:0.01,vx:0,vy:-1,vz:-3}, 0.02); assertEqual(r.events[0].type, 'bounce'); assert(r.ball.vz > 0); assertClose(r.ball.vz, 3*0.6, 0.3); });
test('low ball hits net', () => { const r = stepBall({x:0,y:0.05,z:0.3,vx:0,vy:-5,vz:0}, 0.02); assert(r.events.some(e => e.type === 'net')); assertEqual(r.ball.vy, 0); });
test('high ball clears net', () => { const r = stepBall({x:0,y:0.05,z:1.5,vx:0,vy:-5,vz:0}, 0.02); assert(!r.events.some(e => e.type === 'net')); });
test('predictLanding matches stepping', () => { const b = {x:0,y:5,z:1,vx:1,vy:-8,vz:3}; const p = predictLanding(b); let s = b, t = 0; while (s.z > 0 || t === 0) { const r = stepBall(s, 0.001); t += 0.001; s = r.ball; if (r.events.length) break; } assertClose(p.y, s.y, 0.05); assertClose(p.t, t, 0.01); });
test('input not mutated', () => { const b = {x:0,y:3,z:1,vx:0,vy:0,vz:0}; stepBall(b, 0.1); assertEqual(b.z, 1); });
```

- [ ] **Step 2:** run-tests → 새 테스트 FAIL.
- [ ] **Step 3:** `js/physics.js` 구현. net 교차는 선형 보간으로 교차 시점의 z를 구한다.
- [ ] **Step 4:** run-tests → 전부 PASS.
- [ ] **Step 5:** Commit `feat: ball physics`.

---

### Task 3: 스와이프 해석

**Files:**
- Create: `js/swipe.js`, `tests/swipe.test.js`

**Interfaces:**
- Produces:
  - `Swipe = {kind:'ignore'} | {kind:'hit', dirX: number /* -1..1 */, shot:'dink'|'drive', strength: number /* 0..1.5 */}`
  - `classifySwipe(s: {x0, y0, t0, x1, y1, t1}): Swipe` — 좌표는 CSS px, 시간은 ms. 무시 조건: 거리 < 20px, 또는 위쪽 성분이 약함(`-(y1-y0) < 0.5 * 거리`, 즉 아래·옆 스와이프). `speed = 거리/max(시간,1)` px/ms, `strength = clamp(speed / 1.5, 0, 1.5)`, `shot = strength >= CFG.DRIVE_MIN_STRENGTH ? 'drive' : 'dink'`, `dirX = clamp((x1-x0) / -(y1-y0), -1, 1)`.
  - `createSwipeTracker(): { down(id, x, y, t), up(id, x, y, t): Swipe | null, cancel(id) }` — 첫 번째로 눌린 포인터만 추적, 다른 id의 down/up은 무시하고 null 반환.

- [ ] **Step 1: 실패하는 테스트 작성**

```js
test('short slow upward = dink', () => { const s = classifySwipe({x0:200,y0:600,t0:0,x1:200,y1:540,t1:200}); assertEqual(s.kind,'hit'); assertEqual(s.shot,'dink'); assertClose(s.dirX, 0); });
test('long fast upward = drive', () => { const s = classifySwipe({x0:200,y0:700,t0:0,x1:200,y1:450,t1:120}); assertEqual(s.shot,'drive'); });
test('up-right gives positive dirX', () => { const s = classifySwipe({x0:200,y0:600,t0:0,x1:260,y1:500,t1:150}); assert(s.dirX > 0.5); });
test('tiny touch ignored', () => assertEqual(classifySwipe({x0:200,y0:600,t0:0,x1:205,y1:595,t1:30}).kind, 'ignore'));
test('downward swipe ignored', () => assertEqual(classifySwipe({x0:200,y0:500,t0:0,x1:200,y1:620,t1:100}).kind, 'ignore'));
test('sideways swipe ignored', () => assertEqual(classifySwipe({x0:100,y0:600,t0:0,x1:250,y1:590,t1:100}).kind, 'ignore'));
test('second pointer ignored', () => { const tr = createSwipeTracker(); tr.down(1,200,600,0); tr.down(2,50,50,10); assertEqual(tr.up(2,50,0,50), null); const s = tr.up(1,200,450,120); assertEqual(s.kind,'hit'); });
```

- [ ] **Step 2:** run-tests → FAIL.
- [ ] **Step 3:** `js/swipe.js` 구현.
- [ ] **Step 4:** run-tests → PASS.
- [ ] **Step 5:** Commit `feat: swipe classification`.

---

### Task 4: 타구 계산

**Files:**
- Create: `js/shot.js`, `tests/shot.test.js`

**Interfaces:**
- Consumes: `CFG`, `Swipe`(kind 'hit'), `Ball`, `predictLanding`, `isIn`
- Produces:
  - `shotTarget(hitter: 'player'|'ai', swipe): {x, y}` — 상대 코트 방향 부호 `s = hitter==='player' ? -1 : 1`. `x = swipe.dirX * 2.6`. 딩크: `y = s * (0.8 + 1.4 * swipe.strength / CFG.DRIVE_MIN_STRENGTH)`. 드라이브: `y = s * (4.5 + 2.0 * swipe.strength)` (strength > 1.1이면 베이스라인을 넘어 아웃).
  - `shotVelocity(from: {x,y,z}, hitter, swipe, timing: number /*0..1*/, rng: () => number): {vx, vy, vz}` — 목표 x에 `(1 - timing) * 1.2 * (rng()*2-1)` 오차 추가. 비행시간 T = 딩크 `CFG.DINK_T`, 드라이브 `CFG.DRIVE_T`. `vx=(tx-x)/T, vy=(ty-y)/T, vz=(-z + 0.5*g*T*T)/T`.

- [ ] **Step 1: 실패하는 테스트 작성**

```js
const rng0 = () => 0.5;
const fly = (b) => { let s = b; for (let i = 0; i < 3000; i++) { const r = stepBall(s, 0.002); s = r.ball; if (r.events.length) return r.events[0]; } };
test('baseline drive clears net and lands in', () => { const v = shotVelocity({x:0,y:6,z:0.8}, 'player', {kind:'hit',dirX:0,shot:'drive',strength:0.8}, 1, rng0); const e = fly({x:0,y:6,z:0.8,...v}); assertEqual(e.type,'bounce'); assert(e.y < 0 && isIn(e.x, e.y)); });
test('dink from kitchen line lands in opponent kitchen', () => { const v = shotVelocity({x:0,y:2.3,z:0.5}, 'player', {kind:'hit',dirX:0,shot:'dink',strength:0.3}, 1, rng0); const e = fly({x:0,y:2.3,z:0.5,...v}); assertEqual(e.type,'bounce'); assert(e.y < 0 && inKitchen(e.y)); });
test('overhit drive goes out', () => { const t = shotTarget('player', {kind:'hit',dirX:0,shot:'drive',strength:1.4}); assert(!isIn(t.x, t.y)); });
test('ai hits toward player side', () => assert(shotTarget('ai', {kind:'hit',dirX:0,shot:'dink',strength:0.3}).y > 0));
test('perfect timing has no error', () => { const a = shotVelocity({x:0,y:6,z:0.8},'player',{kind:'hit',dirX:0.5,shot:'drive',strength:0.8},1,() => 0.99); const b = shotVelocity({x:0,y:6,z:0.8},'player',{kind:'hit',dirX:0.5,shot:'drive',strength:0.8},1,() => 0.01); assertClose(a.vx, b.vx); });
```

- [ ] **Step 2:** run-tests → FAIL.
- [ ] **Step 3:** `js/shot.js` 구현. 드라이브가 네트에 걸리면 Step 4에서 `CFG.DRIVE_T`를 키워 맞춘다(설정값만 조정).
- [ ] **Step 4:** run-tests → PASS.
- [ ] **Step 5:** Commit `feat: shot trajectories`.

---

### Task 5: 규칙 (점수, 서브권, 랠리 판정)

**Files:**
- Create: `js/rules.js`, `tests/rules.test.js`

**Interfaces:**
- Consumes: `CFG`, `isIn`, `sideOf`, `inKitchen`
- Produces:
  - `Match = {score: {player, ai}, server: 'player'|'ai', pointsPlayed, winner: null|'player'|'ai'}`
  - `createMatch(): Match` — 0:0, server 'player'.
  - `awardPoint(m: Match, who): Match` — 새 객체. 점수+1, pointsPlayed+1, `pointsPlayed % CFG.SERVE_EVERY === 0`이면 서브권 교대, 점수가 `CFG.WIN_SCORE`면 winner.
  - `Rally = {lastHitter, isServe: boolean, bouncesSinceHit: number}`
  - `resolveBounce(r: Rally, x, y): {rally: Rally} | {winner, reason: 'out'|'serve-fault'|'own-side'|'double-bounce'}` — 첫 바운드 규칙: 친 쪽 코트면 'own-side'(친 쪽 패), 코트 밖이면 'out'(친 쪽 패), 서브인데 키친 안이면 'serve-fault'(친 쪽 패). 두 번째 바운드면 'double-bounce'(받는 쪽 패).
  - `resolveNet(r: Rally): {winner, reason: 'net'}` — 친 쪽 패.
  - `resolveMiss(r: Rally): {winner, reason: 'miss'}` — 공이 받는 쪽 베이스라인 뒤로 빠져나감 등. 받는 쪽 패(단, 아직 바운드 전이고 코트 밖으로 떨어질 공은 상위에서 바운드 판정에 맡김).
  - `mustBounceFirst(r: Rally, predictedLandingY: number): boolean` — `r.bouncesSinceHit === 0 && (r.isServe || inKitchen(predictedLandingY))`.
  - `hit(r: Rally, who): Rally` — `{lastHitter: who, isServe: false, bouncesSinceHit: 0}`. `serve(who): Rally` — `isServe: true`.

- [ ] **Step 1: 실패하는 테스트 작성**

```js
test('first to 5 wins', () => { let m = createMatch(); for (let i = 0; i < 5; i++) m = awardPoint(m, 'ai'); assertEqual(m.winner, 'ai'); });
test('4 points is not a win', () => { let m = createMatch(); for (let i = 0; i < 4; i++) m = awardPoint(m, 'player'); assertEqual(m.winner, null); });
test('serve changes every 2 points', () => { let m = createMatch(); m = awardPoint(m,'player'); assertEqual(m.server,'player'); m = awardPoint(m,'player'); assertEqual(m.server,'ai'); });
test('out bounce loses for hitter', () => assertEqual(resolveBounce(hit(serve('ai'),'player'), 0, -6.9).winner, 'ai'));
test('serve into kitchen is fault', () => assertEqual(resolveBounce(serve('player'), 0, -1).reason, 'serve-fault'));
test('good serve continues', () => assert(resolveBounce(serve('player'), 0, -4).rally));
test('double bounce loses for receiver', () => { const r = resolveBounce(hit(serve('ai'),'player'), 0, -3).rally; assertEqual(resolveBounce(r, 0, -2).winner, 'player'); });
test('net loses for hitter', () => assertEqual(resolveNet(hit(serve('ai'),'player')).winner, 'ai'));
test('kitchen ball must bounce first', () => assert(mustBounceFirst(hit(serve('ai'),'ai'), 1.5)));
test('deep ball can be volleyed', () => assert(!mustBounceFirst(hit(serve('ai'),'ai'), 5)));
test('serve must bounce', () => assert(mustBounceFirst(serve('ai'), 5)));
```

- [ ] **Step 2:** run-tests → FAIL.
- [ ] **Step 3:** `js/rules.js` 구현.
- [ ] **Step 4:** run-tests → PASS.
- [ ] **Step 5:** Commit `feat: match and rally rules`.

---

### Task 6: 상대 AI

**Files:**
- Create: `js/ai.js`, `tests/ai.test.js`

**Interfaces:**
- Consumes: `Swipe`
- Produces:
  - `aiParams(level: number): {errorChance, reaction /*초*/, speed /*m/s*/, driveChance}` — `errorChance = max(0.04, 0.25 - 0.03*(level-1))`, `reaction = max(0.08, 0.3 - 0.03*(level-1))`, `speed = min(5.5, 3.0 + 0.3*level)`, `driveChance = min(0.5, 0.3 + 0.03*level)`.
  - `aiSwipe(level, rng): Swipe` — 실수(rng() < errorChance)면 `{shot:'drive', strength:1.35}`(아웃). 아니면 driveChance로 드라이브(strength 0.6~1.0) 또는 딩크(0.15~0.5), `dirX = rng()*1.6 - 0.8`. 항상 `kind:'hit'`.
  - `aiServe(level, rng): Swipe` — 드라이브 strength 0.6~0.9(키친 밖 깊게).

- [ ] **Step 1: 실패하는 테스트 작성**

```js
test('higher level makes fewer errors', () => assert(aiParams(5).errorChance < aiParams(1).errorChance));
test('error floor', () => assertClose(aiParams(50).errorChance, 0.04));
test('error swipe is out', () => { const s = aiSwipe(1, () => 0.0); assertEqual(s.shot,'drive'); assert(s.strength > 1.1); });
test('normal swipe in range', () => { const s = aiSwipe(1, () => 0.9); assert(s.dirX >= -0.8 && s.dirX <= 0.8 && s.strength <= 1.0); });
test('serve not into kitchen', () => { const t = shotTarget('ai', aiServe(1, () => 0.0)); assert(!inKitchen(t.y) && isIn(t.x, t.y)); });
```

- [ ] **Step 2:** run-tests → FAIL.
- [ ] **Step 3:** `js/ai.js` 구현.
- [ ] **Step 4:** run-tests → PASS.
- [ ] **Step 5:** Commit `feat: opponent AI`.

---

### Task 7: 게임 진행 (순수 update)

**Files:**
- Create: `js/game.js`, `tests/game.test.js`

**Interfaces:**
- Consumes: Task 1~6 전부
- Produces:
  - `State = {phase: 'title'|'tutorial'|'serve'|'rally'|'pointEnd'|'matchEnd'|'paused', match: Match, rally: Rally|null, ball: Ball, player: {x, y}, ai: {x, y}, level, time /*경기 경과 초*/, timer /*phase 내 대기*/, lastResult: null|{winner, reason}, events: Array /*이번 프레임 화면 효과용: 'hit'|'drive'|'bounce'|'point'|'fault'*/, rng}`
  - `createState({level, rng, tutorialSeen}): State`
  - `update(s: State, dt: number, input: {swipe: Swipe|null, tap: boolean}): State` — dt를 `CFG.MAX_DT`로 자름. 동작:
    - title: tap → tutorialSeen이 아니면 tutorial, 아니면 serve.
    - serve: 서버 위치에서 공 대기. player 서브면 swipe(hit) 입력 시 `serve('player')` + `shotVelocity`, AI면 `aiParams.reaction` 뒤 자동 서브.
    - rally: 공 진행(`stepBall`), 바운드/네트 이벤트를 rules로 판정. 선수 자동 이동: 받을 쪽 선수가 `predictLanding` 지점에서 0.6m 뒤로, y는 [2.3, 6.5](AI는 대칭)로 클램프, `PLAYER_SPEED`/`aiParams.speed`로 이동. 플레이어 타격: swipe 입력 시 공이 수평 거리 ≤ `CFG.REACH`, z ≤ `CFG.REACH_Z`, 플레이어 쪽(y>0)이고 다가오는 중이면 타격 — 단 `mustBounceFirst`면 'fault'(AI 득점, reason 'kitchen'). 범위 밖이면 헛스윙(아무 일 없음). timing = `1 - min(1, |z - 0.8| / 1.2)`. AI도 같은 범위 조건에서 `reaction` 뒤 `aiSwipe`로 타격하며 `mustBounceFirst`를 지킨다. 공이 |y| > 8.5로 빠져나가면 `resolveMiss`.
    - pointEnd: 0.9초 뒤 match.winner면 matchEnd, 아니면 serve.
    - matchEnd: tap → 이겼으면 level+1, 새 match로 serve.
    - paused: tap → 이전 phase로.
  - `pause(s): State`

- [ ] **Step 1: 실패하는 테스트 작성**

```js
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const none = {swipe: null, tap: false};
test('dt clamp', () => { const s = {...createState({level:1, rng:seeded(1), tutorialSeen:true}), phase:'rally'}; const before = s.ball; const n = update(s, 5.0, none); assert(Math.hypot(n.ball.x-before.x, n.ball.y-before.y) < 1); });
test('early swipe whiffs', () => { let s = createState({level:1, rng:seeded(2), tutorialSeen:true}); s = {...s, phase:'rally', rally: hit(serve('player'),'ai'), ball:{x:0,y:-3,z:1,vx:0,vy:8,vz:2}}; const n = update(s, 0.016, {swipe:{kind:'hit',dirX:0,shot:'drive',strength:0.8}, tap:false}); assertEqual(n.phase,'rally'); assertEqual(n.match.score.ai, 0); });
test('volleying kitchen ball is fault', () => { let s = createState({level:1, rng:seeded(3), tutorialSeen:true}); s = {...s, phase:'rally', rally: hit(serve('player'),'ai'), player:{x:0,y:2.3}, ball:{x:0,y:1.8,z:0.6,vx:0,vy:1,vz:-1}}; const n = update(s, 0.016, {swipe:{kind:'hit',dirX:0,shot:'dink',strength:0.3}, tap:false}); assertEqual(n.lastResult.reason,'kitchen'); assertEqual(n.match.score.ai, 1); });
test('simulated match ends within 3 minutes', () => { let s = createState({level:1, rng:seeded(4), tutorialSeen:true}); s = update(s, 0.016, {swipe:null, tap:true}); let t = 0; const bot = seeded(9); while (s.phase !== 'matchEnd' && t < 600) { const reach = s.ball.y > 0 && Math.hypot(s.ball.x-s.player.x, s.ball.y-s.player.y) < 0.9 && !(s.rally && mustBounceFirst(s.rally, predictLanding(s.ball).y)); const swipe = (s.phase==='serve' && s.match.server==='player') || (s.phase==='rally' && reach) ? aiSwipe(3, bot) : null; s = update(s, 1/60, {swipe, tap:false}); t += 1/60; } assertEqual(s.phase,'matchEnd'); assert(s.time < 180, 'took ' + s.time); });
test('title tap goes to tutorial first time', () => assertEqual(update(createState({level:1, rng:seeded(5), tutorialSeen:false}), 0.016, {swipe:null, tap:true}).phase, 'tutorial'));
test('win raises level', () => { let s = {...createState({level:2, rng:seeded(6), tutorialSeen:true}), phase:'matchEnd'}; s = {...s, match:{...s.match, winner:'player'}}; assertEqual(update(s, 0.016, {swipe:null, tap:true}).level, 3); });
```

- [ ] **Step 2:** run-tests → FAIL.
- [ ] **Step 3:** `js/game.js` 구현. phase별 함수로 나눈다.
- [ ] **Step 4:** run-tests → PASS. 시뮬레이션 경기가 3분을 넘으면 `CFG`의 속도·T 값을 조정(규칙은 바꾸지 않음).
- [ ] **Step 5:** Commit `feat: game update loop`.

---

### Task 8: 화면, 입력 연결, 효과, 저장

**Files:**
- Create: `index.html`, `css/style.css`, `js/main.js`, `js/render.js`, `js/fx.js`, `js/storage.js`, `js/layout.js`
- Create: `tests/storage.test.js`, `tests/layout.test.js`

**Interfaces:**
- Consumes: `createState`, `update`, `pause`, `createSwipeTracker`, `classifySwipe`
- Produces:
  - `js/layout.js`: `computeLayout(w, h): {rotateHint: boolean, scale, originX, originY}` — `w > h`면 rotateHint. `project(layout, x, y, z): {sx, sy, r}` — 약한 원근(먼 쪽이 작게), z는 위로 올림, 그림자는 z=0으로 따로 투영.
  - `js/storage.js`: `createStorage(ls = globalThis.localStorage)` → `{getBest(): number, setBest(n), getSettings(): {vibrate: true, sound: false, tutorialSeen: false}, setSettings(obj)}` — 모든 접근을 try/catch, 실패 시 메모리 값 사용. 키 `pb.best`, `pb.settings`.
  - `js/fx.js`: `createFx(settings)` → `{onEvents(events), shakeOffset(): {dx, dy}, flash: number, vibrate(ms)}`. 'hit' 시 30ms 화면 정지 + 흰 번쩍임 + 진동 15ms, 'drive' 시 잔상, 'point' 시 흔들림 + 점수 튀어오름. 소리는 Web Audio로 짧은 "톡"(설정이 켜졌을 때만).
  - `js/render.js`: `render(ctx, layout, state, fx)` — 코트, 키친 라인, 네트, 선수 2명(원 + 패들), 공 + 그림자, 타격 범위에 들어오면 선수 주변 빛남, 점수 "나 3 : 2 상대", "레벨 N", phase별 화면(시작 "탭해서 시작" + 최고 레벨, 튜토리얼 손가락 애니메이션 "위로 쓸어서 치기 · 짧게=살짝, 길게=세게", 결과 "이겼어요!/졌어요" + 걸린 시간 + "다시 하기", 일시정지 "탭해서 계속", 판정 문구 "아웃!", "네트!", "키친 폴트!", "서브 폴트!"), rotateHint면 "세로로 돌려주세요".
  - `js/main.js`: canvas를 devicePixelRatio에 맞춤, `requestAnimationFrame` 루프, Pointer Events → tracker → swipe/tap(탭 = 거리 < 20px & 시간 < 300ms), `visibilitychange` 숨김 시 `pause`, rotateHint면 일시정지, 우상단 톱니 버튼으로 진동·소리 토글. 시작 시 `getBest()`를 level로 쓰고, level이 오르면 `setBest(level)`, 튜토리얼을 지나면 `setSettings({tutorialSeen: true})`.
  - `index.html`/`style.css`: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">`, canvas 전체 화면, `touch-action: none`, `overscroll-behavior: none`, safe-area 여백.

- [ ] **Step 1: 실패하는 테스트 작성**

```js
test('storage survives throwing localStorage', () => { const bad = { getItem(){ throw new Error('x'); }, setItem(){ throw new Error('x'); } }; const st = createStorage(bad); st.setBest(4); assertEqual(st.getBest(), 4); assertEqual(st.getSettings().sound, false); });
test('storage persists', () => { const m = new Map(); const ls = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; createStorage(ls).setBest(3); assertEqual(createStorage(ls).getBest(), 3); });
test('layout landscape', () => assert(computeLayout(800, 400).rotateHint));
test('layout portrait', () => assert(!computeLayout(390, 844).rotateHint));
test('far side projects higher and smaller', () => { const L = computeLayout(390, 844); const near = project(L, 0, 5, 0), far = project(L, 0, -5, 0); assert(far.sy < near.sy && far.r < near.r); });
```

- [ ] **Step 2:** run-tests → FAIL.
- [ ] **Step 3:** `layout.js`, `storage.js` 구현 → run-tests PASS.
- [ ] **Step 4:** `fx.js`, `render.js`, `main.js`, `index.html`, `style.css` 구현.
- [ ] **Step 5: 화면 확인** `python -m http.server 8765` 띄우고 Chrome headless로 폰 크기 스크린샷: `chrome --headless=new --window-size=390,844 --screenshot=<scratchpad>/title.png http://localhost:8765/` → 시작 화면에 코트와 "탭해서 시작"이 보이는지 Read로 확인. `--window-size=844,390`으로 회전 안내 확인.
- [ ] **Step 6: 직접 플레이 확인** 데스크톱 Chrome 개발자도구의 기기 모드(iPhone 크기)에서 마우스 드래그로 한 판 끝까지: 딩크·드라이브가 구분되는지, 키친 폴트 문구, 5점에 결과 화면, 다른 탭 갔다 오면 일시정지.
- [ ] **Step 7:** Commit `feat: rendering, input, effects, storage`.

---

### Task 9: 앱처럼 쓰기 (홈 화면 추가, 오프라인)

**Files:**
- Create: `manifest.webmanifest`, `sw.js`, `tools/make_icons.py`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/apple-touch-icon.png`(180)
- Modify: `index.html`(manifest, apple-touch-icon, `theme-color`, `apple-mobile-web-app-capable` 링크), `js/main.js`(서비스 워커 등록)

**Interfaces:**
- `manifest.webmanifest`: `name: "피클볼 한 판"`, `short_name: "피클볼"`, `display: "fullscreen"`, `orientation: "portrait"`, `start_url: "./"`, `scope: "./"`, 아이콘 3개. 경로는 전부 상대 경로(GitHub Pages는 `/<repo>/` 아래에서 서비스되므로).
- `sw.js`: 캐시 이름 `pb-v1`. install 때 앱 파일 전체(`./`, `index.html`, `css/style.css`, `js/*.js`, manifest, 아이콘) 미리 캐시, fetch는 캐시 우선 후 네트워크, activate 때 이전 캐시 삭제. 테스트 폴더는 캐시하지 않음.
- `tools/make_icons.py`: 표준 라이브러리(`zlib`, `struct`)만으로 초록 바탕 + 노란 공(구멍 무늬 점) PNG 생성. 실행: `python tools/make_icons.py`.

- [ ] **Step 1:** `tools/make_icons.py` 작성·실행 → 아이콘 3개 생성, Read로 이미지 확인.
- [ ] **Step 2:** manifest, `sw.js`, `index.html` 링크, 등록 코드 작성. 등록은 `if ('serviceWorker' in navigator)` 안에서, 실패해도 게임은 계속.
- [ ] **Step 3: 확인** 로컬 서버로 연 Chrome 개발자도구 Application 탭: manifest 오류 없음, 서비스 워커 activated, Network "Offline" 체크 후 새로고침해도 게임이 뜸.
- [ ] **Step 4:** `bash tools/run-tests.sh` → 전부 PASS(회귀 확인).
- [ ] **Step 5:** Commit `feat: installable and offline`.

---

### Task 10: GitHub Pages 배포

**Files:**
- Create: `README.md`(한 줄 소개, 플레이 링크, 조작법)

- [ ] **Step 1:** README 작성, commit `docs: readme`.
- [ ] **Step 2: 사용자 확인** — 저장소 이름(제안: `pickleball`), 공개 저장소가 된다는 점을 확인받는다. `gh`가 없으므로 둘 중 하나: (a) 사용자가 `winget install GitHub.cli` 후 `! gh auth login` 실행 → `gh repo create pickleball --public --source . --push`, (b) 사용자가 github.com에서 빈 저장소를 만들고 주소를 알려줌 → `git remote add origin <주소>` 후 `git push -u origin main`.
- [ ] **Step 3:** Pages 켜기: (a)면 `gh api repos/{owner}/pickleball/pages -X POST -f "source[branch]=main" -f "source[path]=/"`, (b)면 사용자에게 저장소 Settings → Pages → Branch `main` / `/(root)` 안내.
- [ ] **Step 4: 확인** `https://<owner>.github.io/pickleball/`이 열리는지(배포에 1~2분) 확인하고, 사용자에게 핸드폰에서 열고 "홈 화면에 추가"하는 방법을 안내.
