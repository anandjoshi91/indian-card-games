# indian-card-games

The rules of five Indian card games and computer players for them: **2-3-5 (Do Teen Paanch)**, **Mendikot**, **Judgement (Kachuful)**, **Call Break** and **Mongoose**. Plain JavaScript, no dependencies, runs in the browser and in Node.

```js
import { createGame, play, viewOf, isOver, winners, createBot } from 'indian-card-games';

const game = createGame('teendopaanch', { seed: 42 });        // or 'mendikot', 'judgement', 'callbreak'
const bot = createBot('medium');                              // 'easy', 'medium' or 'hard'
while (!isOver(game)) {
  const view = viewOf(game, game.turn);                       // only what this player may know
  play(game, game.phase === 'round' ? { next: true } : game.turn === 0 ? await askThePlayer(view.legal) : bot(view));
}
console.log(game.scores, winners(game));
```

- **The same number deals the same cards,** in every round and whatever is played, so friends can play the same hands.
- **A game is plain data.** `save(game)` keeps it as its number and its moves, `load(text)` plays them again and refuses anything that doesn't fit the rules.
- **The rules,** with their sources and variants, are in [RULES.md](RULES.md).

## Mongoose

```js
import { createMongoose, turnOver, put, placesFor, isDone, mongooseBot } from 'indian-card-games';
const g = createMongoose({ players: 4, seed: 7 }), bot = mongooseBot('medium');
while (!isDone(g)) { turnOver(g); put(g, bot(g)); }          // 'middle', or the seat on whose open pile the card goes
```

Everything is open here, so a computer player needs no cleverness, only a human weakness: it overlooks a card now and then.

## The computer players

| Level | How it plays |
|---|---|
| `easy` | By simple habits: win the tricks it needs, duck the others |
| `medium` | Imagines the hidden cards 14 times, plays every choice out in its head, takes the best |
| `hard` | The same 70 times, and remembers who has run out of a suit |

How often one of them wins against the others (in brackets the fair share):

| | easy among random players | medium among easy | hard among easy |
|---|---|---|---|
| Judgement (25%) | 75% | 50% | 56% |
| Call Break (25%) | 100% | 38% | 50% |
| 2-3-5 (33%) | 95% | 45% | 54% |
| Mendikot, as a team (50%) | 97% | 67% | 97% |

30 to 100 games each; `node eval/match.js 100 mendikot` measures it again. A move takes less than a quarter of a second, and `createBot('hard', { ms: 200 })` sets a limit.

**No cheating.** A player gets a view without any hidden card in it, and a test proves that it decides the same whatever the others hold.

`npm test` runs 32 tests in about 20 seconds. MIT licence. Made for [onlinequicktool.com](https://onlinequicktool.com/games/).
