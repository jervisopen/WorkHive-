# Motion brief: the town reacts to you (Home)

**Kind:** interactive web animation, part of the Home hero. Not a video.
**Medium and style:** the site's own pixel engine (`src/pixel/`), 8 frames a second like the rest of
the town. No new art style, so the hero stays one world. *(decided by Claude)*
**Sound:** none. *(decided by Claude: a marketplace page shouldn't make noise unasked)*
**Idea in one sentence:** every lit window is an open job, so the town shows you how many jobs match
what you are doing, the moment you do it.

## What reacts, to what

| You do | The town does | Why it's there |
|---|---|---|
| Hover or Tab to a category chip | Windows go dark or light, in a quick scattered cascade (about half a second), until the lit ones equal that category's open jobs. The note under the town says the number. | A preview of the click: you see how much work is there before you go. |
| Pick a category in the search box | The same, for the picked category. | |
| Type in the search box | The lit windows follow the number of jobs matching your words, with the same matching rules as Find Jobs (title, description, category). | Tells you as you type whether your search will find anything. |
| Focus the search box | A honey bee (the WorkHive logo's bee) flies in and circles the job board; each keystroke it dips to the notes. Leaving the box sends it home. | Shows the board is "listening". |
| Hover or Tab to Search | The client at the board waves you over. | Invites the click. |
| Leave everything | Back to all open jobs lit; the client waves now and then, as before. | |

All of it works with the keyboard (focus counts as hover). With "reduce motion" on, windows switch
straight to the new number, the bee and waving stay still, and the note still updates.

# Motion brief: the payment journey (older escrow projects on the Dashboard)

**Scope:** since escrow was removed from new projects, this applies only to older projects that
were paid through escrow (labelled "Older project, paid through escrow"). New projects take no
payment through WorkHive and show a three-step journey instead: Hired, Work delivered, Completed.

**Kind:** a small pixel strip on an older escrow project's card, plus a four-step track in text under it.
**Idea in one sentence:** on an older escrow project you can see where the money is: with the
client, held in the honey jar, or released.

The strip is the same little world as Home: the client on the left, a honey jar in the middle (the
hold), the freelancer on the right, a dotted path between them that lights up as the money moves.
The WorkHive bee does the moving.

| Contract state | What you see | Step track |
|---|---|---|
| Waiting for payment | A full honey pot beside the client; the bee waits by it. The jar is empty. | **Agreed** · Paid in · Work sent · Released |
| Paid, held (`in_escrow`) | The jar is full with a padlock, the path to it is lit, the bee circles the jar, the freelancer works on a laptop. | Agreed · **Paid in** · Work sent · Released |
| Work submitted | As above, and a note flies from the freelancer to the client, again and again. | Agreed · Paid in · **Work sent** · Released |
| Released | The jar is open and empty, the whole path is lit, a full pot sits with the freelancer, the bee circles it, the freelancer waves. | all four done |
| Refunded | The pot is back with the client, the path back is lit, the bee sits with it. | "Refunded to the client" instead of steps |
| Called off | Empty jar, no bee, no pots: nothing was paid. | "Called off before any payment" |

The text track and the card's status say the same as the picture, so nothing depends on seeing it.
The picture has an alt text too. Reduced motion: the strip holds still on its state.
