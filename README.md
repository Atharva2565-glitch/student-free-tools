# Student Free Tools Hub

Free forever, no signup, nothing to install — six everyday tools every student needs, in one page. Everything runs locally in your browser (your entries are saved only in your own `localStorage`).

[![Live Demo](https://img.shields.io/badge/Live%20Demo-2ea44f?style=for-the-badge)](https://atharva2565-glitch.github.io/student-free-tools/)
[![GitHub Stars](https://img.shields.io/github/stars/Atharva2565-glitch/student-free-tools?style=for-the-badge)](https://github.com/Atharva2565-glitch/student-free-tools/stargazers)
![License](https://img.shields.io/github/license/Atharva2565-glitch/student-free-tools?style=for-the-badge)

![CGPA calculator with sample subjects (Maths 85, Physics 72, CS 91, English 64) showing SGPA 8.62](docs/screenshot.png)

**Live demo:** https://atharva2565-glitch.github.io/student-free-tools/

## The tools

### 🎓 CGPA / SGPA Calculator
- Add/remove subjects with credits and marks (auto grade: O/A+/A/B+/B/C/F on the 10-point scale) — or switch to entering grade points directly
- Instant SGPA for the semester, plus **overall CGPA** when you add completed credits and previous CGPA
- One-click example subjects so anyone can see it work immediately

### 📅 Attendance Calculator
- Your percentage from attended/total classes, whether you're at/above target
- **"Attend next N classes to reach X%"** and **"You can safely miss N classes"** — the two numbers every student actually asks

### 🔳 QR Code Generator
- Any text/URL → QR image (size, color, border options), with PNG download

### 🔐 Password Generator
- Cryptographically random passwords (WebCrypto), custom length 8–64, character-type toggles, ambiguous-character exclusion, live entropy strength estimate — generated passwords are **never stored**

### 🏦 EMI Calculator
- Monthly EMI, total interest and total payable for any loan, with a principal-vs-interest donut chart

### ✍️ Word Counter
- Live words, characters (with/without spaces), sentences, paragraphs, reading time, average sentence length and longest word — plus copy/clear/sample

## Privacy

All calculations happen on-device. The only external call is the QR image service (`api.qrserver.com`) when you generate a QR code — don't encode secrets there.

## Run locally

No build step, no dependencies:

```bash
git clone https://github.com/Atharva2565-glitch/student-free-tools.git
cd student-free-tools
python -m http.server 8000
# visit http://localhost:8000
```

## Project structure

```
index.html   # tabbed tools layout (all six panels)
styles.css   # light sky theme, result cards, responsive rules
script.js    # CGPA/attendance math, QR, WebCrypto passwords, EMI + donut, word stats
docs/        # screenshot used above
```

## Tech

HTML · CSS · Vanilla JavaScript (WebCrypto, Canvas) — no dependencies.

## ⭐ Star this repo

If one of these tools saved you time, a star helps other students find this page — thank you!

## Author

**Atharva Suryawanshi** — BCA student & developer
Portfolio: https://atharva2565-glitch.github.io/code-with-atharva-portfolio/

## License

MIT — see [LICENSE](LICENSE).
