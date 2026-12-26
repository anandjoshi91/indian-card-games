# indian-card-games

The rules of seven Indian card games (and their Western twins, **Old Maid**, **Spades**, **Oh Hell** and **Sevens**, **Whist**, **Euchre**, **Go Fish**, **Bluff** and **Rummy**) and **Indian Rummy** with 13 cards, and computer players for them: **2-3-5 (Do Teen Paanch)**, **Mendikot**, **Judgement (Kachuful)**, **Call Break**, **Mongoose**, **Gulam Chor** and **Badam Saat (Sevens)**. Plain JavaScript, no dependencies, runs in the browser and in Node.

```js
import { createGame, play, viewOf, isOver, winners, createBot } from 'indian-card-games';

const game = createGame('teendopaanch', { seed: 42 });        // or 'mendikot', 'judgement', 'callbreak', 'spades', 'ohhell', 'whist', 'euchre'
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

## Gulam Chor

```js
import { createGulamChor, putAllPairs, sourceOf, draw, hasChor } from 'indian-card-games';
const g = createGulamChor({ players: 4, seed: 7 });
for (let seat = 0; seat < 4; seat++) if (g.phase === 'pairs') putAllPairs(g, seat);       // or putPair(g, seat, a, b)
while (!hasChor(g)) draw(g, Math.floor(Math.random() * g.hands[sourceOf(g)].length));     // a hidden card from the player before
```

It is all luck, so there is no computer player: any place in the other hand is as good as the next. `mixHand(g, seat)` shuffles a hand before somebody draws from it.

**Old Maid** is the same game with a queen: `createOldMaid({ players: 4, seed: 7 })`, and the rest as above. `createGulamChor({ out: card })` leaves out any card you like, such as a jack of spades for Black Peter.

## Badam Saat

```js
import { createBadamSaat, canPlay, playCard, pass, nextRound, badamView, badamBot, badamWinners } from 'indian-card-games';
const g = createBadamSaat({ seed: 7 }), bot = badamBot('medium');                         // four players, five rounds
while (g.phase !== 'over') g.phase === 'round' ? nextRound(g) : canPlay(g).length ? playCard(g, bot(badamView(g, g.turn))) : pass(g);
console.log(g.scores, badamWinners(g));                                                   // the lowest score wins
```

Among three easy players (fair share 25%), `medium` wins 52% of the games and `hard` 63%; `hard` wins 36% among three medium ones. `hard` imagines the hidden cards 60 times, in agreement with who had to pass, and takes about 0.1 seconds at most.

**Sevens** (Fan Tan) is the Western form: `createSevens({ seed: 7 })`, and the rest as above. The 7 of diamonds starts, and jacks, queens and kings count 10.

## Go Fish

```js
import { createGoFish, ask, fish, goFishView, goFishBot, goFishWinners } from 'indian-card-games';
const g = createGoFish({ players: 4, seed: 7 }), bot = goFishBot('medium');                // 2 to 6 players
while (g.phase !== 'over') g.phase === 'fish' ? fish(g, Math.floor(Math.random() * g.pond.length)) : ask(g, ...bot(goFishView(g, g.turn)));
console.log(g.books, goFishWinners(g));                                                   // the most books win
```

`g.known` and `g.maybe` hold what everybody could have heard: who must have which cards, and who may have more. `easy` forgets nearly all of it, `medium` remembers a third and `hard` everything. Among three easy players (fair share 25%), `medium` wins about 50% of the games and `hard` 75%. With two players it is mostly luck. `goFishOdds(view, player, rank)` tells how likely a "yes" is.

## Bluff

```js
import { createBluff, playBluff, bluffView, bluffBot } from 'indian-card-games';
const g = createBluff({ players: 4, seed: 7, rule: 'same' }), bot = bluffBot('medium');    // 2 to 6 players; rule 'up' is Cheat, where the rank moves on
while (g.phase !== 'over') playBluff(g, bot(bluffView(g)));                                // plays, doubts and passes, whoever it is
console.log('first without cards:', g.winner);
```

`g.last` says what happened, also who was wrong after a doubt. Among medium players (fair share 25%), `hard` wins about 40% of the games. `lieOdds(view)` tells how likely the last claim is a lie.

## Indian Rummy

```js
import { createIndianRummy, rummyPlay, nextRummyRound, rummyView, rummyBot, rummyLayout, rummyWinners } from 'indian-card-games';
const g = createIndianRummy({ players: 3, seed: 7, rounds: 3 }), bot = rummyBot('medium');  // 2 to 4 players
while (g.phase !== 'over') g.phase === 'round' ? nextRummyRound(g) : rummyPlay(g, bot(rummyView(g, g.turn)));
console.log(g.scores, rummyWinners(g));                                                    // the lowest score wins
```

A move is `{ take: 'closed' | 'open' }`, then `{ throw: card }` or `{ declare: card }`; `{ drop: true }` gives up. Cards go from 0 to 105: two packs (`c % 52` is the face) and two printed jokers. `rummyLayout(hand, wild)` finds the best way to lay a hand out in sequences and sets, with jokers, in well under a millisecond; `rummyPoints` says what a hand costs. Among medium players (fair share 33%), an `easy` one wins about 26% of the rounds and a `hard` one 41%. `hard` goes through all cards that may still come and takes a few hundredths of a second.

## Rummy

```js
import { createRummy, playRummy, nextDeal, westernView, westernBot, westernWinners } from 'indian-card-games';
const g = createRummy({ players: 3, seed: 7, target: 100 }), bot = westernBot('medium');   // the basic Western game, 2 to 4 players
while (g.phase !== 'over') g.phase === 'round' ? nextDeal(g) : playRummy(g, bot(westernView(g, g.turn)));
console.log(g.scores, westernWinners(g));                                                  // the first to reach the target wins; 0 is a single round
```

A move is `{ take: 'closed' | 'open' }`, then any number of `{ lay: cards }` and `{ add: card, to: place }`, and `{ throw: card }`. `bestMelds(hand)` finds the sets and runs that leave the fewest points loose.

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
| Oh Hell (25%) | 91% | 50% | 57% |
| Call Break (25%) | 100% | 38% | 50% |
| 2-3-5 (33%) | 95% | 45% | 54% |
| Mendikot, as a team (50%) | 97% | 67% | 97% |
| Spades, as a team (50%) | 100% | 75% | 90% |

30 to 100 games each; `node eval/match.js 100 mendikot` measures it again. A move takes less than a quarter of a second, and `createBot('hard', { ms: 200 })` sets a limit.

**No cheating.** A player gets a view without any hidden card in it, and a test proves that it decides the same whatever the others hold.

`npm test` runs 64 tests in about 35 seconds. MIT licence. Made for [onlinequicktool.com](https://onlinequicktool.com/games/).
