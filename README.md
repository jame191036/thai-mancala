# หมากขุม (Mak Khum)

เกมกระดานพื้นบ้านไทย "หมากขุม" สร้างด้วย Phaser 4 + TypeScript เป็นพิกเซลอาร์ต เล่นบนเว็บได้ทั้งเดสก์ท็อปและมือถือแนวนอน

- เอกสารออกแบบเกม: [docs/GDD.md](docs/GDD.md)
- เกณฑ์ตรวจรับ: [docs/acceptance-criteria.md](docs/acceptance-criteria.md)
- บันทึกโปรเจกต์สำหรับ Claude Code: [CLAUDE.md](CLAUDE.md)

> สถานะ (2026-11-30): เล่นได้ครบทั้ง 2 คนเครื่องเดียวและกับ AI 3 ระดับ (มีตัวละคร) 2 กติกา เกมสั้นและเกมเต็ม รองรับเมาส์ แตะ คีย์บอร์ด และจอย มีภาพจริงแล้วเกือบทั้งหมด ยังไม่มีเสียง tutorial ไอคอน และป้ายปุ่ม งานถัดไปดูได้ที่หัวข้อ "สถานะปัจจุบัน" ใน [CLAUDE.md](CLAUDE.md)

## ตั้งค่าเครื่องใหม่

### 1. Clone โปรเจกต์

```bat
git clone https://github.com/jame191036/thai-mancala.git
cd thai-mancala
```

### 2. ติดตั้ง Phaser 4 skills สำหรับ Claude Code

Skill ชุดนี้**ไม่ได้อยู่ใน repo** เพราะ repo ต้นทางไม่มี license จึงนำมาเผยแพร่ต่อไม่ได้ ต้องติดตั้งเองในโฟลเดอร์โปรเจกต์

```bat
npx skills add Yakoub-ai/phaser4-gamedev
```

> ⚠️ **ตอนที่คำสั่งถาม ให้เลือกดังนี้**
> - Agent: เลือก **Claude Code อย่างเดียว** ถ้าเลือกทุก agent จะได้โฟลเดอร์กระจายเกือบ 50 โฟลเดอร์ เช่น `.windsurf` และ `.kiro`
> - ขอบเขต: เลือก **Project**
> - วิธีติดตั้ง: เลือก **Copy** ไม่ใช่ Symlink
>
> ถ้ายังมีโฟลเดอร์อื่นโผล่มา เช่น `.agents/`, `skills/` หรือ `.windsurf/` ลบทิ้งได้ ไฟล์ที่ต้องใช้คือ `.claude/skills/phaser-*` เท่านั้น ดูตัวเลือกทั้งหมดได้ที่ `npx skills add --help`

### 3. ติดตั้ง codixel (skill ทำ pixel art) ระดับผู้ใช้

ติดตั้งครั้งเดียวต่อเครื่อง แล้วใช้ได้ทุกโปรเจกต์

```bat
:: cmd
git clone https://github.com/mankidev/codixel.git "%USERPROFILE%\.claude\skills\codixel"
```

```powershell
# PowerShell
git clone https://github.com/mankidev/codixel.git "$HOME\.claude\skills\codixel"
```

```bash
# Git Bash / macOS / Linux
git clone https://github.com/mankidev/codixel.git ~/.claude/skills/codixel
```

> cmd ไม่รู้จัก `~` ถ้าพิมพ์ `~/.claude/...` ใน cmd จะได้โฟลเดอร์ชื่อ `~` อยู่ในโปรเจกต์ ให้ใช้ `%USERPROFILE%` แทน

### 4. ติดตั้ง dependency และรันเกม

ต้องใช้ Node.js 20.19 ขึ้นไป (CI ใช้ 22)

```bat
npm ci
npx playwright install chromium
npm run dev
```

- `npm ci` ติดตั้งตาม `package-lock.json` เป๊ะ ๆ ได้เวอร์ชันเดียวกับเครื่องเดิม
- `npx playwright install chromium` รันครั้งเดียวต่อเครื่อง ใช้สำหรับ playtest อัตโนมัติ
- `npm run dev` เปิด dev server แล้วเปิดลิงก์ที่ขึ้นใน terminal

### 5. ตรวจว่าเครื่องใหม่พร้อม

```bat
npm run verify
```

ใช้เวลาราว 4–5 นาที ต้องผ่านทั้งหมด (unit test, playtest และ playtest มือถือจำลอง)

> ⚠️ **บน Windows ให้รันจาก PowerShell หรือ cmd** ถ้ารันจาก Git Bash unit test จะล้มทุกไฟล์ด้วย `Cannot read properties of undefined (reading 'config')` เพราะตัวพิมพ์ชื่อไดรฟ์ต่างกัน (`/c/...` กับ `C:\...`) ไม่ใช่โค้ดเสีย
>
> ถ้า RAM เครื่องเหลือน้อย playtest อาจไม่นิ่ง ให้ปิดโปรแกรมที่ไม่ใช้แล้วรันใหม่

| คำสั่ง | ใช้ทำ |
|---|---|
| `npm run dev` | dev server |
| `npm test` | unit tests (Vitest) |
| `npm run verify` | typecheck + unit tests + playtest บน production build ต้องผ่านก่อน commit |
| `npm run build` | build ไปที่ `dist/` |

### 6. เปิดโปรเจกต์ใน Claude Code

Claude Code อ่าน [CLAUDE.md](CLAUDE.md) อัตโนมัติ จึงรู้กติกาที่ตกลงไว้, roadmap, วิธีทำงานด้วยกัน และงานขั้นต่อไป พิมพ์ `/` แล้วควรเห็น `phaser-*` และ `codixel` ในรายการ skill

- branch ที่ใช้ทำงานคือ `dev` ให้ `git checkout dev` ก่อนเริ่ม (clone มาจะได้ `main`)
- ความจำของ Claude จากเครื่องเก่าไม่ตามมา แต่ข้อที่ยังใช้อยู่เขียนไว้ใน CLAUDE.md แล้ว
- ถ้าจะดูภาพงานศิลป์ใหม่ ต้องมี codixel (ข้อ 3) เพราะเครื่องมือใน `tools/art/` ใช้ตัวนี้วาด

### 7. Deploy ขึ้น Vercel

Import repo นี้ใน Vercel แล้วเลือก Framework **Vite** (build `npm run build`, output `dist`) Production branch คือ `main` ทุก push ขึ้น `main` จะอัปเดตเว็บ ส่วน push ขึ้น `dev` จะได้ลิงก์ preview แยก ไม่ต้องตั้ง environment variable
