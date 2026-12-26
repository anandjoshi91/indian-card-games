# The rules, and where they come from

Checked in December 2026 against at least two sources for each game. Families play these games in many ways; where the sources differ, this says what the engine does.

In every trick game the cards rank A K Q J 10 9 8 7 6 5 4 3 2, you have to follow suit if you can, the highest trump wins the trick (or, without a trump, the highest card of the suit that was led), and the winner leads the next one. In India the turn usually goes round to the right. The engine only knows "the next seat".

## 2-3-5 (Do Teen Paanch, Teen Do Paanch): `teendopaanch`
Three players, 30 cards: everything from the 8 up, plus the 7 of spades and the 7 of hearts.
- **Targets:** the dealer has to win 2 tricks, the next player 5, the third 3. The deal moves on every round, so everybody gets every target.
- **Trumps:** everybody gets 5 cards. The player with the target of 5 names trumps after seeing only those. Then come 3 and 2 more cards, and the same player leads.
- **Taking cards:** in the next round, a player who won more than their target takes one card for each extra trick from a player who fell short, without seeing it, and gives back another card. It can't be the same card, and has to be from a suit of which you hold at least three (if there is one). First the player with the target of 5, then 3, then 2; from the dealer first, then the target of 3, then 5.
- **Points:** one for every trick. The most after 6 rounds wins (`rounds`: 3, 6, 9, …).
- Sources: [Pagat](https://www.pagat.com/whist/3-2-5.html), [Cats at Cards](https://catsatcards.com/Games/ThreeTwoFive.html), [Game Rules](https://gamerules.com/rules/teen-do-paanch/). Not included: sevens as permanent trumps, handing over a trick instead of a card.

## Mendikot (Mendicot, Mindi): `mendikot`
Four players in two teams, partners opposite each other, 13 cards each. The **tens** decide.
- **Trumps:** `cut` (cut hukum): there are none until somebody can't follow suit; the suit they throw is trumps from that card on. Or `choose`: the player after the dealer names them after seeing five cards.
- **Winning a round:** the team with three or four tens. With two each, the team with seven or more tricks.
- **Points:** Pagat knows of no fixed way to count. The engine gives 1 for a win, 2 for all four tens (a mendikot) and 3 for all 13 tricks. First to 5 wins (`to`).
- **Next dealer:** the losing side deals. If the dealer's team loses, the same player deals again (after losing all 13 tricks, the partner); if it wins, the next player does.
- Sources: [Pagat](https://www.pagat.com/pointtrk/mendikot.html), [GameYantra](https://gameyantra.com/games/mendicot/).

## Judgement (Kachuful, Oh Hell): `judgement`
Three to six players, everybody for themselves. Say how many tricks you will win, then win exactly that many.
- **Rounds:** 7 cards each, then 6, down to 1 (`cards`, and `back: true` to climb up again).
- **Trumps** go round: spades, diamonds, clubs, hearts. That's what the name says: **ka**ri, **chu**kat, **f**alli, **l**al.
- **Bids:** from the player after the dealer. The dealer comes last and may not make the bids add up to the number of tricks, so somebody is always wrong.
- **Points:** 10 plus your bid if you're exactly right, otherwise nothing.
- Sources: [Pagat](https://www.pagat.com/exact/ohhell.html), [Taash](https://taash.techkarmic.com/games/judgement), [Kachuful](https://kachufull.vercel.app/how-to-play).

## Oh Hell (Up and Down the River, Blackout, Nomination Whist; the Western Judgement): `ohhell`
Three to six players, everybody for themselves. The same idea as Judgement, with these differences:
- **Rounds:** 7 cards each, down to 1 and up to 7 again, 13 rounds (`cards`, and `back: false` to stop at 1).
- **Trumps:** after dealing, the next card is turned up, and its suit is trumps. If all 52 cards are dealt, there are none.
- **Points:** 1 for every trick, and 10 more if the bid is exactly right.
- Source: [Pagat](https://www.pagat.com/exact/ohhell.html), which starts with 10 cards for up to five players; many people play from 7.

## Call Break (Lakdi, Ghochi): `callbreak`
Four players, everybody for themselves, 13 cards each. Spades are always trumps.
- **Calls:** 1 to 13 tricks. If somebody has no spade, the cards are dealt again.
- **Play:** you have to go higher than the best card in the trick if you can. Without the suit you have to play a spade that wins; if you have none that does, any card. Once a trick is trumped, following suit is enough.
- **Points:** your call if you make it, plus 0.1 for every extra trick; if you don't, your call is taken off. Five rounds.
- Sources: [Cats at Cards](https://catsatcards.com/Games/Call-Break.html), [Pagat](https://www.pagat.com/auctionwhist/call_bridge.html) (as Call Bridge, with variants).

## Spades (USA, the relative of Call Break): `spades`
Four players in two teams, partners opposite each other, 13 cards each. Spades are always trumps.
- **Bids:** everybody once, from the player after the dealer, 0 to 13. The two bids of a team are added up. A bid of 0 is a **nil**: that player wants no trick at all.
- **Play:** the player after the dealer leads. You have to follow suit if you can, otherwise play any card. Nobody leads a spade before one was played on another suit, unless they have nothing else.
- **Points:** 10 for each trick bid if the team makes them, plus 1 for every trick too many (a **bag**); if not, 10 off for each trick bid. Ten bags cost 100 points, and the counting starts again.
- **Nil:** 100 points if it works, minus 100 if not; the partner's bid counts as usual. The tricks of a failed nil don't help the partner, they are bags.
- **The end:** 500 points (`to`). If both teams get there, the higher score wins; a tie goes on. A team that falls to minus 500 loses.
- Source: [Pagat](https://www.pagat.com/auctionwhist/spades.html). The minus 500 is one of its variants. Not included: blind nil, jokers.

## Mongoose: `createMongoose`
Two to six players, the whole pack dealt out as closed piles.
- **Your turn:** turn over your top card and play it if it fits, then turn over the next one.
- **Where it fits:** in the middle, where each suit is built up from the ace to the king; or on another player's open pile, one higher or one lower than its top card, in any suit (a king doesn't go on an ace).
- **If it fits nowhere,** it goes on your own open pile and your turn ends. When your closed pile is empty, turn over the open one.
- **Mongoose!** If you put a card on your own pile although it did fit somewhere, everybody else gives you one of their closed cards.
- **Winning:** be the first without cards. Whoever is left with the most is the Mongoose.
- Sources: [GameYantra](https://gameyantra.com/games/mongoose/), [Mongooz](https://mongooz.win/) and [mongoose-game](https://github.com/matthew-sirman/mongoose-game). Those two only allow one higher, start the middle with another card, and let you play the top of your own open pile. Ours: nobody gives away their very last card.

## Gulam Chor (the jack is the thief, the Indian Old Maid): `createGulamChor`
Two to eight players, best with three to five.
- **The pack:** one jack stays out, so 51 cards are dealt, with three jacks among them.
- **Pairs:** everybody puts down their pairs, two cards of the same rank in any suits. Of three equal cards one stays in the hand.
- **Your turn:** draw a hidden card from the player before you. If it makes a pair, put it down, if not, keep it. Then the next player draws from you.
- **Safe:** whoever has no cards left is out of danger and is passed over.
- **The chor:** two of the three jacks find each other in the end. Whoever is left with the last one is the chor, and the game is over.
- Sources: Anand Joshi, who plays it at home, and [Pagat on Old Maid](https://www.pagat.com/passing/oldmaid.html), where a jack is the odd card in some countries. Some families only allow pairs of the same colour; ours doesn't.
- **Old Maid** (`createOldMaid`): the same with a queen. The queen of clubs stays out, and whoever is left with the last queen is the Old Maid. Source: [Pagat](https://www.pagat.com/passing/oldmaid.html).

## Badam Saat (the seven of hearts, Badam Satti, Sevens, Fan Tan): `createBadamSaat`
Four players by default, three to eight are possible. All 52 cards are dealt.
- **The start:** whoever has the 7 of hearts plays it.
- **The layout:** every suit starts with its 7 and grows from there one card at a time, down to the ace and up to the king.
- **You have to play** if one of your cards fits. If none does, you pass.
- **The end of a round:** somebody has no cards left. The others count theirs: the ace 1, the number cards their number, the jack 11, the queen 12, the king 13.
- **The winner:** the lowest score after five rounds.
- Sources: [GameYantra](https://gameyantra.com/games/badamsaat/) and [Pagat on Sevens](https://www.pagat.com/layout/sevens.html). Many families play single rounds, or for counters.
- **Sevens, Fan Tan or Parliament** (`createSevens`), as played in Western countries: the 7 of diamonds starts, and the picture cards count 10. Pagat's basic game lets the player after the dealer start with any 7 and ranks the ace above the king; both ways are common.

## Go Fish: `createGoFish`
Two to six players, best with three to five.
- **The deal:** seven cards each with two or three players, five each with more. The rest is the pond.
- **Your turn:** ask one player for a rank that you have yourself. They give you all their cards of that rank, and you go again.
- **Go fish:** if they have none, you take any card from the pond. If it is the rank you asked for you go again, otherwise the turn goes to the next player.
- **Books:** four cards of a rank go down at once. A book of another rank made by a lucky card does not give another turn.
- **No cards left:** you take five new ones from the pond, or what is left there. With an empty pond nobody fishes any more, and players without cards are passed over.
- **The end:** all 13 books are made, and the most books win. Ties are shared.
- Sources: [Pagat](https://www.pagat.com/quartet/gofish.html) and [Bicycle](https://bicyclecards.com/how-to-play/go-fish/). Pagat deals five cards to three players and ends the basic game when somebody runs out of cards or the pond is empty; playing on with new cards until all books are made is its variant. In Bicycle's rules any fourth card gives another turn.

## Indian Rummy with 13 cards: `createIndianRummy`
Two to four players, two packs and two printed jokers (106 cards).
- **The deal:** 13 cards each, one card face up for the open pile, and one more turned up beside the closed pile: all cards of its rank are jokers, together with the printed ones. (If that card would be a printed joker, the next one is taken.)
- **Your turn:** take the top card of the closed or the open pile, then throw one card, but not the one you have just taken from the open pile. A joker may be taken from the open pile only as the very first card of the round. An empty closed pile is made again from the open one.
- **Sequences:** three or more cards in a row in one suit; the ace goes before the 2 or after the king. **Pure** means without a joker, but a joker in its own place counts as itself.
- **Sets:** three or four cards of a rank in different suits; the same card twice is not allowed.
- **Declaring:** 13 cards in sequences and sets, with at least two sequences, one of them pure, and the 14th card put down. Our engine doesn't let you declare a hand that isn't finished; at many tables that costs 80 points.
- **The points:** the winner has none. The others count ace, king, queen, jack and 10 as 10, other cards their number, jokers nothing: all cards without a pure sequence, everything but the pure one without a second sequence, otherwise the loose cards. 80 at most.
- **Dropping:** at the start of your turn, 20 points before your first card and 40 later. If all others drop, the last one wins.
- **The winner:** the lowest score after all rounds.
- Sources: [Octro's tutorial](https://rummy.octro.com/tutorial), [Wikipedia](https://en.wikipedia.org/wiki/Indian_rummy), [Rummy Global](https://rummy-global.pages.dev/how-to-play) and [FlickOnClick](https://www.flickonclick.com/indian-rummy-rules-guide-for-beginners/), which agree on the main points. They differ in the number of packs and jokers, and Octro wants four cards in one of the two sequences. The rules for jokers in the open pile and for an empty closed pile are common practice; the sources don't settle them.

## Rummy, the basic Western game: `createRummy`
Two to four players and one pack. Two players get ten cards, three or four get seven.
- **Your turn:** take the top card of the closed or the open pile, lay down sets and runs if you like, add cards to anything on the table, and throw one card (not the one just taken from the open pile).
- **Sets** are three or four cards of a rank, **runs** three or more in a row in one suit. The ace is low.
- **Laying down:** as many sets and runs in a turn as you have, and you may add to the others' cards without having laid down anything yourself.
- **Going out:** no cards left, by throwing, adding or laying down the last one; a last throw isn't needed.
- **The points:** the winner gets the cards of all the others: jack, queen and king 10, ace 1, other cards their number. **Going rummy,** all cards in one turn with nothing laid down before, counts twice.
- **An empty closed pile** is made again from the shuffled open one, three times at most. If it runs out again nobody has gone out, and the lowest hand gets the difference to each of the others.
- **The winner:** the first to reach the target (100 by default), or a single round.
- Sources: [Pagat](https://www.pagat.com/rummy/rummy.html) and [Bicycle](https://bicyclecards.com/how-to-play/rummy-rum/). Pagat's basic game allows one set or run in a turn and turns the open pile over without shuffling; both of our choices are listed there as common. Pagat calls the double score a house rule, Bicycle a rule.

## Whist: `createGame('whist')`
Four players in two partnerships, 13 cards each, the ace high.
- **Trumps:** the suit of the dealer's last card, which everybody sees. It stays in the dealer's hand.
- **The play:** the player after the dealer leads. Follow suit if you can, otherwise play anything. The highest trump wins, or else the highest card of the suit led.
- **The points:** a point for each trick above six. The first team with 5 points wins (option `to`: 7 as in America, 10 for Long Whist).
- Source: [Pagat](https://www.pagat.com/whist/whist.html). Honours (points for holding the top trumps) and the rubber of three games are left out.

## Euchre: `createGame('euchre')`
Four players in two partnerships, 24 cards from the 9 up, five each, and one card turned up.
- **The bowers:** the jack of trumps is the highest card, the other jack of the same colour the second highest. It is a trump in every respect. Then ace, king, queen, 10, 9.
- **First round:** one after the other says "order up", which makes the suit of the turned-up card trumps, or passes. The dealer takes that card and puts another one away.
- **Second round,** if all have passed: name any other suit. If it comes back to the dealer, the dealer has to choose ("stick the dealer").
- **Going alone:** whoever makes trumps may play without the partner, who puts the cards away. If that is the dealer, nobody takes the turned-up card.
- **The play:** the player after the dealer leads, or the next one if that player sits out.
- **The points:** the makers get 1 for three or four tricks, 2 for all five, 4 for all five alone. With fewer than three they are euchred, and the others get 2. The first team with 10 wins.
- Source: [Pagat](https://www.pagat.com/euchre/euchre.html). There, a lone player's left neighbour leads; leading from the dealer's left is as common in the USA. Defenders can't go alone here.

## Bluff (Cheat, I Doubt It): `createBluff`
Two to six players, all cards dealt.
- **Your turn:** put one to four cards face down on the pile and say what they are. You may lie about it.
- **Doubt:** everybody is asked, the next player last. If somebody doubts, the cards just played are turned over. If they aren't all what was said, whoever played them takes the pile, otherwise whoever doubted.
- **One rank** (`rule: 'same'`, Bluff as in India): the leader names any rank, and the others add "cards of that rank" or pass. A player who has passed may join in again later. When all others have passed, the pile is put aside, closed, and the last one who played leads again. After a doubt, whoever was right leads.
- **Moving ranks** (`rule: 'up'`, Cheat): aces first, then 2s and so on, one rank further with every turn, whether somebody played or passed. After a doubt it goes on with the next player.
- **The end:** the first player without cards wins, if the last cards were true or nobody doubted them.
- Sources: [Pagat on I Doubt It](https://www.pagat.com/beating/doubt.html) with the Bluff of West Bengal, [Pagat on Cheat](https://www.pagat.com/beating/cheat.html) and [GameYantra](https://gameyantra.com/games/bluff/). In Pagat's Cheat you can't pass; with passing, as at GameYantra, games don't go round in circles. In West Bengal a player who has passed is out until the pile is gone.
