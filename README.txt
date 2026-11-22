MONSTER BATTLEGROUNDS - Prototype 02 (solo practice arena)
==========================================================

WHAT IS IN THIS BUILD
- Third-person monster with smooth movement, jump, double jump and dash
- Touch controls (floating joystick, drag-to-look camera, JUMP and DASH buttons)
- PC controls: WASD / arrows, Space = jump, Shift or F = dash, mouse drag or Q / E = camera, Esc = pause
- Futuristic neon arena: tiered platforms, cover walls, pillars, central reactor, skyline
- 12 energy cores to collect (they come back after 15 seconds)
- Made for weak phones: no shadows, few draw calls, and the game lowers its own
  resolution if the frame rate drops (Quality button: auto / low / high)

NOT IN THIS BUILD (do not expect these yet)
- Online multiplayer, lobbies, enemies, weapons, health, vehicles, a real Battle Royale map, an APK.
  This is a single-player movement + arena prototype.

FILES (keep them all together in ONE folder, no sub-folders)
  index.html   the page
  style.css    look of the buttons and menus
  config.js    numbers you can tune (speed, jump height, camera, quality)
  physics.js   collision and movement rules
  input.js     touch, keyboard and mouse
  world.js     the arena and the energy cores
  player.js    the monster model and its animation
  main.js      starts the game, camera, game loop, HUD

IMPORTANT: Three.js is loaded from the internet, so the phone needs internet.
IMPORTANT: Phones cannot run this by tapping index.html in a file manager
(browsers block it). Use ONE of the two ways below.

----------------------------------------------------------
WAY 1 - GitHub Pages (free, no app needed, easiest to share)
----------------------------------------------------------
1. Open the ZIP in the "Files" app and tap Extract. You get one folder.
2. In Chrome go to github.com and sign in (or make a free account).
3. Tap "+" > "New repository". Name it: Monster-Battlegrounds-Web
   Choose Public. Tap "Create repository".
4. Tap "uploading an existing file".
5. Tap "choose your files", open the extracted folder, tap the first file,
   then select ALL files (index.html, style.css and all the .js files). Tap Open.
6. Wait until every file shows, then tap "Commit changes".
7. Tap Settings > Pages. Under "Branch" choose "main" and "/ (root)". Tap Save.
8. Wait 1-2 minutes, refresh the Pages screen, and tap the link that appears
   (looks like https://YOURNAME.github.io/Monster-Battlegrounds-Web/ ).
9. Tap Start. Turn the phone sideways. Tap the fullscreen button.
   Tip: Chrome menu > "Add to Home screen" makes a game icon.

To update later: open a file on GitHub, tap the pencil, paste the new code,
tap "Commit changes". Wait a minute and reload the game page.
If you still see the old game, close the tab and open it again.

----------------------------------------------------------
WAY 2 - Termux (runs from your own phone, still needs internet for Three.js)
----------------------------------------------------------
1. Install Termux from F-Droid (the Play Store version is outdated).
2. Open Termux and type these lines one by one (press Enter after each):
     pkg update
     pkg install python
     termux-setup-storage
   (allow the storage permission)
3. Put the extracted folder in your Downloads, named Monster_Battlegrounds.
4. In Termux:
     cd ~/storage/downloads/Monster_Battlegrounds
     python -m http.server 8080
5. Open Chrome and go to:  http://localhost:8080
6. To stop the server, go back to Termux and press Ctrl + C.

----------------------------------------------------------
ON A PC
----------------------------------------------------------
Open a terminal in the folder and run:  python -m http.server 8080
Then open http://localhost:8080 in Chrome or Edge.

TROUBLESHOOTING
- "The game did not start" message: internet off, or files not all uploaded, or you opened index.html directly.
- Game feels slow: tap "Quality: auto" until it says "low".
- Black screen: update Chrome / Android System WebView.
