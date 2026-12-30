# Design: two-player mode and per-opponent statistics

Status: awaiting approval · 2026-12-30 · Mockups: [mockups/two-player/](mockups/two-player/)

## 1. Two-player game ("שני שחקנים")
- **Same phone, no server.** The phone lies flat on the table between the two players, who face each other across its long sides.
- **Seats:** you're always at the bottom edge with the light checkers. The opponent sits at the top edge with the dark checkers.
- **The board** stays fixed, like a real board. Your home is at your bottom-right; the opponent's home is at their bottom-right, which is the top-left of the screen.
- **Player strips:** the left column is split into two strips, one per player.
  - **Top strip (opponent):** turned 180° so it faces the opponent. It shows their name, pips, their balance against you, **הטל** (roll), undo and Done.
  - **Bottom strip (you):** your card, plus **menu, pause and stop**, which appear on your side only, then undo and Done.
- **Point numbers:** along each edge, in that player's own numbering, turned to face them. The top row shows the opponent's 1–12 (your 24–13).
- **Dice:** the player on roll taps **הטל** (roll) on their own strip. The dice appear on that player's home half.
- **Opening roll:** your house rule. Each side rolls one die, the higher one starts, a tie means both roll again, and the starter then rolls two fresh dice.
- **Messages** face the player they concern: "דני מתחיל" (Danny starts), "התור של דני – הטל קוביות" (Danny's turn, roll the dice), "אין מהלך אפשרי" (no possible move).
- **Game over:** shown twice, one card facing each player. Each card gives the result from that player's view (win or loss, kind, points) and the head-to-head balance. Your card has the buttons: **משחק נוסף מול דני** (another game against Danny), צפייה חוזרת (replay), מסך הבית (home).
- **No training and no analysis** in two-player games: no popups, no rating, no luck. The engine isn't used at all.
- **Unchanged from today:** single games; scoring of 1, 2 for Mars and 3 for Turkish mars; tap-to-move with highlighted landing spots; pause/resume/stop (stopped games don't count); renaming the game; autosave and resume after closing the app.

## 2. Starting a game
- The new-game dialog gets a mode switch: **נגד המחשב** (against the computer) or **שני שחקנים** (two players).
- **Two players:** the dialog shows **היריב שלך** (your opponent), a list of past opponents with the most recent first, plus **+ יריב חדש** (new opponent) to type a new name. The game name stays optional. The level and training options are hidden.
- **New names:** a typed name that matches an existing opponent exactly, ignoring extra spaces, reuses that opponent instead of creating a duplicate.
- **On screen** you're labeled **אתה** (you). The opponent is shown by their name.

## 3. Statistics: new tab "מול יריבים" (against opponents)
- Statistics gets two tabs: **הביצועים שלי** (my performance, today's screen, computer games only, unchanged) and **מול יריבים** (against opponents).
- **Rows:** one per human opponent, plus one per computer level you've played, e.g. "המחשב · אלוף העולם".
- **Columns:** games, wins, losses, win %, points balance (Mars = 2, Turkish mars = 3), Mars won/lost, Turkish mars won/lost, date of the last game.
- **⋯ menu on human opponents:** **שינוי שם** (rename; all their games follow) and **מחיקת יריב** (delete). Delete asks for confirmation, removes the opponent and all their games, and can't be undone.
- **Counted:** finished games only. Stopped games aren't counted.

## 4. History
- Two-player games are mixed in with computer games. Each row says "נגד דני" (against Danny) or "נגד המחשב · אלוף העולם" (against the computer, world class).
- A new **יריב** (opponent) filter shows the games against one opponent.
- Replay works the same for both kinds of game.

## 5. Data
- Each game record gets `mode: 'bot' | 'pvp'` and, for two-player games, an `opponentId`. Existing games become `mode: 'bot'`.
- A new `opponents` store holds `{ id, name, createdAt, lastPlayedAt }`, so renaming changes one place.
- Backup export/import includes the opponents.

## 6. Out of scope
Playing over a network or Bluetooth, training or ratings for two-player games, series/matches to N points, and choosing seats or colors.
