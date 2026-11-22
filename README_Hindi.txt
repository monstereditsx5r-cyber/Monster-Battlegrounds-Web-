MONSTER BATTLEGROUNDS - Prototype 02 (solo practice arena)

Is version mein kya hai:
- 3rd-person monster, smooth move, jump, double jump aur dash
- Mobile touch controls aur PC keyboard controls
- Futuristic neon arena, 12 energy cores jo collect kar sakte ho
- Low-end Android ke liye optimize kiya gaya hai (Quality button: auto / low / high)

Abhi NAHI hai: online multiplayer, lobby, enemies, weapons, health, vehicles, BR map, APK.

Files (sab ek hi folder mein rakho, sub-folder nahi):
index.html, style.css, config.js, physics.js, input.js, world.js, player.js, main.js

Zaroori: Three.js internet se load hota hai, isliye internet chahiye.
Zaroori: File manager mein index.html par tap karke game nahi chalega. Neeche ka tarika use karo.

Tarika 1 - GitHub Pages (sabse aasan):
1) ZIP ko Files app mein Extract karo.
2) Chrome mein github.com kholo, sign in karo.
3) "+" > New repository > naam: Monster-Battlegrounds-Web > Public > Create.
4) "uploading an existing file" dabao.
5) "choose your files" se folder ki SAARI files select karo (index.html, style.css aur saari .js files).
6) "Commit changes" dabao.
7) Settings > Pages > Branch: main aur /(root) > Save.
8) 1-2 minute baad Pages ka link kholo (https://NAAM.github.io/Monster-Battlegrounds-Web/).
9) Start dabao, phone ko sideways karo, fullscreen button dabao.

Tarika 2 - Termux:
1) F-Droid se Termux install karo.
2) pkg update  /  pkg install python  /  termux-setup-storage
3) cd ~/storage/downloads/Monster_Battlegrounds
4) python -m http.server 8080
5) Chrome mein kholo: http://localhost:8080
